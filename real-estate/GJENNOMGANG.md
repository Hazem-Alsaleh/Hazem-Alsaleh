# Teknisk og visuell gjennomgang – desember 2026

Gjennomgangen dekker hele nettsiden: arkitektur, lagring, server og API, sider og design, mobil og nettbrett, tilgjengelighet (WCAG 2.2 AA), innlogging, administrasjonspanelet, sikkerhet (OWASP), ytelse, søkemotorer, arabisk og høyre-til-venstre, feilhåndtering, tester, personvern, drift og dokumentasjon.

Gjenopprettingspunkt: commit `ae68e1d` (siste versjon før gjennomgangen). Alle endringer kan rulles tilbake dit.

## Slik ble det testet

| Hva | Verktøy | Omfang |
| --- | --- | --- |
| Automatiske tester | `npm test` (node:test) | 31 tester: API, innlogging, sikkerhet, data, e-post, sikkerhetskopi |
| Sider i nettleser | Playwright + Chromium | 12 adresser × mobil 375 px, nettbrett 820 px og PC 1440 px i lys modus, mobil og PC i mørk modus = 60 kjøringer |
| Tilgjengelighet | axe-core 4 (WCAG 2.0, 2.1 og 2.2, nivå A og AA) | Alle offentlige sider og alle 9 visninger i panelet |
| Ytelse og SEO | Lighthouse 12, mobil (simulert tregt 4G) | 8 sider |
| Sikkerhet | `curl`-prøver mot den ekte serveren, kodegjennomgang | Tilgang, filer, stier, innlogging, skjemaer, hoder, data som vises offentlig |
| Pakker | `npm audit`, `npm outdated` | Alle avhengigheter |
| Layout-hopp | PerformanceObserver (layout-shift) | Mobil 412 px |

Testserveren brukte den ekte koden med egne testdata (6 boliger, 2 meglere, 1 henvendelse) i en midlertidig mappe. Prosjektets `data/` ble ikke rørt.

## Funn og rettelser

Ingen kritiske funn. Alle funnene under er rettet, unntatt de som står under «Gjenstående».

### Høy

1. **Siden hoppet mens den lastet (CLS).** Toppmenyen settes inn av JavaScript etter at dataene er hentet, så alt innhold ble skjøvet 117 px ned. På kontaktsiden skjedde det samme når «مكاتبنا» ble skjult, og på meglersiden når meglerkortene kom inn.
   - Målt før: meglersiden 0,84, kontaktsiden 0,17, kartet 0,14, leiesiden 0,14. Google regner over 0,25 som dårlig og under 0,1 som god.
   - Målt etter: 0,001–0,027 på alle sider.
   - Rettet slik:
     - plassen til toppmenyen holdes av med samme farger (`style.css`)
     - «مكاتبنا» er skjult fra start, og serveren viser den på forhånd når det finnes kontorer (`contact.html`, `pages.js`, `app.js`)
     - én rad med meglerkort holdes av (`style.css`)

### Middels

2. **Serverfeil (500) ved ødelagt informasjonskapsel.** En informasjonskapsel med ugyldig %-koding fikk `decodeURIComponent` til å kaste en feil. Det ga statuskode 500 på alle forespørsler med den, også de offentlige. Nå brukes råverdien (`server/lib/auth.js`), og en ny test sjekker dette.
3. **Motstridende signaler til søkemotorer.** `sitemap.xml` listet salgs- og leielisten som to sider, men begge pekte til `properties.html` som kanonisk adresse, og de hadde samme tittel. Nå har «للبيع» og «للإيجار» hver sin kanoniske adresse, tittel og beskrivelse. Lister med filtre peker til en av dem (`server/app.js`, med test).
4. **Små bilder som ikke fantes (404).** Boligkortene ba om `assets/img/thumbs/…`, men den mappen ble fjernet tidligere. Hvert kort ga derfor en feilet forespørsel og en feilmelding i konsollen, før det fullstendige bildet ble lastet. Medfølgende bilder brukes nå direkte (`main.js`). Bilder som lastes opp i panelet, har fortsatt sin lille versjon.
5. **WCAG 2.5.3 Etikett i navn (alle sider).** Logoen er en lenke. Navnet skjermlesere leste opp, inneholdt ikke slagordet som står synlig i logoen. Nå inneholder det hele den synlige teksten (`main.js`).

### Lav

6. **WCAG 2.5.8 Målstørrelse i panelet.** Knappene for å flytte og slette bilder var 22 × 22 px. Nå er de minst 28 × 28 px (`admin.css`).
7. **Overskriftsrekkefølge i boliglisten.** På mobil er filterpanelet med sin h2 skjult, så kortene (h3) kom rett etter h1. Lagt til en skjult h2 «نتائج البحث» for skjermlesere (`properties.html`).
8. **Første bilde i resultatlisten ble lastet sist.** Alle kortbilder hadde `loading="lazy"`, også det som er størst øverst på siden. Nå lastes bildene i de to første kortene med en gang (`main.js`).
9. **Kort mellomlagring.** Skript og stilark har versjon i adressen, men ble bare lagret i én time. Nå beholdes de i et år. Filer uten versjon beholdes fortsatt i én time (`server/app.js`, med test).
10. **Personvern.** Kontaktskjemaet og skjemaet for visning sa ikke hva opplysningene brukes til (salgs- og leieskjemaene gjorde det). Nå står det en kort setning under begge.

## Resultater etter rettelsene

### Automatiske tester
`npm test`: **31 av 31 bestått** (før gjennomgangen: 29; to nye tester, og én eksisterende test er utvidet).

### Nettleser (60 kjøringer)
- 0 JavaScript-feil
- 0 feilede forespørsler (før: 404 på 7 sider)
- 0 sider med horisontal rulling
- 0 brudd på WCAG 2.2 AA ifølge axe (før: brudd på 11 sider)
- nøyaktig én h1 per side

Panelet (9 visninger, mobil og PC) har ingen JavaScript-feil og ingen horisontal rulling. axe melder fortsatt at søylene i besøksdiagrammet er smale på mobil. De samme tallene finnes i tabellen «عرض الأرقام يوماً بيوم» rett under, og en likeverdig kontroll på siden er et unntak i WCAG 2.5.8. Det er derfor ikke et brudd.

### Lighthouse, mobil

| Side | Ytelse | Tilgjengelighet | Beste praksis | SEO | CLS før → etter |
| --- | --- | --- | --- | --- | --- |
| Forsiden | 74 (81 før) | 100 | 100 (96) | 100 | 0 → 0,001 |
| Boligliste | 76 (75) | 100 (98) | 100 (96) | 100 | 0 → 0,005 |
| Bolig | 72 (71) | 100 | 100 (96) | 100 | 0 → 0,002 |
| Salg | 96 (96) | 100 | 100 (96) | 100 | 0 → 0 |
| Leie | 96 | 100 | 100 | 100 | 0,14 → 0 |
| Meglere | 97 | 100 | 100 | 100 | 0,84 → 0,005 |
| Kart | 73 (73) | 100 | 100 | 100 | 0,142 → 0,001 |
| Kontakt | 97 (90) | 100 | 100 | 100 | 0,168 → 0,004 |

Ytelsestallet varierer med 5–10 poeng mellom kjøringer. Lighthouse kjørte mot Node direkte, uten komprimering. I produksjon komprimerer Caddy (`encode zstd gzip` i `deploy/Caddyfile`), så de virkelige tallene skal være bedre. Det kunne ikke måles her.

### Sikkerhet
Prøvene ga riktig svar overalt:
- `data/`, `server/`, `.env`, `README.md`, `package.json`, `../` og `%2e%2e` gir 404.
- Panelets API gir 401 uten innlogging, og 403 uten CSRF-headeren.
- Etter 8 feil passord sperres brukernavnet (429), mens andre brukere fortsatt kan logge inn.
- En forespørsel på 300 KB gir 413, og ugyldig JSON gir 400.
- Utkast og interne felt (status, القيد العقاري, nøyaktig adresse, e-post for varsler, passord) finnes ikke i det offentlige API-et. Firmaets kontakt-e-post er offentlig med vilje.
- Det offentlige API-et sender ingen CORS-hoder, og `OPTIONS` og `TRACE` gir 404.
- Hodene er på plass: CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP, og HSTS over https. `X-Powered-By` sendes ikke.
- `npm audit`: 0 kjente sårbarheter.

### SEO
- Hver side har egen tittel, beskrivelse, kanonisk adresse og Open Graph.
- Det er én h1 per side, alle bilder har `alt`, og siden har `lang="ar" dir="rtl"`.
- `robots.txt` og `sitemap.xml` fungerer.
- En bolig som ikke finnes, gir 404.

## Endrede filer

| Fil | Endring |
| --- | --- |
| `server/app.js` | Egen kanonisk adresse og tittel for salgs- og leielisten, «مكاتبنا» vist på forhånd, mellomlagring i et år for filer med versjon |
| `server/lib/auth.js` | Ødelagt informasjonskapsel gir ikke lenger 500 |
| `server/test/api.test.js` | Nye og utvidede tester |
| `assets/css/style.css` | Plass til toppmenyen og meglerkortene (CLS) |
| `assets/js/main.js` | Ingen 404 for små bilder, logonavn med slagord, de første kortbildene lastes med en gang |
| `assets/js/pages.js` | «مكاتبنا» styres av den nye skjulte starttilstanden |
| `assets/js/property.js` | Personvernsetning under skjemaet for visning |
| `contact.html` | «مكاتبنا» skjult fra start, personvernsetning |
| `properties.html` | Skjult h2 for resultatene |
| `admin/admin.css` | Større bildeknapper |
| `README.md` | Dokumentasjon av endringene og testene |
| `GJENNOMGANG.md` | Denne rapporten (ny) |

Ingen filer er slettet. Det er ingen endringer i datamodellen og ingen nye migreringer. Eksisterende data trenger ingen omgjøring.

## Gjenstående problemer og risikoer

- **Personvernerklæring mangler (middels).** Navn, telefon og meldinger fra skjemaene lagres til en administrator sletter dem, og det finnes ingen egen side som forklarer dette eller ingen fast slettefrist. Teksten krever beslutninger fra eieren (behandlingsansvarlig, hvor lenge data beholdes, kontaktpunkt), så den er ikke skrevet. GDPR kan gjelde hvis siden retter seg mot personer i EU/EØS, for eksempel syrere i Europa.
- **Store bilder (middels for ytelse).** Bildene på forsiden og salgs- og leiesidene er JPEG på 150–260 KB i opptil 1600 px. Det gir LCP på 5–6 sekunder i Lighthouse sin simulerte trege mobil. Anbefalt: WebP- eller AVIF-versjoner og `srcset` med mindre varianter.
- **Komprimering avhenger av Caddy.** Kjøres Node uten Caddy foran, sendes tekst ukomprimert. Oppsettet i `DRIFT.md` dekker dette.
- **Plassholderdata.** Telefon (`+963 11 000 0000`), e-post (`info@example.com`) og adresse er eksempler til de endres i panelet. Panelet viser dem som oppgaver på forsiden sin.
- **Pakker.** nodemailer 10.6.11 (samme hovedversjon) og 11.1.0 er ute. Oppdater og send en test-e-post fra panelet etterpå. Ekte e-postutsending kunne ikke testes her.
- **Lagring i JSON-filer.** Passer for én server og noen tusen boliger. Serveren kan ikke kjøres i flere eksemplarer samtidig. Det finnes nattlig sikkerhetskopi.
- **Strukturerte data.** Boligene har ikke `schema.org`-data (JSON-LD). Det kan gi rikere visning i søkeresultater.
- **Overvåking.** Det er ikke satt opp oppetidsovervåking eller varsling. Loggene går til journald.
- **Ingen automatisk testkjøring (CI).** Testene kjøres manuelt med `npm test`.

## Hva som ikke kunne testes

- **Firefox, Safari og Edge:** bare Chromium finnes i testmiljøet.
- **Ekte telefoner og nettbrett:** mobil og nettbrett er emulert i Chromium.
- **Skjermlesere (VoiceOver, TalkBack, NVDA):** axe dekker bare den delen av WCAG som kan sjekkes automatisk. Manuell test med skjermleser er ikke gjort.
- **Produksjonsserveren:** domene, DNS, SSL-sertifikat, HSTS, Caddy-komprimering, systemd og sikkerhetskopi på serveren. Det finnes ingen tilgang til en produksjonsserver.
- **Ekte e-postutsending (SMTP):** testene bruker en falsk e-posttjener.
- **Google Search Console og faktisk indeksering.**
- **Lasttest med mange samtidige besøkende:** ikke gjort.
- **Ytelse på ekte mobilnett:** Lighthouse simulerer nettet.
- **Kartfliser, stedssøk (Nominatim) og nabolaget (Overpass):** eksterne tjenester. De ble blokkert i testene for å gi stabile resultater, og ble ikke testet mot de ekte tjenestene i denne runden.

## Er nettsiden klar for produksjon?

Det er ingen kjente kritiske eller høye feil igjen i koden, og alle automatiske tester og nettlesertester består. Det betyr ikke at nettsiden er bevist feilfri eller sikker. Den er **ikke verifisert i produksjon**. Før åpning må dette gjøres:

1. Sett den opp på serveren etter `DRIFT.md` (https, `SITE_URL`, `TRUST_PROXY=1`, `COOKIE_SECURE=1`).
2. Legg inn ekte firmanavn, telefon, e-post og adresse i panelet.
3. Konfigurer SMTP og send en test-e-post fra panelet.
4. Bestem og skriv en personvernerklæring.
5. Test siden i Safari på iPhone og i Chrome på Android.

## Anbefalte neste steg

1. Personvernerklæring og slettefrist for gamle henvendelser.
2. WebP og `srcset` for de store bildene.
3. Oppetidsovervåking av forsiden (for eksempel hvert 5. minutt) med varsel på e-post.
4. Oppdater nodemailer og test e-post.
5. JSON-LD (`RealEstateListing`) på boligsidene.
6. Automatisk kjøring av `npm test` ved hver endring (CI).
