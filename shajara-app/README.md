# شجرة العائلة – Shajara

En arabisk (høyre-til-venstre) slektstre-app for iPhone og Android, laget med Expo (React Native) og Supabase.

- Du lager en profil og en familie, og blir **eier** av treet.
- Slektninger blir med via en **invitasjonskode** og velger sitt eget kort i treet.
- **Medlemmer** foreslår nye personer og endringer. **Eier og administratorer** godtar eller avslår, med begrunnelse.
- Trykk på en person for å se **hennes eller hans eget tre**: besteforeldre, foreldre med onkler og tanter, søsken, ektefeller og barn. Stiplede kort legger til far, mor, ektefelle eller barn.
- Legg til slektninger fra personen selv: foreldre, ektefelle, sønn, datter, bror, søster, farbror, farsøster (عمة), morbror (خال) og moster (خالة). Når et ledd mangler, lager appen et «ukjent»-kort som kan fylles ut senere.
- Treet flyttes med én finger og zoomes med to.

## Innhold

| Mappe | Hva |
| --- | --- |
| `src/app/` | Skjermene (Expo Router): innlogging, oppstart, tre, slektninger, forslag, konto, person, skjema og medlemmer |
| `src/domain/` | Familielogikken uten UI: slektskapsord (عمي، خالتي، ابن عمي …), endringer, tre-oppsett, med tester |
| `src/data/store.tsx` | Tilstand og alle kall til Supabase, med sanntidsoppdatering |
| `src/ui/` | Farger, felles komponenter og tre-visningen med zoom |
| `supabase/migrations/` | Databasen: tabeller, tilgangsregler (RLS) og funksjoner |
| `supabase/tests/` | Tester av databasereglene mot en lokal Postgres |

All skriving til treet går gjennom databasefunksjoner som sjekker rollen. Et medlem kan bare sende forslag; bare eier og administratorer kan endre treet. Bildene ligger i en privat lagringsbøtte og vises med tidsbegrensede lenker.

## 1. Sett opp Supabase (gratis for å starte)

1. Lag et prosjekt på [supabase.com](https://supabase.com). Velg en region nær brukerne, f.eks. Frankfurt.
2. Åpne **SQL Editor** og kjør filene i `supabase/migrations/` én etter én, i navnerekkefølge:
   `20261219000000_init.sql`, deretter `20261219000100_storage.sql`.
   (Med Supabase CLI: `supabase link --project-ref <ref>` og `supabase db push`.)
3. **Authentication → Sign In / Providers**:
   - **Email**: slå på. Appen bruker en sekssifret kode, ikke lenke: under **Email Templates**, legg `{{ .Token }}` inn i malene «Magic link» og «Confirm signup».
   - **Phone**: slå på og koble til en SMS-leverandør (f.eks. Twilio). Under utvikling kan du legge inn testnumre med fast kode, f.eks. `4790000000=123456`. Da sendes ingen SMS.
   - **Apple**: slå på og legg appens bundle-ID (`com.shajara.familytree`, se under) i «Client IDs». Dette virker bare i en egen build, ikke i Expo Go.
4. Hent prosjektets URL og **publishable key** under **Project Settings → API Keys**.

## 2. Kjør appen på telefonen

```bash
cd shajara-app
npm install
cp .env.example .env      # fyll inn URL og publishable key
npx expo start
```

Skann QR-koden med **Expo Go** (App Store / Google Play). Logg inn med e-post eller et testnummer.
Hvis oppsettet første gang vises fra venstre mot høyre, lukk og åpne appen én gang. Appen slår på høyre-til-venstre ved oppstart.

## 3. Tester

```bash
npm test             # familielogikken (slektskap, endringer, tre-oppsett)
npm run typecheck    # TypeScript
npm run lint         # Expo lint
# Databasereglene, mot en lokal Postgres 15+ (oppretter og sletter en midlertidig database):
PGHOST=localhost PGPORT=5432 PGUSER=postgres npm run test:db
```

## 4. Mot App Store og Google Play

1. **Velg et endelig bundle-ID / package-navn** i `app.json` (`ios.bundleIdentifier`, `android.package`). Det kan ikke endres etter første publisering. `com.shajara.familytree` er bare en plassholder.
2. Lag ikon og oppstartsbilde (`assets/images/`). Nå ligger Expo-malens bilder der.
3. Bygg med EAS i skyen, uten Mac:
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest build:configure
   npx eas-cli@latest build --platform ios       # krever Apple Developer-konto (99 USD/år)
   npx eas-cli@latest build --platform android   # krever Google Play-konto (25 USD én gang)
   npx eas-cli@latest submit --platform ios
   ```
   Legg `EXPO_PUBLIC_SUPABASE_URL` og `EXPO_PUBLIC_SUPABASE_KEY` inn som miljøvariabler i EAS. `.env` sendes ikke med.
4. Butikkene krever en **personvernerklæring** (en nettside med lenke) og at kontoen kan slettes i appen. Det siste er på plass under «حسابي».

## Neste steg (ikke laget ennå)

- Påminnelser om bursdager og dødsdager (varsler), som i prototypen
- Innlogging med Google
- Plakatvisning og deling som bilde eller PDF
- Flere familier per konto (databasen støtter det; appen viser den første)
- Varsler til administrator når det kommer nye forslag
- Abonnement eller engangskjøp (App Store / Google Play)
