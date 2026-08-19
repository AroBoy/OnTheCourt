# On The Court

Mobile-first PWA for organizing pickup basketball and future multi-sport groups.

## Current Phase

Phase 1 foundation:

- Next.js App Router with TypeScript.
- Tailwind CSS.
- Prisma and PostgreSQL.
- Email/password auth with hashed passwords.
- Secure HTTP-only session cookie.
- Organization, group, membership, sport, and player profile foundation.
- Docker Compose for app and database.
- PWA manifest and app icon placeholder.

## Local Setup

```bash
cp .env.example .env
npm install
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev
```

Open `http://localhost:3000`.

The Docker PostgreSQL container is exposed on host port `5433` to avoid conflicts with a local PostgreSQL running on `5432`.
For local Docker over plain HTTP, `SESSION_COOKIE_SECURE=false` is expected. Set it to `true` behind HTTPS in production.

Seed login:

```text
admin@example.com
Password123!
```

## Docker

```bash
cp .env.example .env
docker compose up --build
```

To seed local development data after the database is running:

```bash
npm run db:seed
```

## Useful Commands

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
npm run build
npm run test
```

## VPS Deployment

Production-oriented Docker Compose instructions are in [docs/deploy-vps.md](docs/deploy-vps.md).

## Next Implementation Phase

Next phase should harden production deployment, add tests around match rewards and voting awards, and continue UX work on game-day flows.
