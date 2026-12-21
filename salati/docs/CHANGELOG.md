# Endringslogg

Versjonsnummeret i butikkene er fortsatt 1.0.0 (versionCode 1). Appen er ikke lagt ut offentlig ennå.

## Desember 2026: ny himmel

- **Ny himmel:** himmelen i toppen av I dag er tegnet på nytt for å se mer naturlig ut.
  - Skyene har volum og skygge og lyses fra solens side. Ved soloppgang og solnedgang blir de rosa og oransje, og like etter solnedgang lyses de nedenfra.
  - Solen har lysglans og en svak ring rundt seg.
  - Månen har kratere og hav, viser riktig fase og vender den lyse siden mot solen.
  - Om natten synes stjerner i ulike farger, Melkeveien og av og til et stjerneskudd.
  - Åser i forgrunnen viser horisonten.
- **Rettet:** solen ble skjult bak bønnesirklene ved soloppgang og solnedgang. Nå tegnes solens lys foran sirklene, og sirklene som ikke er logget er gjennomsiktige.
- **Ytelse:** det som står stille tegnes bare én gang i minuttet. Med prosessoren strupet til ¼ fart var ingen bildeoppdatering over 50 ms.
- Hurtigbufferen er hevet til `salati-v10`.

## Desember 2026: teknisk revisjon

Hele revisjonen står i `docs/AUDIT-2026-12.md`.

**Rettet**

- **Moskeens timeplan:**
  - Datoer skrevet som «1/12» uten årstall gav ingen startdato. Etter den 20. i måneden ble timeplanen da lagt på neste måned, og I dag viste ingen tider.
  - Nå leses slike datoer. En tabell uten årstall får året som ligger nærmest dagen den leses inn, også over nyttår.
- **Kontrast:**
  - Knapper og «nå»-merket hadde for svak kontrast i mørk modus.
  - Det samme gjaldt slett-knappen, valgt språk i menyen og tidene for bønner som ikke har kommet ennå. Alt når nå 4,5:1.
- **Tilgjengelighet:**
  - Qada-siden har fått en hovedoverskrift (h1).
  - Menyen har gyldig dialogrolle.
  - Tab-tasten holder seg nå inne i åpen meny eller ark.
  - Dagene i kalenderen leses opp med Hijri-datoen.
- **Liggende telefon:** dagbuen tar ikke lenger hele skjermhøyden.
- **Robusthet:**
  - Angre husker 20 steg i stedet for 50, fordi hvert steg er en full kopi av dataene.
  - Sikkerhetskopier over 20 MB avvises før de leses inn i minnet.
- Hurtigbufferen er hevet til `salati-v9`, så installerte webapper henter endringene.

**Lagt til**

- Automatiske tester: `npm test` kjører 23 testfiler (2 enhetstester og 21 i nettleser), og alle sjekker resultatene sine. Blant dem er en sikkerhetstest med en sikkerhetskopi som inneholder skript.
- Lint: `npm run lint` med ESLint.
- CI: en testjobb som må bli grønn før Android og iOS bygges.
- Dokumentasjon: `docs/TECHNICAL.md`, denne loggen og revisjonsrapporten.

## Tidligere (desember 2026)

- 19.12: bønner som ikke er logget, regnes som tapt når dagen er over (kan slås av).
- 17.12:
  - Appen heter nå ثبات / Thabat, med ordmerke i Reem Kufi og kortere navn i butikkene.
  - Play-ikonet er en 32-biters PNG, og adressen til personvernsiden står i butikknotatene.
- 12.12: første versjon, med alt som kom til den dagen:
  - bønne- og fastelogg, qada og angre
  - Android- og iOS-app med varsler
  - engelsk grensesnitt
  - moskeens timeplan fra bilde, PDF eller tekst
  - Qibla, suhoor- og iftarvarsler
  - widgeter, og logging fra widgeten
  - sammendrag og ☰-meny
  - levende himmel
  - steder over hele verden
  - personvernmanifester for iOS
  - butikktekster og skjermbilder
