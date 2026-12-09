<!-- shared: wwarby/claude-config knowledge/languages.md @ 11605c7 -->
# Languages

The standard sets. A new app starts from the right list here; an app may trim it only with download or sales data behind the decision, recorded in its own `CLAUDE.md`.

## Apple and Android apps: 61 locales

English plus 60 others ("60 languages" in older docs leaves out `en`). Defined in Rainbow Yatzy's String Catalog (`RainbowYatzy/Localizable.xcstrings`) and `knownRegions` in its `project.pbxproj`; Twistcraft matches it exactly.

```
af am ar bg bn ca cs da de el en en-AU en-CA en-GB es es-419 et fa fi fr fr-CA
gu he hi hr hu id is it ja kk kn ko lt lv mk ml mr ms nl no pa pl pt-BR pt-PT ro
ru sk sl sr sv ta te th tr uk ur vi zh-HK zh-Hans zh-Hant
```

- One String Catalog drives both platforms; Android resources are generated from it.
- Android and Play use `nb` where Apple uses `no`; Play uses `es-419` (store-media maps `es-MX`).
- Sunny Putt is the odd one out (58: no en-AU/en-CA/en-GB, `nb` for `no`). Divelore is English only so far.

## Garmin watch apps: 36 languages

Every language the watches support, in `manifest.xml` `<iq:languages>` (identical in walker, walker-pro, pacemaker):

```
ara bul ces dan deu dut eng est fin fre gre heb hrv hun ind ita jpn kor lav lit
nob pol por ron rus slo slv spa swe tha tur ukr vie zhs zht zsm
```

Layout audits: the six worst cases are `deu fin hun heb jpn tha`.

## Connect IQ store listings: 28 languages

Every language the store's listing editor offers (walker-pro `store/listing/*.json`, field `store_language`). `por` is Brazilian, `por-pt` European Portuguese.

```
ces dan deu dut eng fin fre gre heb hrv hun ind ita jpn kor nob pol por por-pt
rus slo slv spa swe tha zhs zht zsm
```

Watch languages with no listing language (`ara bul est lav lit ron tur ukr vie`) see the English page. A Garmin app's site uses the store's set (27 on the site: one `pt`).

## Marketing sites

- **Apple-platform apps:** the app's locales, as rows in `_data/languages.yml` (58 in rainbow-yatzy-site and sunnyputt-site: the 61 without the English regional variants). English at the root; `es` gets hreflang `es-ES`.
- **Garmin apps:** the Connect IQ store's set.
- **wwarby.com:** its own 60-language set in `app/locales.js` (no regional variants; adds cy ga eu gl lb mt or sq sw tl; lacks am fa kk).

## Store screenshots

Only the app's picture languages, its 10 biggest markets, get their own pictures; the rest show English under translated text → `store-screenshots` skill. Rainbow Yatzy's set (also Twistcraft's; chosen before the 10-market rule, so trim it at its next refresh): English, plus `de-DE fr-FR es-ES it pt-BR ja ko zh-Hans fr-CA es-MX zh-Hant sv da no`. Walker Pro: English plus de fr es it nl pl, heroes only.
