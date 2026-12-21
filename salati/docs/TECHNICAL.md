# Thabat (ثبات): teknisk dokumentasjon

Denne filen er for den som skal vedlikeholde, teste eller publisere appen. Hva appen gjør for brukeren, står i `README.md` (på arabisk). Revisjonen fra desember 2026 står i `docs/AUDIT-2026-12.md`. Endringer står i `docs/CHANGELOG.md`.

## 1. Oversikt

- **Hva appen er:** en bønne- og fastelogg som fungerer uten nett, på arabisk og engelsk.
  - Den finnes som webapp (PWA) og som app for Android og iPhone, der Capacitor 8 pakker inn den samme webkoden.
  - Begge mobilappene har en widget på hjemskjermen.
- **Ingen server:** appen har ingen backend, ingen database på en server, ingen brukerkontoer og ingen analyse eller sporing.
  - Alle data ligger på enheten. Ingenting sendes noe sted.
  - Derfor gjelder revisjonspunktene om backend/API, autentisering og serverdatabase ikke for denne appen. Det er et bevisst valg, ikke noe som mangler.
- **Teknologi:**
  - Ren JavaScript (ES2022) uten byggesteg og uten rammeverk. HTML og CSS ligger i `web/index.html`.
  - Native kode i Java for Android-widgeten og i Swift/WidgetKit for iOS-widgeten.
- **Internt navn:** appen heter fortsatt `salati` internt. Det gjelder mappen, app-ID-en `com.hazemalsaleh.salati`, App Group-en `group.com.hazemalsaleh.salati` og lagringsnøkkelen `salati:v1`. App-ID-en kan ikke endres etter første opplasting til butikkene.

## 2. Arkitektur

```
web/index.html   grensesnitt, all CSS, SVG-logo
web/i18n.js      tekster (ar/en)
web/app.js       tilstand, bønnetider, visninger, lagring, varsler, widget-bro, Qibla-skjerm
web/tt.js        leser moskeens timeplan: tekst, PDF (pdf.js), bilder (Tesseract.js, på enheten)
web/places.js    stedssøk i web/data/places.txt (GeoNames), nærmeste sted, tidssone
web/qibla.js     retning og avstand til Kaaba, magnetisk misvisning (WMM2025)
web/sky.js       den levende himmelen i toppen av I dag, månefase
web/sw.js        service worker: hurtigbuffer for bruk uten nett
web/vendor/      pdf.js og Tesseract.js (lages av scripts/vendor.js ved npm ci, ikke i git)
android/, ios/   Capacitor-prosjektene og widgetene
```

**Visninger.** Visningene styres med hash-ruting: `#today`, `#month`, `#stats`, `#qada`, `#prefs` og `#qibla`. ☰-menyen er en dialog med fokusfelle og lukkes med Escape. Nederst er det fire faner.

**Tilstand.** All tilstand ligger i ett objekt, `S`.
- Hver endring går gjennom `change(melding, fn)`. Den tar en kopi for angring (opptil 20 steg), lagrer, tegner skjermen på nytt og viser en melding med «Angre».
- `clean(d)` validerer alt som leses inn, enten det kommer fra lagring, sikkerhetskopi eller fil. Ukjente felt kastes, og tall klemmes inn i gyldige områder.

**Bønnetider.** `calcTimes(dato)` beregner tidene astronomisk etter samme metode som PrayTimes.
- Metodene og vinklene ligger i `METHODS`.
- Asr kan beregnes etter flertallet eller etter Hanafi.
- Høye breddegrader har tre valgfrie regler.
- Hver bønn kan justeres med inntil ±60 minutter.
- Tidssonen kommer fra stedet (IANA) via `Intl`.
- Har brukeren lagret moskeens timeplan for en dag, brukes den i stedet.

**Hijri-dato.** Hijri-datoen kommer fra `Intl` med Umm al-Qura-kalenderen og kan justeres med ±2 dager.

**Bro til native kode.** `plug(navn)` registrerer Capacitor-tillegg ved behov.
- Bruker: Filesystem, Geolocation, LocalNotifications, Share, App og vårt eget `SalatiWidget`.
- I nettleseren er `NATIVE` false, og de native delene hoppes over.

**Varsler** (bare i den installerte appen):
- Varslene planlegges for opptil 15 dager fram, med høyst 60 ventende fordi iOS tillater 64.
- Planen fornyes hver gang appen åpnes.
- Varselet har knappene «ba i tide» og «ba i fellesskap».

**Widget.**
- Appen skriver et sammendrag med `SalatiWidget.update`. På Android havner det i SharedPreferences, på iOS i UserDefaults i App Group-en.
- Trykk i widgeten logges der, og appen henter dem med `takeLog` når den åpnes.

**Himmelen** (`web/sky.js`). Himmelen i toppen av I dag tegnes på to lerret.
- `#sky` ligger bak dagbuen. Den har himmelfarge etter solhøyden, stjerner og Melkeveien om natten, glød ved horisonten, solen, månen med riktig fase, skyer som driver, og åser foran det som har gått ned.
- `#skyfx` ligger foran bønnesirklene og blandes inn med `screen`. Der tegnes solens lysglans, slik at solen ved soloppgang og Maghrib synes gjennom sirkelen.
- Bønnesirklene som ikke er logget er gjennomsiktige. Den stiplede banen og horisontlinjen stopper ved dem.
- Skyene og månen lages på enheten når siden åpnes, uten bildefiler:
  - Hver sky lages av støy (Perlin) og runde klumper. Den har fem gråtonemasker: form og lys ovenfra, fra høyre, fra venstre og nedenfra.
  - Maskene fargelegges etter solhøyden og blandes etter hvor solen står.
  - Månen tegnes med kratere og hav og belyses fra solens retning. Den mørke delen gir litt jordskinn.
- Alt bak skyene tegnes bare når solen eller månen flytter seg, og kopieres for hvert bilde. Hver gang tegnes bare skyene, stjerneblinkingen og stjerneskudd, omtrent 20 bilder i sekundet.
- Tegningen stopper når himmelen er ute av syne eller appen ligger i bakgrunnen.
- Med «redusert bevegelse» står bildet stille.
- `SalatiSky.info()` gir posisjonene til testene.

**Service worker.** Cachen heter `salati-vN`. Appen hentes fra cachen først og oppdateres i bakgrunnen (stale-while-revalidate). OCR- og PDF-filene caches første gang de brukes.

## 3. Datamodell

Webversjonen lagrer i `localStorage`, nøkkel `salati:v1`.

Den native appen lagrer i tillegg i to filer i appens datamappe, `salati-a.json` og `salati-b.json`.
- Filene skrives annenhver gang, og hver har et tidsstempel (`ts`).
- Ved oppstart vinner den nyeste filen som kan leses uten feil.
- Et lagringsforsøk som avbrytes midt i, kan derfor bare ødelegge den eldste kopien.

| Felt | Innhold |
| --- | --- |
| `v` | skjemaversjon (1) |
| `days["ÅÅÅÅ-MM-DD"].p` | status per bønn: `jamaah`, `ontime`, `late`, `missed`, `qada`, `excused` |
| `days[…].qd` | datoen en tapt bønn ble tatt igjen (når `p` er `qada`) |
| `days[…].s` | sunna- og frivillige bønner som er bedt (`fajr_b`, `dhuhr_b`, `duha`, `witr` …) |
| `days[…].t` | antall rak'aer tarawih (0–40) |
| `days[…].f` | faste: `fast`, `missed`, `sunnah`, `qada`, `other` |
| `debt`, `paid` | anslått gjeld uten dato per bønn og for faste, og hvor mye av den som er betalt |
| `tt.days["ÅÅÅÅ-MM-DD"]` | moskeens tider: 6 tall (minutter etter midnatt, `null` = mangler) |
| `tt.name` | moskeens navn |
| `am` | automatisk «tapt»: `from` (tidspunktet da det ble slått på) og `done` (siste dag som er behandlet) |
| `set` | innstillinger: språk, sted, metode, Asr, høye breddegrader, justering, Hijri-justering, ukestart, sifre, klokke, sunna-valg, varsler (se `DEF` i `app.js`) |
| `ts` | tidspunktet for siste lagring (ms) |

Gjenstående qada for en bønn regnes slik: antall dager merket `missed` pluss `debt` minus `paid`. «Jeg har tatt igjen én» gjør den eldste `missed`-dagen om til `qada`. Finnes ingen slik dag, økes `paid` i stedet.

**Sikkerhetskopi.** En sikkerhetskopi er hele `S` som JSON, i filen `thabat-ÅÅÅÅ-MM-DD.json`.
- Ved gjenoppretting går filen gjennom `clean()`.
- Filer over 20 MB avvises.

**Migrering.** Skjemaet har bare én versjon. Endres formatet, må `v` økes og `clean()` lese den gamle formen. Brukerens data må aldri slettes ved oppgradering.

## 4. Miljøvariabler og hemmeligheter

Appen trenger ingen nøkler for å kjøre. Bare signering av Android-utgaven bruker hemmeligheter, og de skal aldri inn i git:

| Navn | Brukes av | Innhold |
| --- | --- | --- |
| `SALATI_KEYSTORE_PATH` | Gradle lokalt | stien til opplastingsnøkkelen (`.jks`) |
| `SALATI_KEYSTORE_PASSWORD` | Gradle, CI | passordet til nøkkellageret |
| `SALATI_KEY_ALIAS` | Gradle, CI | aliaset til nøkkelen (for eksempel `salati`) |
| `SALATI_KEY_PASSWORD` | Gradle, CI | passordet til nøkkelen |
| `SALATI_KEYSTORE_BASE64` | bare CI (GitHub-hemmelighet) | `base64 -w0 salati-upload.jks` |

I stedet for miljøvariablene kan du bruke filen `android/keystore.properties`. Den holdes utenfor git av `.gitignore`. Hvordan nøkkelen lages, står i README.

Testene bruker `SALATI_BASE` og `SALATI_FIXTURES`. Begge settes av `tests/run.js`. `VERBOSE=1` viser alt testene skriver ut.

## 5. Installasjon og kjøring

Du trenger Node 22. For Android trengs i tillegg JDK 21 og Android SDK 36, og for iOS Xcode 26 på en Mac.

```sh
cd salati
npm ci                 # henter avhengigheter og lager web/vendor/
npm run serve          # webversjonen på http://localhost:8000
npx cap sync           # kopierer web/ inn i android/ og ios/ etter hver endring
npm run android:debug  # APK for testing
npm run android:release  # signert AAB for Google Play (krever nøkkelen over)
npx cap open ios       # åpner Xcode
```

## 6. Testing

```sh
npm run lint           # ESLint (eslint.config.mjs)
npm test               # alle tester; npm test -- <ord> kjører bare filer med ordet i navnet
VERBOSE=1 npm test -- logging
```

`tests/run.js` starter en liten statisk server (`tests/server.js`) på en ledig port. Deretter kjører den hver testfil for seg.

En fil regnes som feilet hvis den:
- avslutter med en annen kode enn 0, eller
- skriver en linje med `FAIL`, eller
- skriver en liste over sidefeil som ikke er tom.

Skjermbilder havner i `tests/out/`, som ikke ligger i git. I CI lastes mappen opp når noe feiler.

| Fil | Sjekker |
| --- | --- |
| `unit/timetable-parser` | 14 tabelloppsett: datoer, 12/24 t, kolonner fra høyre mot venstre, rader som mangler, OCR-støy, d/m uten årstall, årsskifte |
| `unit/qibla` | retningen mot adhan-biblioteket for 9 steder (avvik under 0,1°), avstand og misvisning |
| `e2e/times-reference` | 540 bønnetider (15 steder × 6 datoer × metoder) mot adhan 4.4.6, avvik høyst 2 min |
| `e2e/logging`, `today`, `automiss` | logging, angring, qada-summer, gjeld, automatisk «tapt» |
| `e2e/ramadan-and-blocked-storage`, `fasting` | ramadan og spesielle dager, fasteknapper, appen uten tilgang til localStorage |
| `e2e/timetable-only`, `preview-timetable`, `offline-ocr` | import av moskeens timeplan, bildelesing uten nett, hurtigbuffer, personvernsiden |
| `e2e/backup-export`, `places`, `qibla`, `summary`, `screens`, `sky` | sikkerhetskopi, stedssøk, kompass, sammendrag og meny, skjermer, himmelen |
| `e2e/security-xss` | en sikkerhetskopi med HTML/skript i navnene: ingenting kjøres, navnene vises som tekst, ugyldige felt kastes |
| `e2e/accessibility` | axe-core på 8 skjermer × ar/en × lys/mørk |
| `e2e/layout-sizes` | 320×568, 844×390, 820×1180, 1180×820: ingen vannrett rulling |
| `e2e/native`, `native-widget`, `preview-claude` | Capacitor-broen (simulert), widget-loggen, visning i Claude |

**Hva testene ikke dekker:** ekte telefoner, ekte varsler, widgeten på en ekte hjemskjerm, kompassensoren og butikkenes gjennomgang. Disse må prøves for hånd. Se sjekklisten i README.

## 7. CI/CD

`.github/workflows/salati-apps.yml` kjører ved hver endring i `salati/` og har tre jobber:

1. **test:** `npm ci`, Chromium, `npm run lint` og `npm test`.
2. **android:** venter på at test er grønn. Bygger en debug-APK, og en signert AAB hvis hemmelighetene finnes.
3. **ios:** venter også på test. Bygger iOS-prosjektet uten signering.

Filene du kan laste ned ligger under Artifacts på siden for hver kjøring.

## 8. Publisering

Før hver ny opplasting:

1. Øk `versionCode` med 1 i `android/app/build.gradle`. Endre `versionName` hvis du vil.
2. I Xcode: øk Build, og Version hvis du vil.
3. Hvis noe i `web/` er endret: øk `V` i `web/sw.js` (for eksempel `salati-v9` → `salati-v10`), så installerte webapper henter de nye filene.
4. Kjør `npm run lint`, `npm test` og `npx cap sync`, og bygg.
5. Prøv på en ekte telefon: varsler, widget og kompass.

Butikktekster og skjermbilder ligger i `store/`. Personvernsiden er `web/privacy.html`, publisert på GitHub Pages. E-postadressen for brukerstøtte mangler fortsatt der.

## 9. Vedlikehold

- **Avhengigheter:** `npm outdated` og `npm audit`.
  - Capacitor 9 finnes, men å gå over til den er et større oppgraderingsprosjekt.
  - Sårbarhetene `npm audit` melder i dag, gjelder bare byggeverktøy (`@capacitor/cli` og `@capacitor/assets`). De havner ikke i appen. Se revisjonsrapporten.
- **Stedsliste:** `scripts/build_places.py` bygger `web/data/places.txt` fra GeoNames-filer.
- **Magnetisk modell:** WMM2025 gjelder til 2030. Da må koeffisientene i `web/qibla.js` byttes.
- **Tekster:** nye tekster legges i `web/i18n.js` på begge språk.
- **Native ikoner:** endre `resources/` og kjør `npm run assets`.
