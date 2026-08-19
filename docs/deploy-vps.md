# Deploy na VPS

Docelowy wariant MVP: GitHub jako zrodlo kodu, VPS uruchamia aplikacje przez Docker Compose.

## 1. Wymagania na VPS

- Docker i Docker Compose v2.
- Reverse proxy z HTTPS, np. Nginx albo Caddy.
- Dostep SSH do katalogu aplikacji.

## 2. Pierwsze wdrozenie

```bash
git clone <GITHUB_REPOSITORY_URL> on-the-court
cd on-the-court
cp .env.example .env
```

Ustaw produkcyjne wartosci w `.env`:

```env
POSTGRES_DB="on_the_court"
POSTGRES_USER="on_the_court"
POSTGRES_PASSWORD="TU_DAJ_DLUGIE_LOSOWE_HASLO"
SESSION_SECRET="TU_DAJ_DLUGI_LOSOWY_SECRET_MIN_32_ZNAKI"
SESSION_COOKIE_SECURE="true"
```

Start:

```bash
docker compose -f docker-compose.vps.yml up --build -d
```

Kontener aplikacji przy starcie wykonuje `prisma migrate deploy`, wiec migracje bazy sa aplikowane automatycznie.

## 3. Aktualizacja po pushu na GitHub

```bash
git pull
docker compose -f docker-compose.vps.yml up --build -d
docker compose -f docker-compose.vps.yml logs --tail=100 app
```

## 4. Reverse proxy

Aplikacja na VPS slucha lokalnie na `127.0.0.1:3000`. Reverse proxy powinno wystawiac ja po HTTPS.

Przyklad dla Nginx:

```nginx
server {
  server_name twoja-domena.pl;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    client_max_body_size 12M;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto https;
  }
}
```

## 5. Dane trwale

Compose tworzy dwa wolumeny:

- `postgres_data` - baza PostgreSQL.
- `avatar_uploads` - zdjecia profilowe.

Nie usuwaj tych wolumenow przy aktualizacji aplikacji.
