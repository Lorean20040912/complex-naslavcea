# Lansarea site-ului pe server

Site: **visit-naslavcea.md**. Rulează pe un server Hetzner, în Docker. Caddy pune automat certificatul HTTPS.

## Ce se cumpără

| Ce | Unde | Cost |
|---|---|---|
| Server CX23 (2 vCPU, 4 GB RAM, 40 GB), Ubuntu 24.04 | hetzner.com/cloud | ~4–5 €/lună |
| Backup automat Hetzner (opțional, +20%) | bifă la creare | ~1 €/lună |
| Domeniul | deja plătit la nic.md, până la 14.12.2027 | – |

Notificările pe Telegram și emailurile prin Resend (până la 3 000 pe lună) sunt gratuite.

**Contul Hetzner e pe firma dumneavoastră**, ca parte a mentenanței. Domeniul rămâne pe firma clientei.

## 1. Creați serverul (10 minute)

1. hetzner.com/cloud → New project „visit-naslavcea” → Add server.
2. Location: **Falkenstein** sau **Nuremberg** (cele mai aproape de Moldova). Image: **Ubuntu 24.04**. Type: cel mai mic plan „Shared vCPU, x86” (**CX23**, sau CX22 în ofertele mai vechi).
3. SSH key: adăugați cheia publică a calculatorului. Dacă nu aveți una, o creați în PowerShell cu `ssh-keygen -t ed25519`, apoi copiați conținutul `~/.ssh/id_ed25519.pub`.
4. Notați adresa IP a serverului (IPv4).

## 2. Pregătiți serverul (o singură dată)

De pe calculator, din folderul `E:\programare\site`:

```powershell
ssh root@IP "mkdir -p /opt/site"
scp -r deploy src public drizzle package.json package-lock.json next.config.ts tsconfig.json Dockerfile .dockerignore root@IP:/opt/site/
ssh root@IP "bash /opt/site/deploy/server-setup.sh"
```

Scriptul instalează Docker, firewall-ul (deschide doar 22, 80 și 443) și actualizările automate de securitate, oprește intrarea cu parolă prin SSH și programează backup-ul de noapte.

## 3. Setările secrete

```powershell
ssh root@IP
cp /opt/site/deploy/.env.example /opt/site/deploy/.env
nano /opt/site/deploy/.env
```

Completați cel puțin `ADMIN_PASSWORD` (parola de început a gazdei). Telegram și Resend le puteți adăuga și mai târziu.

## 4. Domeniul (în contul nic.md al clientei)

Atingeți **doar visit-naslavcea.md**. Celelalte domenii din cont nu se modifică.

Sunt două variante:
- **Simplă:** la visit-naslavcea.md → DNS / Zone, puneți înregistrările A `@` → IP și A `www` → IP.
- Dacă nic.md cere nameservere: folosiți DNS-ul gratuit de la Hetzner (Console → DNS → Add zone visit-naslavcea.md, cu aceleași două înregistrări A), apoi la nic.md puneți nameserverele `hydrogen.ns.hetzner.com`, `oxygen.ns.hetzner.com` și `helium.ns.hetzner.de`.

Schimbarea durează de la câteva minute la câteva ore. Verificați cu `nslookup visit-naslavcea.md`.

## 5. Porniți site-ul

```bash
cd /opt/site/deploy && docker compose up -d --build
docker compose logs -f app
```

La prima pornire se creează baza de date cu casele, prețurile și contul `gazda`. După ce domeniul arată spre server, Caddy ia singur certificatul HTTPS.

Verificați:
- https://visit-naslavcea.md
- https://visit-naslavcea.md/admin

## Actualizări ulterioare

Copiați din nou fișierele schimbate (pasul 2, fără setup), apoi:

```bash
cd /opt/site/deploy && docker compose up -d --build
```

Baza de date și pozele din `/opt/site/data` rămân neatinse.

## Backup

- În fiecare noapte la 03:30 se face o arhivă în `/opt/site/backups`, cu baza și pozele urcate. Se păstrează 30 de zile.
- Copia pe calculatorul dumneavoastră (rulați din când în când sau programat în Task Scheduler):
  ```powershell
  scp root@IP:/opt/site/backups/*.tar.gz E:\backup\visit-naslavcea\
  ```
- Restaurare: opriți (`docker compose stop app`), dezarhivați în `/opt/site/data`, apoi `chown -R 1000:1000 /opt/site/data` și `docker compose start app`.

## După lansare

- Rugați clienta să-și schimbe parola de la nic.md.
- Gazda își schimbă parola din panou, la „Date de plată și setări”.
- Când are contractul cu maib, adăugăm plata cu cardul (`MAIB_PROJECT_ID` și restul cheilor).
