#!/usr/bin/env python3
"""Build the website's fonts (assets/site/fonts/) from Google Fonts' sources.

    pip install fonttools brotli && python3 scripts/site_fonts.py

Each family is cut down to the weights and characters the site uses, and split
by script so a page only downloads the alphabets it shows. "latin" also holds
the few extra letters every page needs (the ē in fēnix, language names in the
menu), so English pages load one file per family. Prints the @font-face
unicode-range lines for
_includes/walker.css.
"""
import io
import pathlib
import urllib.parse
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/site/fonts"
SOURCE = "https://raw.githubusercontent.com/google/fonts/main/ofl/"

# Letters outside each family's basic set that every page shows: fēnix, vívoactive, and language names in the menu.
EVERY_PAGE = "éíēčăųế"
ACCENTS = [(0xC0, 0xFF), (0x152, 0x153)]
LATIN = [(0x20, 0x7E), (0xA0, 0xBF), (0x2010, 0x2015), (0x2018, 0x201E), (0x2020, 0x2022),
         0x2026, 0x2030, 0x2032, 0x2033, 0x2039, 0x203A, 0x20AC, 0x2122, (0x2190, 0x2193), 0x2212]
SCRIPTS = {
    "latin-ext": ACCENTS + [(0x100, 0x17F), 0x18F, 0x192, (0x1E6, 0x1E7), (0x218, 0x21B), 0x259, (0x1E80, 0x1E85), 0x1E9E],
    "vietnamese": [(0x102, 0x103), (0x110, 0x111), (0x128, 0x129), (0x168, 0x169), (0x1A0, 0x1A1), (0x1AF, 0x1B0),
                   (0x300, 0x301), (0x303, 0x304), (0x308, 0x309), 0x323, (0x1EA0, 0x1EF9), 0x20AB],
    "cyrillic": [0x301, (0x400, 0x45F), (0x490, 0x491), 0x2116],
    "greek": [(0x370, 0x377), (0x37A, 0x37F), (0x384, 0x38A), 0x38C, (0x38E, 0x3A1), (0x3A3, 0x3FF)],
}
FAMILIES = [
    ("inter", "inter/Inter[opsz,wght].ttf", {"opsz": 14, "wght": (400, 700)},
     ["latin", "latin-ext", "vietnamese", "cyrillic", "greek"]),
    ("bricolage-grotesque", "bricolagegrotesque/BricolageGrotesque[opsz,wdth,wght].ttf",
     {"wdth": 100, "wght": (500, 800)}, ["latin", "latin-ext", "vietnamese"]),
    # Only the numbers and labels on the drawn watch.
    ("roboto-condensed-digits", "robotocondensed/RobotoCondensed[wght].ttf", {"wght": 700},
     "0123456789:%/.kmiaphPACETIMRSD"),
]


def expand(ranges):
    chars = set()
    for r in ranges:
        chars.update(range(r[0], r[1] + 1) if isinstance(r, tuple) else [r])
    return chars


def css_range(chars):
    out, run = [], []
    for c in sorted(chars) + [None]:
        if run and c != run[-1] + 1:
            out.append(f"U+{run[0]:X}" + (f"-{run[-1]:X}" if run[-1] != run[0] else ""))
            run = []
        run.append(c)
    return ", ".join(out)


def main():
    for name, path, axes, scripts in FAMILIES:
        data = urllib.request.urlopen(SOURCE + urllib.parse.quote(path)).read()
        base = instancer.instantiateVariableFont(TTFont(io.BytesIO(data)), axes)
        buf = io.BytesIO()
        base.save(buf)
        if isinstance(scripts, str):
            sets = {"": {ord(c) for c in scripts}}
        else:
            # Body text: accents belong with the basics. Headings: English needs none, so they go in latin-ext.
            basic = expand(LATIN + (ACCENTS if name == "inter" else [])) | {ord(c) for c in EVERY_PAGE}
            sets = {s: basic if s == "latin" else expand(SCRIPTS[s]) - basic for s in scripts}
        for script, chars in sets.items():
            font = TTFont(io.BytesIO(buf.getvalue()))
            chars &= set(font.getBestCmap())
            opts = subset.Options()
            opts.flavor = "woff2"
            opts.layout_features = ["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk", "tnum"]
            opts.hinting = False
            sub = subset.Subsetter(opts)
            sub.populate(unicodes=chars)
            sub.subset(font)
            font.flavor = "woff2"
            out = OUT / ("-".join(filter(None, [name, script])) + ".woff2")
            font.save(out)
            print(f"{out.name}  {out.stat().st_size} bytes\n  unicode-range: {css_range(chars)};")


if __name__ == "__main__":
    main()
