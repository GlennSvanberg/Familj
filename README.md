# Släkten Svanberg

Interaktiv släktforskningsapp för Glenn Svanbergs familj. Primär vy är en tidsförankrad, Neo4j-inspirerad graf från 1720-talet till 2020-talet.

**Publik domän:** [https://familj.glennsvanberg.se](https://familj.glennsvanberg.se)

## Stack

- TanStack Start, React, TypeScript, Tailwind CSS
- PostgreSQL + Drizzle ORM
- Docker / Coolify på egen VPS

## Lokal körning

```bash
cp .env.example .env.local
# sätt DATABASE_URL, t.ex.
# postgresql://svanberg:svanberg@127.0.0.1:5432/slakten_svanberg

pnpm install
pnpm db:generate   # endast om schemat ändrats
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Öppna [http://localhost:3000](http://localhost:3000). Hälsokontroll: [http://localhost:3000/api/health](http://localhost:3000/api/health).

`db:seed` är idempotent för personer och källor (upsert på slug) och skriver om seedade relationer, händelser och källkopplingar.

## Coolify / VPS

1. Skapa en PostgreSQL-tjänst i Coolify.
2. Skapa en applikation från detta repo med Dockerfile.
3. Sätt miljövariabler:
   - `DATABASE_URL` — intern Postgres-URL från Coolify
   - `HOST=0.0.0.0`
   - `PORT=3000`
   - `SEED_ON_START=true` vid första driftsättningen, därefter `false`
4. Koppla domänen `familj.glennsvanberg.se` till appen och aktivera HTTPS.
5. Health check: `GET /api/health` (kontrollerar Postgres).

Containern kör `db:migrate` vid start. Seed körs bara när `SEED_ON_START=true`.

## Vyer

- **Tidsgraf** (standard): tid på ena axeln, grenar i sidled, epoklinjer och Tidsspegel/år-slider
- **Fri graf**: klassisk kraftstyrd Neo4j-vy
- **Generationsvy** och **Personlista & källor**

Verifierade fakta och öppna spår hålls isär i både data och UI.
