# Eiendomsmegler-nettside for Syria (arabisk)

En arabisk nettside for salg og utleie av boliger i alle Syrias 14 provinser. Teksten leses fra høyre mot venstre. Siden har et administrasjonspanel der firmaet legger inn boliger, bilder og meglere og leser henvendelser fra skjemaene. Strukturen er inspirert av norske meglersider som EIE, men design og tekst er laget fra bunnen av.

## Innhold

| Del | Hva den gjør |
| --- | --- |
| `index.html` | Forsiden |
| `sale.html` | Kjøp og salg (البيع والشراء): søk, nyeste salgsboliger, kjøperguide, salgsprosess og skjema for verdivurdering |
| `rent.html` | Leie og utleie (الإيجار): søk, nyeste utleieboliger, leietakerguide, utleieprosess, «خدمات التأجير» (tjenestene for utleiere, foreløpig uten priser) og skjema for å leie ut |
| `properties.html`, `property.html` | Søkeresultater (alltid enten salg eller leie) og boligside |
| `agents.html`, `contact.html` | Meglere og kontakt |
| `map.html` | Interaktivt kart over Syria (خريطة سوريا), se under |
| `sell.html` | Gammel adresse, sender videre til `sale.html` |
| `admin/` | Administrasjonspanelet (`/admin/`) |
| `server/` | Node.js-server (Express) med API, innlogging og bildeopplasting |
| `assets/js/config.js`, `locations.js`, `listings.js` | Startdata og lister over provinser, byer, boligtyper osv. |
| `assets/map/`, `assets/vendor/leaflet/`, `tools/build-map-data.js` | Kartdata, kartbiblioteket Leaflet og skriptet som lager kartdataene |
| `data/` | Opprettes ved første start. Her lagres boliger, meglere, innstillinger, henvendelser og brukere (JSON-filer). Ikke i git. |
| `uploads/` | Bilder lastet opp fra panelet. Ikke i git. |

## Tjenester for utleiere («خدمات التأجير»)

På `rent.html` under «مراحل التأجير» står tjenestene firmaet tilbyr utleiere, med hva hver tjeneste omfatter:
- تأسيس عقد الإيجار (etablering av leieforhold): befaring, vurdering av leiepris, oppfølging av interesserte, kontroll av leietakers identitet og betalingsevne, forhandling, leiekontrakt, dokumentasjon av depositum, overtakelse og nøkler
- باقة التسويق العقاري (markedspakke): profesjonell annonse, publisering på nettsiden, markedsføring i sosiale medier, fremhevet annonse i 30 dager
- تنظيم المعاينات (visninger): avtaler med interesserte og fremvisning
- التصوير العقاري (fotografering)
- إدارة العقار (forvaltning), valgfri

Prisene står på hver tjeneste og hentes fra innstillingene i panelet (se under).

## Tjenester for selgere («خدمات البيع»)

På `sale.html` under «مراحل البيع» står det firmaet gjør for den som selger. Det er hentet fra det salgssiden allerede lover:
- تقييم العقار (verdivurdering): befaring, pris basert på faktiske salg i området, skriftlig vurdering innen 48 timer. Gratis og uforpliktende.
- تجهيز الأوراق (papirene): skjøtet, utskriften fra grunnboken (القيد العقاري) med heftelser, og at det ikke er ubetalte regninger
- التصوير والإعلان: foto, annonse på nettsiden, og visning for registrerte interesserte kunder
- المعاينات والتفاوض: visninger med seriøse kjøpere og forhandling på selgers vegne
- العقد والفراغ: kjøpekontrakten og tinglysingen i grunnboken
- إذا كنت خارج سوريا: salg med fullmakt, og oppfølging over WhatsApp

Overskriften sier at provisjonen (fra innstillingene) betales av selger etter salget, og at kjøperen ikke betaler provisjon. Kalkulatoren for salg står rett under tjenestene, som på leiesiden.

## Priser, provisjon og kostnadskalkulator («حاسبة التكلفة»)

Alle beløp på nettsiden, i panelet og i e-postene er i syriske lira (ل.س), den nye liraen etter at Syria fjernet to nuller 1. januar 2026. Ingen steder viser eller tar imot dollar. Har en server priser lagret i dollar fra en eldre versjon, regnes de om første gang den nye versjonen starter (`server/lib/migrate.js`). Den bruker kursen som var lagt inn i panelet, ellers 140 ل.س for $1. Faste gebyrer rundes til nærmeste 500 ل.س, og serverloggen sier hva som ble regnet om.

Prisene og provisjonen settes i panelet under «الإعدادات» → «الأسعار والعمولات», og vises overalt på nettsiden der de nevnes:

| Felt | Standard | Betyr |
|---|---|---|
| عمولة البيع | 2,5 % | av salgsprisen, betales av selger etter salget |
| الحد الأدنى لعمولة البيع | 150 000 ل.س | minste provisjon ved salg: gir 2,5 % mindre enn 150 000 ل.س (salgspris under 6 millioner ل.س), er provisjonen 150 000 ل.س |
| تأسيس عقد الإيجار | 150 % | av én månedsleie, betales én gang av utleier |
| باقة التسويق العقاري | 3 000 ل.س | |
| تنظيم المعاينات | 1 500 ل.س | per visning |
| التصوير العقاري | 3 500 ل.س | |
| إدارة العقار | 10 % | av månedsleien, hver måned (valgfritt) |

Et tomt felt skjuler prisen, og da er tjenesten heller ikke med i kalkulatoren.

- **Salgssiden** har en kalkulator under «خدمات البيع»: kunden skriver forventet salgspris, og får provisjonen og hva som blir igjen. Gir prosenten mindre enn minstebeløpet, viser den minstebeløpet. Den minner om at gebyrer og skatt ved tinglysing ikke er med.
- **Leiesiden** har en kalkulator under tjenestene: kunden skriver forventet månedsleie, velger tjenester og antall visninger, og får hver post, totalsummen én gang og forvaltning per måned.
- Alt regnes i lira, også de faste prisene, så totalsummen er én sum.
- Tallene kan skrives med komma, mellomrom eller arabiske sifre.
- Annonsene viser ikke prosentsatsene, bare at kjøperen eller leietakeren ikke betaler provisjon.

## Boligkortene

Boligene vises som kort i samme stil som Airbnb:
- avrundet bilde der kunden kan bla gjennom opptil seks bilder uten å åpne annonsen, med sveip på mobil eller piler og prikker på PC
- et hvitt merke med «جديد» på boliger som er lagt ut de siste sju dagene, eller «للبيع»/«للإيجار» der salg og leie står blandet
- tittel som «شقة في المزة», deretter areal og rom, og pris

På forsiden, på salg- og leiesidene og under «عقارات مشابهة» står kortene i rader som kan blas sidelengs med pilene i overskriftslinjen. Salg- og leiesidene har også en egen rad for hver provins med minst tre boliger. Søkeresultatene vises i rutenett.

Firmaet heter **سوريا للعقارات**, på engelsk **Syria Real Estate**, forkortet **SRE**. Logoen er to bånd som er flettet i hverandre (et grønt kvadrat og en terrakotta rombe) rundt en liten rombe i midten. Den står i `BRAND_MARK` i `assets/js/main.js` (og samme kopi i `admin/admin.js`). Fargene styres i CSS (`.brand-mark`): grønt og terrakotta på krem. På grønne flater og i mørk modus står merket på en liten krem brikke. Fane-ikonet er `assets/img/favicon.svg` og app-ikonet `assets/img/apple-touch-icon.png`. Navnet og den engelske linjen under («SRE · Syria Real Estate») kan endres i panelet under الإعدادات.

Fargene er skoggrønn (topplinje, knapper, bunn av siden), krem og beige (bakgrunner og toppfelt) og terrakotta (uthevinger og salgsnåler). Alle fargede flater har et svakt mønster av logoen (et «nett» av omrisset til SRE-merket): topplinjen, bunnen av siden, feltet nederst på forsiden, meglerkortene i annonsen og sidemenyen og innloggingen i panelet. Det lyse toppfeltet har samme mønster i mørk strek. Mønsteret ligger i CSS-variablene `--logo-net` og `--logo-net-ink` i `style.css`.

WhatsApp vises med den offisielle WhatsApp-logoen (fra Simple Icons, CC0) i en rund knapp i stedet for en stor grønn knapp.

## Prisindeks («مؤشر السوق»)

Under «مؤشر السوق» i panelet kan administratoren registrere og følge kvadratmeterprisene. Siden er bare for innloggede administratorer, og ingenting herfra vises på nettsiden ennå.

- **Registrering («إضافة سجل سعري»):** gjennomført handel («صفقة فعلية») eller prisantydning («سعر مطلوب»), salg eller utleie, provins, by eller bydel, gate, boligtype, standard, eierform, areal, pris i lira, dato, solcelleanlegg, egen brønn eller tank, kilde og merknad. Pris per m² vises mens man skriver. Registreringer kan endres og slettes.
- **Lira:** alle priser og kvadratmeterpriser er i lira. Husk at liraen faller i verdi over tid (inflasjon), så en stigende kurve kan skyldes valutaen og ikke bare markedet.
- **Boligene på nettsiden** kan tas med som prisantydninger (avkrysning, på som standard). De lagres ikke i indeksen, men beregnes hver gang.
- **Filtre:** salg eller utleie, provins, by eller bydel, boligtype (leilighet som standard, så like boliger sammenlignes), standard, kilde, periode (12 eller 24 måneder, eller alt).
- **Tall:** median pris per m² samlet, for gjennomførte handler og for prisantydninger, forskjellen mellom dem i prosent, og gjennomsnittlig areal. Median brukes fordi én svært dyr eller billig bolig ikke drar tallet så mye.
- **Grafer:** utviklingen måned for måned (gjennomført heltrukket med sirkler, prisantydning stiplet med firkanter, verdier når man holder over en måned, og tabellen under), og pris per m² per provins, eller per by og bydel når en provins er valgt.
- **Tabell:** alle registreringene, 25 om gangen.

Grafene er laget uten eksterne biblioteker, så sikkerhetsreglene for skript gjelder fortsatt.

**Videre plan:** når det er nok data, kan nettsiden få en offentlig side med prisstatistikk per provins og by, slik FINN har. Da bør bare samlede tall (median og antall) publiseres, ikke enkeltregistreringer, og bare der det er nok registreringer til at enkeltsalg ikke kan kjennes igjen.

## Besøksstatistikk

Under «الإحصاءات» i panelet ser administratoren:
- hvor mange ganger annonsene er åpnet hver dag
- hvor mange forskjellige personer som åpnet dem
- hvor mange ganger noen trykket «ring» eller WhatsApp i en annonse

Statistikken vises for de siste 7, 30 eller 90 dagene, samlet og per bolig, med tall for hver dag. Redigeringssiden for en bolig viser tallene for de siste 30 dagene, og oversikten viser visningene den siste uken.

Personvern:
- Ingen informasjonskapsler (cookies) og ingen IP-adresser lagres.
- «Forskjellige personer» telles med en kort, saltet hash av IP-adresse og nettleser. Saltet byttes hver dag og kastes, så samme person kan ikke følges fra dag til dag. Den som besøker en annonse to dager, telles én gang hver dag.
- Innloggede administratorer og kjente roboter telles ikke. En person kan gi maks 20 visninger per annonse per dag.
- Tallene lagres i `data/stats.json` (bare tall per dag), og eldre data enn omtrent ett år slettes automatisk.

## Boligannonsen (`property.html`)

Annonsen følger samme rekkefølge som boligannonsene på FINN:

1. Stort bilde med knapp tilbake og deling.
2. Knappene «الصور» (alle bildene), «المخطط» (plantegning, hvis lagt inn) og «الخريطة».
3. Område som overskrift (for eksempel «المزة، دمشق»), deretter annonsens tittel.
4. Megleren med bilde og telefon.
5. Pris med pris per m², om prisen kan forhandles, og at kjøperen ikke betaler meglerhonorar. For utleie vises i stedet forskudd, depositum og om boligen er møblert. Under står regelen for meglerhonorar med lenke til «حقوقك وواجباتك».
6. «معلومات أساسية» med «عرض المزيد».
7. «المزايا» (fasiliteter).
8. «عن العقار» med «عرض المزيد».
9. «مواعيد المعاينة»: visningstider med «أضف إلى التقويم» (kalenderfil) og knapp for å melde seg på visning. Uten faste tider kan kunden be om en tid.
10. «الموقع»: kart over området (omtrentlig plassering) og «عن المنطقة» med soloppgang og solnedgang om sommeren og vinteren, og nærmeste byer og bydeler. Under står «قريب من العقار»: de nærmeste skolene, helsestedene, apotekene, butikkene, moskeene og kirkene, parkene og bussholdeplassene, med avstand (se «Nabolaget» under).
11. «لديك سؤال عن العقار؟»: megleren med knapper for å ringe, sende melding og se meglerne i provinsen.

Kartet i annonsen lastes først når kunden blar ned til det, så toppen av siden laster like raskt som før. Under kartet er det knapper som åpner stedet i Apple Maps og Google Maps, slik at kunden kan få veibeskrivelse i appen på telefonen.

**Hvorfor ikke Apple Maps direkte i siden?** Apple Maps på nettsider (MapKit JS) krever et betalt medlemskap i Apple Developer Program og en nøkkel som lages på serveren. Kartet bruker derfor OpenStreetMap, som har detaljerte gater med arabiske navn i syriske byer. Får firmaet et Apple-utviklerkonto, kan kartet byttes.

## Nabolaget («قريب من العقار»)

Når megleren plasserer boligen på kartet i panelet, henter panelet steder innen 1,5 km fra OpenStreetMap (gjennom den gratis Overpass-tjenesten): skoler og barnehager, universiteter, sykehus og legesentre, apotek, butikker, bakerier og markeder, moskeer og kirker, parker og lekeplasser, og busstasjoner. De fem nærmeste av hver sort vises i panelet. Megleren kan fjerne det som er feil eller hente på nytt med «جلب من جديد». Stedene lagres med boligen når den lagres.

- Stedene hentes bare én gang per bolig (og på nytt når nålen flyttes), ikke for hver besøkende. Det holder bruken av den gratis tjenesten lav.
- Annonsen viser de tre nærmeste av hver sort, med avstand i luftlinje.
- **Personvern:** er det nøyaktige stedet skjult, regnes avstandene fra det avrundede punktet som vises på kartet, ikke fra adressen, og avrundes til 50 m. Ellers kunne man regnet seg fram til adressen. Koordinatene til stedene sendes ikke til nettsiden.
- OpenStreetMap er laget av frivillige og er ikke fullstendig, særlig utenfor de store byene. Annonsen sier det.

## Kartet over Syria (`map.html`)

Kartet ligger i menyen som «خريطة سوريا», mellom «الوسطاء» og «اتصل بنا». Det er bare på arabisk.

- **Provinsene** er farget etter hvor mange boliger som er lagt ut der, og viser antallet. Velg «للبيع» eller «للإيجار» for å se bare salg eller leie.
- **Klikk på en provins** for å se underdistriktene (النواحي), byene og landsbyene, boligene i provinsen, megleren som har området, og knapper rett til søket.
- **Boligene** vises som nåler med pris: terrakotta for salg og mørk grønn for leie. Klikk på en nål for å se boligen. Ligger flere boliger tett, samles de i én rund markør med antallet. Trykk på den for å zoome inn. Står de på samme sted, vises en liste.
- **«N عقارات في هذا الجزء من الخريطة»**: knappen nederst på kartet (øverst på mobil) viser en liste over boligene du ser i kartet. Listen følger kartet: flytt eller zoom, og den oppdateres. Står musen over en bolig i listen, markeres den på kartet.
- **Søkefeltet** finner alle 7 636 byer, landsbyer og bydeler i Syria.
- **«قمر صناعي»** viser satellittbilder. Standard er det lette kartet, som laster raskt også på trege nett.
- **«رجوع»** ved siden av «كل العقارات / للبيع / للإيجار» (for seg selv, til venstre) går ett steg tilbake: fra sted til underdistrikt, til provins og til hele Syria (og lukker listen over boligene i kartet). Tilbake-knappen i nettleseren og på telefonen gjør det samme.
- Adressen oppdateres når du velger noe, så du kan dele en lenke direkte til en provins eller et sted, for eksempel `map.html#aleppo`.

Har megleren plassert boligen på kartet, vises den der (nøyaktig eller som område, se over). Når man zoomer inn på en by (fra zoomnivå 12), vises gatekart fra OpenStreetMap med gater, bygninger, moskeer, skoler og apotek. I demoen på claude.ai vises ikke gatekartet, fordi den siden ikke kan hente bilder fra andre nettsteder. Der vises vårt eget kart med grenser, byer, landsbyer og bydeler i stedet. Ellers plasseres boligen etter stedet den er lagt inn med (by eller bydel). 314 av de 317 stedene i listen har koordinater. Resten, og steder som legges til senere, vises midt i provinsen. Punktene for bydelene i Damaskus er omtrentlige.

**Kilder** (vises under «مصادر الخريطة» på kartet, og må beholdes):
- Grenser for provinser og underdistrikter: OCHA COD-AB, CC BY 3.0 IGO
- Byer og landsbyer: OCHA, OpenSyria og GeoNames, CC BY
- Nabolandene: Natural Earth
- Satellittbilder: EOxCloudless 2016 (oversiktsbildet i `assets/map/`) og ESA WorldCover 2021, CC BY 4.0. De detaljerte satellittbildene hentes fra `wmts.terrascope.be` og `tiles.maps.eox.at`, som derfor er tillatt i sikkerhetsreglene for bilder.
- Gatekart: OpenStreetMap (© OpenStreetMap-bidragsytere, ODbL), hentet fra `tile.openstreetmap.org`, som er tillatt i sikkerhetsreglene for bilder. OpenStreetMap-serverne er gratis, men drives av frivillige og er ikke laget for nettsteder med mye trafikk. Får siden mange besøkende, bør dere bytte til en kartleverandør med avtale (for eksempel Stadia Maps eller MapTiler, fra omtrent $20–30 i måneden). Adressen til kartbildene står bare ett sted: `TILE_URL` og `TILE_ATTRIBUTION` i `assets/js/mapkit.js`. Husk også å legge den nye adressen inn i `img-src` i sikkerhetsreglene i `server/app.js`.
- Nabolaget: OpenStreetMap-data hentet gjennom Overpass (`overpass-api.de`), og stedssøket i panelet gjennom Nominatim (`nominatim.openstreetmap.org`). Begge er gratis med rimelig bruk. Panelet bruker dem bare når megleren ber om det, og Nominatim høyst én gang i sekundet.
- Kartbiblioteket Leaflet 1.9.4 (BSD-lisens), hentet fra den offisielle utgaven

`assets/js/mapkit.js` har det som er felles for alle kartene: lasting av Leaflet og kartdataene, gatekartet med reserve til vårt eget grunnkart (med byer, landsbyer og bydeler når man zoomer inn) hvis gatekartet ikke kan hentes, og grupperingen av nåler.

## Søkeresultatene på kart

I søkeresultatene (`properties.html`) kan kunden velge «قائمة» eller «خريطة». På kartet vises resultatene som nåler med pris (gruppert når de ligger tett), og kortene under kartet viser bare boligene i kartutsnittet. Teksten under kartet sier hvor mange av resultatene som er i bildet. Kartet zoomer til resultatene når søket endres. Valget huskes i adressen (`&view=map`), så lenken kan deles.

Kartdataene er laget fra «syria-atlas»-pakken med `node tools/build-map-data.js /sti/til/syria-atlas/data`. Skriptet beholder bare arabiske navn og finner koordinater til stedene i `assets/js/locations.js`. Kjør det på nytt hvis du legger til nye steder i den listen.

## Starte med administrasjonspanelet

Krever Node.js 20 eller nyere.

```bash
cd real-estate
npm install
npm run create-admin   # lag første bruker (brukernavn + passord på minst 10 tegn)
npm start              # http://localhost:3000  og panelet på http://localhost:3000/admin/
```

Første gang serveren starter, kopieres innstillingene fra `assets/js/config.js` inn i `data/`. Nettstedet starter uten boliger og meglere. Legg dem inn i panelet. Etter det er det `data/` som gjelder, og alt endres i panelet.

`npm run create-admin` kan også brukes til å gi en eksisterende bruker nytt passord, hvis noen har glemt det.

## Hva panelet kan

- **Oversikt:** antall publiserte boliger, til salgs og til leie, utkast og nye henvendelser. Har også en sjekkliste over det som må gjøres før lansering (firmanavn, ekte telefonnummer, legge inn meglere og den første boligen).
- **Boliger:** søk og filtrer, endre status direkte i listen (publisert / utkast / solgt / utleid), merk som «fremhevet» (vises på forsiden), rediger, kopier og slett.
  - «خريطة» viser alle boligene på kart, med samme filtre. Fargene viser status: terrakotta og mørk grønn for publisert salg og leie, grå for utkast, mørk grå for solgt og utleid. Under kartet står boligene som ikke har fått plassering ennå, med lenke for å redigere dem. Oversikten minner også om publiserte boliger uten plassering.
- **Legg inn og rediger bolig:**
  - Alle feltene som vises på nettsiden: provins og by eller bydel, pris i lira, månedlig eller årlig leie, areal, rom, etasje, standard (الإكساء), retning, eierform (طابو أخضر o.l.), møblert, fasiliteter og megler.
  - Bilder lastes opp fra PC eller mobil og forminskes automatisk før opplasting. Det første bildet er hovedbildet, og rekkefølgen kan endres.
  - Plassering på kartet: klikk på gatekartet der boligen ligger, eller dra nålen. På mobil kan megleren trykke «استخدم موقعي الحالي» når hen står ved boligen.
    - **Søk:** feltet over kartet finner alle 7 636 byer, landsbyer og bydeler med en gang. Det siste valget, «ابحث عن … في OpenStreetMap», søker etter gater, bygninger og steder.
    - **Lim inn en lenke:** fra Google Maps, Apple Maps eller OpenStreetMap, eller koordinater (også med arabiske tall, og i grader/minutter/sekunder). Nålen settes rett på stedet. Korte lenker (maps.app.goo.gl) inneholder ikke koordinatene, og panelet forklarer hva man gjør da.
    - **Utfylling:** er provins og by eller bydel tomme, fylles de ut fra nålen. Ellers foreslår panelet den nærmeste med en knapp. Ligger nålen i en annen provins enn den som er valgt, kommer en advarsel med knapp for å rette det. Under kartet står nærmeste by, landsby eller bydel, for eksempel «قرب المزة».
    - **Nabolaget** hentes automatisk når nålen settes (se «Nabolaget» over).
  - «أظهر الموقع الدقيق للزوار»: når dette er på, ser besøkende nøyaktig nål. Ellers ser de en sirkel på omtrent en halv kilometer, og serveren sender bare et avrundet punkt. De nøyaktige koordinatene kommer aldri ut på nettsiden.
  - Plantegning (valgfritt): vises under knappen «المخطط» i annonsen.
  - Visningstider (valgfritt): opptil seks, med dato og fra–til, og en kort tekst. Tider som har passert, skjules automatisk på nettsiden.
  - For utleie: forskudd (antall måneder) og depositum (التأمين).
  - «القيد العقاري» (utskriften fra grunnboken, الطابو): eiendomsnummer, matrikkel- eller etasjenummer, eiendomsområde (المنطقة العقارية), juridisk type (النوع الشرعي, f.eks. ملك eller أميري), bruk (bolig, næring, landbruk), datoen utskriften ble tatt ut, og heftelser: pant (رهن), arrest (حجز), søksmål (دعوى), bruksrett (حق انتفاع) og servitutt (حق ارتفاق), med en kort merknad. Panelet viser om utskriften fortsatt gjelder (fem dager fra den ble tatt ut). Boliger med heftelser merkes med «على القيد إشارات» i listen. Eierens navn, eierform og eierandel skal ikke legges inn, og det finnes ingen felt for dem. Opplysningene er bare for panelet og sendes aldri til nettsiden. Kopierer man en bolig, følger bare område, juridisk type og bruk med.
  - En bolig kan ikke publiseres uten minst ett bilde.
  - Du blir advart hvis du prøver å forlate siden med endringer som ikke er lagret.
- **Henvendelser:** alle skjemaene på nettsiden lagres her: verdivurdering, visning, «selg boligen din» og kontakt. Du kan ringe eller åpne WhatsApp direkte, endre status (ny / under behandling / ferdig) og slette. Antall nye vises i menyen og oppdateres hvert minutt. Hver henvendelse viser også om e-postvarselet ble sendt.
- **Meglere:** legg til, endre og slett. Hver megler kan ha bilde, eget telefonnummer og WhatsApp. Ellers brukes firmaets nummer. Meglerens e-post vises ikke på nettsiden, men brukes til varsel om visninger.
- **Innstillinger:**
  - Firmanavn, slagord, telefon, WhatsApp, e-post, adresse, åpningstider, kontorer og sosiale medier.
  - E-postvarsel: hvem som skal få e-post ved nye henvendelser, og en knapp for å sende en test-e-post.
  - Om merknaden «eksempler» skal vises nederst på siden.
  - Priser og provisjon (se «Priser, provisjon og kostnadskalkulator»).
  - Brukere og bytte av passord.

## E-postvarsel ved nye henvendelser

Når noen sender et skjema på nettsiden, kan firmaet få en e-post på arabisk med navn, telefon, WhatsApp-lenke, alle feltene fra skjemaet og en knapp som åpner henvendelsen i panelet. Gjelder henvendelsen en bolig, står boligen med lenke i e-posten.

**1. Legg inn e-postserveren (SMTP) på serveren.** Kopier `.env.example` til `.env` og fyll inn SMTP-innstillingene fra e-postleverandøren eller webhotellet:

```
SITE_URL=https://www.ditt-domene.com
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=noreply@ditt-domene.com
SMTP_PASS=passordet
MAIL_FROM="Firmanavn <noreply@ditt-domene.com>"
```

Start serveren på nytt etterpå. Passordet ligger bare i `.env` på serveren. Det lagres ikke i datafilene, vises aldri i panelet og legges ikke i git. Bruker dere Gmail, må dere lage et «app-passord» (krever totrinnsbekreftelse). Det vanlige passordet fungerer ikke.

**2. Slå på varsel i panelet:** Innstillinger → «إشعارات البريد الإلكتروني».
- Skriv inn opptil 10 mottakeradresser, én per linje.
- Trykk «إرسال بريد تجريبي» for å sjekke at e-posten kommer fram.
- Lagre.
- Velg om visningsforespørsler også skal gå til megleren som har boligen. Megleren må da ha e-post registrert under Meglere.

E-posten sendes i bakgrunnen, så besøkende venter aldri på den. Hvis sendingen feiler, lagres henvendelsen likevel og merkes med en advarsel i panelet. Feilen skrives også i serverloggen. `SITE_URL` brukes til lenkene i e-posten. Uten den sendes e-posten uten lenker. Adressen hentes med vilje ikke fra forespørselen, slik at ingen kan lure inn falske lenker.

For testing uten e-postserver: sett `MAIL_LOG=1`, så skrives e-postene i terminalen i stedet.

## Sikkerhet

Koden er gjennomgått for sårbarheter (tilgangskontroll, innlogging, CSRF, XSS, filopplasting, e-post og hvilke data som vises offentlig). Ingen alvorlige funn. Tiltakene:

- **Innlogging:**
  - Passord lagres som scrypt-hash, aldri i klartekst.
  - Økten ligger i en httpOnly-cookie, og bare en hash av øktnøkkelen lagres på serveren. Cookien får `Secure` automatisk når siden går over https.
  - Etter 8 feilforsøk på samme brukernavn sperres det brukernavnet i 15 minutter, og etter 30 feilforsøk fra samme IP sperres IP-en. Én angriper kan derfor ikke stenge ute alle andre.
  - Byttes et passord med `npm run create-admin` mens serveren kjører, gjelder det nye passordet med en gang.
- **Panelet:**
  - Alle endringer krever en egen header (beskyttelse mot CSRF).
  - Svar fra panelet lagres ikke i mellomlager (`Cache-Control: no-store`).
  - Panelet og API-et er merket `noindex` for søkemotorer.
- **Sikkerhetshoder på alle sider:**
  - Content-Security-Policy: bare egne skript, ingen innramming, skrift bare fra Google Fonts.
  - `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` og `Cross-Origin-Opener-Policy`.
  - HSTS ved https.
  - Posisjonen til enheten (geolocation) er bare tillatt i panelet, der megleren kan plassere en bolig. På resten av nettsiden er den slått av.
  - Panelet kan i tillegg kontakte `nominatim.openstreetmap.org` (stedssøk) og `overpass-api.de` (nabolaget). Den offentlige nettsiden kan bare kontakte sin egen server.
- **Data:**
  - `data/` har rettighet 700 og filene 600, så bare brukeren som kjører serveren kan lese dem.
  - `data/`, `server/`, `.env` og `package.json` sendes aldri til nettleseren.
  - Det offentlige API-et viser ikke e-postadresser for varsler, meglernes e-post, henvendelser eller brukere.
- **Opplasting:**
  - Bare ekte JPG-, PNG- og WebP-bilder godtas (filtype og innhold sjekkes), og filnavnene er tilfeldige.
  - Bildene forminskes i nettleseren før opplasting, så GPS-posisjon og annen informasjon i bildefilen fjernes.
- **Skjemaene på nettsiden:** skjult felt mot spam og maks 10 henvendelser per time per IP. Alt som besøkende skriver, escapes i panelet og i e-postene. Under hvert skjema står det hva opplysningene brukes til.
- **Feilhåndtering:** en ødelagt informasjonskapsel gir ikke lenger serverfeil (500). Forespørselen behandles som om brukeren ikke er innlogget.
- **Pakker:** `npm audit` fant ingen kjente sårbarheter.

**Oppsett på egen server:** `DRIFT.md` viser steg for steg hvordan siden settes opp på en VPS med https, automatisk omstart og nattlig sikkerhetskopi. Ferdige filer ligger i `deploy/`.

**Sjekkliste for drift:**
1. Kjør siden over https (for eksempel Caddy eller nginx foran Node) og sett `TRUST_PROXY=1`. Uten den ser alle besøkende ut til å ha samme IP, og grensene for innlogging og skjemaer slår feil. Serveren skriver en advarsel i loggen hvis dette mangler.
2. Sett `SITE_URL` til den ekte adressen (brukes i e-poster, forhåndsvisning og områdekart).
3. Bruk lange, unike passord for administratorene, og slett brukere som ikke trenger tilgang.
4. Ta sikkerhetskopi hver natt med `npm run backup`, og send kopiene til et annet sted (se `DRIFT.md`).
5. Kjør `npm audit` og oppdater pakkene av og til.

## Deling og søkemotorer

- Når en bolig deles på WhatsApp, Facebook eller Telegram, vises en forhåndsvisning med bilde, tittel, pris og sted (Open Graph). Det krever at siden kjøres med serveren og at `SITE_URL` er satt.
- Firmanavnet settes inn i sidetitlene allerede på serveren.
- `robots.txt` stenger panelet og API-et for søkemotorer.
- `sitemap.xml` lister alle sider og publiserte boliger.
- Boligkortene bruker små bilder (640 px), som laster omtrent fire ganger raskere på trege nett. Bilder som lastes opp i panelet, får automatisk en liten versjon.
- Hver side får en `canonical`-adresse (når `SITE_URL` er satt), så søkemotorer ikke teller samme side to ganger.
- Boliglisten er to egne sider for søkemotorer: «للبيع» (`properties.html?deal=sale`) og «للإيجار» (`properties.html?deal=rent`), med hver sin tittel og beskrivelse. Det er de samme adressene som i `sitemap.xml`. Lister med filtre (for eksempel én provins) peker til en av dem.
- En bolig som ikke finnes eller ikke er publisert, gir statuskode 404. Siden forklarer det fortsatt for besøkende, men søkemotorer tar den ikke med.
- Skript og stilark får et versjonsnummer i adressen (`?v=…`) som endres ved hver omstart av serveren. Etter en oppdatering henter alle nettlesere de nye filene med en gang. Fordi adressen endres, kan nettleseren beholde filene i et år mellom oppdateringene. Bilder og andre filer uten versjon beholdes i én time.
- Plassen til toppmenyen holdes av før den vises, og de første boligbildene i resultatlisten lastes med en gang. Siden hopper derfor ikke mens den lastes.

## Miljøvariabler

| Variabel | Standard | Forklaring |
| --- | --- | --- |
| `PORT` | `3000` | Porten serveren lytter på |
| `HOST` | `0.0.0.0` | Adressen serveren lytter på. Sett `127.0.0.1` når Caddy eller nginx står foran |
| `DATA_DIR` | `./data` | Hvor dataene lagres |
| `UPLOADS_DIR` | `./uploads` | Hvor bildene lagres |
| `COOKIE_SECURE` | av | Sett til `1` når siden kjøres over https |
| `TRUST_PROXY` | av | Sett til `1` når serveren står bak en proxy |
| `SITE_URL` | – | Nettsidens adresse. Brukes i e-postvarslene, i forhåndsvisning ved deling og i `sitemap.xml` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | – | E-postserveren for varsler (se over) |
| `MAIL_LOG` | av | `1` skriver e-postene i terminalen i stedet for å sende dem |
| `BACKUP_DIR` | `./backups` | Hvor `npm run backup` legger sikkerhetskopiene |
| `BACKUP_KEEP` | `30` | Hvor mange sikkerhetskopier som beholdes |

Variablene kan settes i filen `real-estate/.env` (se `.env.example`).

## Uten server (GitHub Pages)

Nettsiden fungerer også som ren statisk side. Da vises boligene og meglerne fra `assets/js/listings.js` (tomme lister som standard), og skjemaene sendes via WhatsApp i stedet for å lagres. Panelet krever serveren, og forklarer det hvis det åpnes uten.

## Demo av panelet uten server

`node tools/build-preview.js /en/mappe` lager en statisk kopi av hele nettstedet med en demo av administrasjonspanelet (`admin/index.html`). Demoen:
- lar deg logge inn med et hvilket som helst brukernavn og passord
- svarer på alle kall fra panelet og skjemaene i nettleseren, med de samme valideringsreglene som serveren
- lagrer alt bare i nettleseren til den som prøver, og har en knapp for å tilbakestille

Boliger som legges inn i demoen, vises på demo-nettsiden, og visningsbestillinger fra nettsiden kommer inn under «الطلبات». Demoen på claude.ai kan ikke hente noe fra andre nettsteder. Der mangler derfor gatekartet, stedssøket i OpenStreetMap og nabolaget. Søk i egne steder, innliming av lenker og utfylling virker. Demoen er bare for å vise og teste, og skal aldri legges ut som den ekte nettsiden. Den ekte siden trenger serveren (`npm start`).

## Sikkerhetskopi

```bash
npm run backup                          # lag en kopi nå
npm run backup -- --list                # vis kopiene
npm run backup -- --check backups/<fil> # kontroller at en kopi er hel
```

En kopi er én `.tar.gz`-fil i `backups/` med mappene `data/` og `uploads/`:
- Innlogginger (`sessions.json`) tas ikke med, så etter en gjenoppretting må alle logge inn på nytt.
- Filen kan bare leses av brukeren som lager den.
- De 30 nyeste beholdes (`BACKUP_KEEP`), og eldre slettes automatisk.
- `--check` pakker ut kopien i en midlertidig mappe, leser alle filene og sier fra om bilder mangler.
- Kopiene inneholder kunders navn og telefonnumre, og hashene av administratorenes passord. Oppbevar dem like trygt som serveren.

Slik gjenoppretter du fra en kopi: se `DRIFT.md`, trinn 10.

## Tester

```bash
npm test
```

Testene sjekker blant annet:
- innlogging og at panelet er stengt for andre
- oppretting, publisering og sletting av bolig med bilde
- henvendelser fra nettsiden
- e-postvarsel: mottakere, at innhold fra besøkende escapes, feilhåndtering og at adressene ikke er offentlige
- at datafilene ikke kan lastes ned
- nabolaget: at bare gyldige steder i nærheten lagres, og at avstandene ikke avslører en skjult adresse
- «القيد العقاري»: at bare de kjente feltene lagres, og at de aldri vises på nettsiden
- priser og provisjon: at de kan endres i panelet, at ugyldige tall avvises, og at et tomt felt skjuler prisen
- bare lira: at en bolig aldri lagrer en valuta, at prisen vises i ل.س, og at priser lagret i dollar av en eldre versjon regnes om én gang
- prisindeksen: at den krever innlogging, at ugyldige registreringer avvises, at prisen lagres i lira uten kurs, og at ingenting er offentlig
- mellomlager: at skript og stilark med versjon beholdes i et år, og andre filer i én time
- søkemotorer: egen kanonisk adresse og tittel for salgs- og leielisten
- kontaktsiden: at «مكاتبنا» vises med en gang når det finnes kontorer
- at en ødelagt informasjonskapsel ikke gir serverfeil

## Bilder

Nettstedet har ingen eksempelboliger eller eksempelmeglere. Merknaden «أمثلة توضيحية» nederst på siden er av som standard, og kan slås på under Innstillinger.

Bildene på sidene er ekte boligbilder uten skilt, fra Unsplash, og kan brukes fritt etter Unsplash-lisensen. Lisensen krever ikke at fotografen nevnes på siden, så det står ingen tekst oppå bildene. Fotografene er nevnt her:

| Fil | Brukes i | Fotograf |
| --- | --- | --- |
| `site-living-room.jpg` | Hovedbildet på forsiden (lys stue), første bilde i lysbildeshowet | Clay Banks |
| `site-villa.jpg` | Verdivurdering på forsiden (villa med basseng) | Frames For Your Heart |
| `site-dining.jpg` | Andre bilde i lysbildeshowet på forsiden (spisestue) | Clay Banks |
| `site-kitchen.jpg` | «Lei ut»-feltet på leiesiden (kjøkken) | roam in color |
| `site-living-view.jpg` | «Selg»-feltet på salgssiden (stue med glassvegg) | Caroline Badran |

**Liv i bildene:**
- Hovedbildet på forsiden er et rolig lysbildeshow med fire bilder: stuen, spisestuen, stuen med glassvegg og kjøkkenet. Villabildet er ikke med, siden det står i verdivurderingen rett under. Bildet skiftes hvert 6,5. sekund med en myk overgang og en langsom zoom.
  - Den lille runde knappen i hjørnet setter showet på pause. Den kreves for tilgjengelighet når noe beveger seg av seg selv.
  - Showet står stille når bildet ikke er i synsfeltet eller fanen ikke vises, og de tre andre bildene lastes først etter at siden er lastet.
- Bilder og innhold lenger ned glir mykt inn når man ruller. Boligbildene og verdivurderingsbildet zoomer litt når musen står over dem.
- Har brukeren slått på «reduser bevegelse» i telefonen eller datamaskinen, står alt stille.
