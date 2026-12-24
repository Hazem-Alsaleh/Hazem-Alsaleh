# Sette opp nettsiden på en egen server (VPS)

Denne oppskriften setter opp nettsiden på en vanlig virtuell server, med:
- https (gratis sertifikat som fornyes automatisk)
- automatisk start, også etter omstart av serveren
- sikkerhetskopi hver natt

Det tar omtrent en time første gang. Ferdige filer ligger i mappen `deploy/`.

**Dette trenger du:**
- **En VPS med Ubuntu 24.04 LTS.** 1–2 GB minne og minst 20 GB disk holder lenge. Velg et datasenter i Europa, for eksempel Tyskland eller Nederland. Det er nært nok Syria til at siden går raskt der.
- **Et domene** (for eksempel `firmanavn.com`) der du kan endre DNS.
- **Tilgang til koden på GitHub.** Er repoet privat, trengs en «deploy key» (se trinn 4).

Overalt under:
- Bytt `example.com` med domenet deres og `IP` med serverens IP-adresse.
- Kommandoene kjøres som `root` på serveren, med mindre noe annet står.

## 1. Pek domenet til serveren

Hos domeneleverandøren lager du to A-poster som peker til serverens IP-adresse: én for `example.com` og én for `www.example.com`. Har serveren en IPv6-adresse, lager du AAAA-poster på samme måte. Det kan ta litt tid før endringen virker.

## 2. Logg inn og sikre serveren

```bash
ssh root@IP
apt update && apt upgrade -y
apt install -y ufw unattended-upgrades git curl
ufw allow OpenSSH
ufw allow 80
ufw allow 443
ufw enable
dpkg-reconfigure -plow unattended-upgrades   # svar «Ja»: sikkerhetsoppdateringer installeres automatisk
```

Bruk SSH-nøkkel i stedet for passord når du logger inn. Virker innloggingen med nøkkel, kan du slå av innlogging med passord:
1. Åpne `/etc/ssh/sshd_config`.
2. Sett `PasswordAuthentication no`.
3. Kjør `systemctl restart ssh`.

## 3. Installer Node.js og Caddy

Nettsiden krever Node.js 20 eller nyere. Caddy står foran nettsiden og ordner https.

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs caddy
node -v     # skal vise v22.…
```

Finner ikke `apt` pakken `caddy`, installer Caddy etter oppskriften på caddyserver.com (*Install → Debian, Ubuntu*). Den gir også nyeste versjon.

## 4. Hent nettsiden

Nettsiden kjøres av en egen bruker uten innlogging, `nettside`, og ligger i `/srv/nettside/app`.

```bash
useradd --system --create-home --home-dir /srv/nettside --shell /usr/sbin/nologin nettside
sudo -u nettside git clone https://github.com/EIER/REPO.git /srv/nettside/app
cd /srv/nettside/app/real-estate
sudo -u nettside npm ci --omit=dev
sudo -u nettside mkdir -p data uploads backups
```

Er repoet privat, lag en «deploy key» slik:
1. Kjør `sudo -u nettside ssh-keygen -t ed25519`.
2. Legg innholdet i `/srv/nettside/.ssh/id_ed25519.pub` inn under repoet på GitHub: *Settings → Deploy keys* (bare lesetilgang).
3. Klon med `git@github.com:EIER/REPO.git` i stedet for adressen med https.

Skal en annen gren enn hovedgrenen kjøres, legg til `--branch GRENNAVN` i `git clone`.

## 5. Innstillinger (`.env`)

```bash
cd /srv/nettside/app/real-estate
sudo -u nettside cp .env.example .env
sudo -u nettside nano .env
chmod 600 .env
```

Fyll inn minst dette:

```
SITE_URL=https://example.com
HOST=127.0.0.1
PORT=3000
TRUST_PROXY=1
COOKIE_SECURE=1
```

E-postvarsel (`SMTP_…`) fyller du inn som forklart i filen. `.env` inneholder passord. Den skal aldri legges i git eller deles.

## 6. Opprett den første administratoren

```bash
cd /srv/nettside/app/real-estate
sudo -u nettside npm run create-admin
```

## 7. Start nettsiden som tjeneste

```bash
cp /srv/nettside/app/real-estate/deploy/nettside.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now nettside
systemctl status nettside        # skal vise «active (running)»
```

Loggen ser du med `journalctl -u nettside -f` (avslutt med Ctrl+C). Tjenesten starter av seg selv etter omstart av serveren, og på nytt hvis den skulle stoppe.

## 8. Https med Caddy

```bash
cp /srv/nettside/app/real-estate/deploy/Caddyfile /etc/caddy/Caddyfile
nano /etc/caddy/Caddyfile        # bytt example.com med domenet deres (to steder)
systemctl reload caddy
```

Caddy henter sertifikatet selv når domenet peker til serveren. Åpne `https://example.com` og `https://example.com/admin/`, og logg inn.

## 9. Sikkerhetskopi hver natt

```bash
cp /srv/nettside/app/real-estate/deploy/nettside-backup.service /srv/nettside/app/real-estate/deploy/nettside-backup.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now nettside-backup.timer
systemctl start nettside-backup  # første kopi med en gang
journalctl -u nettside-backup -n 20
```

Hver natt kl. 03:30 lages en kopi av `data/` og `uploads/` i `backups/`. De 30 nyeste beholdes, og antallet endres med `BACKUP_KEEP` i `.env`.

### Kopi til et annet sted (viktig)

En kopi på samme server hjelper ikke hvis serveren forsvinner. Velg én av disse to måtene:

**A. Automatisk til skylagring med rclone.** rclone virker med de fleste skylagringer, for eksempel S3-kompatibel lagring, Google Drive og Dropbox.
1. Installer rclone: `apt install -y rclone`
2. Sett opp lagringsstedet: `sudo -u nettside rclone config`
   - Gi lagringsstedet navnet `kopi`.
   - Velg gjerne i tillegg en «crypt»-lagring oppå, så kopiene er kryptert hos leverandøren.
3. Åpne `/etc/systemd/system/nettside-backup.service` og fjern `#` foran linjen `ExecStartPost=…rclone…`.
4. Kjør `systemctl daemon-reload` og `systemctl start nettside-backup`.
5. Sjekk at kopien kom fram hos lagringsstedet.

**B. Hent kopiene til din egen PC jevnlig.** Kjør dette fra PC-en:

```bash
scp root@IP:/srv/nettside/app/real-estate/backups/*.tar.gz .
```

Kopiene inneholder kunders navn og telefonnumre, og hashene av administratorenes passord. Oppbevar dem trygt.

### Kontroller kopiene én gang i måneden

```bash
cd /srv/nettside/app/real-estate
sudo -u nettside npm run backup -- --list
sudo -u nettside npm run backup -- --check backups/<nyeste fil>.tar.gz
```

`--check` pakker ut kopien i en midlertidig mappe, leser alle filene og forteller hvor mange boliger, henvendelser og bilder den inneholder.

## 10. Gjenopprette fra en kopi

```bash
systemctl stop nettside
cd /srv/nettside/app/real-estate
sudo -u nettside npm run backup -- --check backups/<fil>.tar.gz
mv data data.gammel-$(date +%F)
mv uploads uploads.gammel-$(date +%F)
sudo -u nettside tar -xzf backups/<fil>.tar.gz
systemctl start nettside
```

Kommer kopien fra et annet sted, legger du den først i `backups/`. Innlogginger er ikke med i kopien, så alle må logge inn på nytt. De gamle mappene (`data.gammel-…`, `uploads.gammel-…`) kan du slette selv når alt ser riktig ut.

## 11. Oppdatere nettsiden

```bash
cd /srv/nettside/app/real-estate
sudo -u nettside npm run backup      # kopi før oppdateringen
sudo -u nettside git pull
sudo -u nettside npm ci --omit=dev
systemctl restart nettside
```

Etter omstarten henter nettleserne de nye skriptene og stilarkene med en gang. Du trenger ikke be noen tømme mellomlageret.

## Sjekkliste før nettsiden åpnes for alle

Gå gjennom dette i panelet (الإعدادات) og på siden før du deler adressen:

1. **Firmanavn og slagord.** Nye installasjoner starter med «سوريا للعقارات» og «SRE · Syria Real Estate». En server som allerede har lagrede innstillinger beholder det gamle navnet til du endrer det i panelet.
2. **Telefon, WhatsApp, e-post, adresse og åpningstider.** Panelets forside viser en liste over det som fortsatt mangler.
3. **Kontorer («مكاتبنا»).** Delen vises på kontaktsiden bare når minst ett kontor er lagt inn.
4. **Priser og provisjon.** Kontroller at nivåene er lovlige og riktige før de vises.
5. **Priser i lira.** Alt er i syriske lira. Hadde serveren priser i dollar fra før, er de regnet om ved oppstart (se serverloggen). Kontroller boligprisene og gebyrene i panelet.
6. **E-postvarsel (SMTP)** i `.env`, og send en prøve fra panelet.
7. **`SITE_URL`** i `.env`, med https. Det trengs for forhåndsvisning ved deling, `sitemap.xml` og `canonical`.
8. **Sikkerhetskopi.** Kjør `npm run backup`, kontroller den nye filen med `npm run backup -- --check backups/<fil>.tar.gz`, og sjekk at kopien også havner et annet sted (avsnitt 9).
9. **Prøv selv på mobilen:** send et skjema, åpne en bolig, del en lenke på WhatsApp og logg inn i panelet.

## Feilsøking

- **Siden svarer ikke:**
  - Sjekk `systemctl status nettside` og `journalctl -u nettside -n 100`.
  - Sjekk at domenet peker riktig: `dig +short example.com` skal vise serverens IP.
- **Feilkode 502 fra Caddy:** nettsiden kjører ikke. Se loggen over.
- **Ikke https:** se `journalctl -u caddy -n 100`. Domenet må peke til serveren, og port 80 og 443 må være åpne (`ufw status`).
- **Disken fylles:** bildene og sikkerhetskopiene tar mest plass. Sjekk med `df -h` og `du -sh uploads backups`, og senk eventuelt `BACKUP_KEEP`.
