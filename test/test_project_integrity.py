#!/usr/bin/env python3
"""Project integrity unit tests for Walker (manifest, layouts, i18n, metadata)."""
import pathlib
import re
import unittest
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
NS = {"iq": "http://www.garmin.com/xml/connectiq"}


class TestWalkerProjectIntegrity(unittest.TestCase):
    def test_manifest_and_jungle_parity(self):
        manifest = ET.parse(ROOT / "manifest.xml").getroot()
        products = {p.attrib["id"] for p in manifest.findall(".//iq:product", NS)}
        self.assertGreaterEqual(len(products), 100)

        jungle = (ROOT / "monkey.jungle").read_text(encoding="utf-8")
        src_map = dict(re.findall(r"^([a-z0-9_]+)\.sourcePath\s*=\s*\$\([^)]+\);(.+)$", jungle, re.M))
        res_map = dict(re.findall(r"^([a-z0-9_]+)\.resourcePath\s*=\s*\$\([^)]+\);(.+)$", jungle, re.M))

        self.assertEqual(products, set(src_map.keys()), "manifest products must match monkey.jungle sourcePath entries")
        self.assertEqual(products, set(res_map.keys()), "manifest products must match monkey.jungle resourcePath entries")

        for pid, src_dir in src_map.items():
            self.assertTrue((ROOT / src_dir / "Layout.mc").exists(), f"Missing Layout.mc for {pid} in {src_dir}")
        for pid, res_dir in res_map.items():
            self.assertTrue((ROOT / res_dir).is_dir(), f"Missing resourcePath dir for {pid}: {res_dir}")

    def test_all_layout_files_have_36_valid_entries(self):
        layout_files = sorted(ROOT.glob("source-*/Layout.mc"))
        self.assertGreaterEqual(len(layout_files), 20)
        for lf in layout_files:
            txt = lf.read_text(encoding="utf-8")
            m = re.search(r"return\s*\[(.*?)\];", txt, re.S)
            self.assertIsNotNone(m, f"Could not parse layout array in {lf}")
            body = re.sub(r"//.*", "", m.group(1))
            items = [x.strip() for x in body.split(",") if x.strip()]
            self.assertEqual(len(items), 36, f"{lf} must return exactly 36 entries, got {len(items)}")
            self.assertIn(items[35], ("true", "false"), f"{lf} [35] eightColourPalette must be boolean")

    def test_translations_parity_and_fit_units_byte_limit(self):
        base_root = ET.parse(ROOT / "resources" / "strings.xml").getroot()
        base_keys = {s.attrib["id"] for s in base_root.findall("string")}
        self.assertGreaterEqual(len(base_keys), 29)

        manifest = ET.parse(ROOT / "manifest.xml").getroot()
        langs = sorted(l.text for l in manifest.findall(".//iq:language", NS))
        self.assertEqual(len(langs), 36)

        for lang in langs:
            sp = ROOT / f"resources-{lang}" / "strings.xml"
            self.assertTrue(sp.exists(), f"Missing {sp}")
            strings = {s.attrib["id"]: (s.text or "") for s in ET.parse(sp).getroot().findall("string")}
            self.assertEqual(set(strings.keys()), base_keys, f"Key mismatch in {sp}")
            self.assertNotIn("BETA", strings["appName"].upper(), f"BETA found in appName in {sp}")
            units_bytes = len(strings["stepsUnits"].encode("utf-8"))
            self.assertLessEqual(units_bytes, 15, f"FIT stepsUnits exceeds 15 UTF-8 bytes in {sp}: {units_bytes}")

    def test_store_descriptions_and_whatsnew_limits(self):
        manifest = ET.parse(ROOT / "manifest.xml").getroot()
        langs = sorted(l.text for l in manifest.findall(".//iq:language", NS))
        required_urls = [
            "https://paypal.me/wwarby",
            "https://walker.unreasonablypopular.com/#installation",
            "https://walker.unreasonablypopular.com/#faq",
            "https://bestgarminapps.com/apps/walker/",
            "https://github.com/wwarby/walker",
        ]
        for lang in langs:
            dp = ROOT / "metadata" / "description.txt" if lang == "eng" else ROOT / "metadata" / "descriptions" / f"{lang}.txt"
            self.assertTrue(dp.exists(), f"Missing localized store description: {dp}")
            txt = dp.read_text(encoding="utf-8")
            self.assertLessEqual(len(txt), 4000, f"Description exceeds 4000 chars: {dp}")
            for u in required_urls:
                self.assertIn(u, txt, f"Missing URL {u} in {dp}")

        wn = (ROOT / "metadata" / "whatsnew.txt").read_text(encoding="utf-8")
        self.assertLessEqual(len(wn), 4000, "whatsnew.txt exceeds 4000 chars")

    def test_no_debug_overrides_uncommented_in_walker_view(self):
        src = (ROOT / "source" / "WalkerView.mc").read_text(encoding="utf-8")
        # Strip block comments /* ... */ and line comments // ...
        no_comments = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
        no_comments = re.sub(r"//.*", "", no_comments)
        self.assertNotIn("88888", no_comments, "Uncommented debug override 88888 found in WalkerView.mc")
        self.assertNotIn('"8:88:88"', no_comments, "Uncommented debug override 8:88:88 found in WalkerView.mc")
        self.assertNotIn('"12:15"', no_comments, "Uncommented screenshot override 12:15 found in WalkerView.mc")

    def test_site_strings_exist_and_contact_form_is_translated(self):
        """Every string the home page reads exists in English, and the contact form's text is in every language."""
        i18n = ROOT / "_data" / "i18n"
        keys = lambda path: set(re.findall(r"^([a-z][a-z0-9_]*):", path.read_text(encoding="utf-8"), re.M))
        english = keys(i18n / "en.yml")
        layout = (ROOT / "_layouts" / "home.html").read_text(encoding="utf-8")
        used = set(re.findall(r"\be\.([a-z][a-z0-9_]*)", layout))
        self.assertFalse(used - english, f"Keys used by home.html but missing from en.yml: {sorted(used - english)}")
        form = {k for k in english if k.startswith(("contact_", "form_"))}
        self.assertGreater(len(form), 20)
        codes = re.findall(r"code: ([a-z-]+|\"no\")", (ROOT / "_data" / "languages.yml").read_text(encoding="utf-8"))
        self.assertEqual(len(codes), 36)
        for code in codes:
            code = code.strip('"')
            missing = form - keys(i18n / f"{code}.yml")
            self.assertFalse(missing, f"{code}.yml is missing contact form strings: {sorted(missing)}")


if __name__ == "__main__":
    unittest.main(verbosity=2)
