# M3allem.ma

Book a home cleaner (ménage) near you — search, booking, chat, reviews.

We start with **one service: ménage**. Other trades (plombier, beauté…) come
only if the core is finished before the deadline.

## Run it

Run everything from the repo root — `docker-compose.yml` lives there, and
Compose reads `.env` from the directory you run it in.

```bash
cp .env.example .env      # then put real JWT secrets in it (see below)
docker compose up -d --build        # or: make / npm run up
```

Open https://localhost. The browser warns about the self-signed certificate
on first visit — that's expected, click through.

The stack is three containers:

| Service | What it does |
|---|---|
| `postgres` | The database. Data lives in the `db_data` volume. |
| `backend` | Applies pending migrations, then starts the API on port 3000. |
| `nginx` | Serves the built frontend, proxies `/api`, `/ws` and `/health` to the backend, redirects HTTP to HTTPS. |

The JWT secrets must be at least 32 bytes and not `change_me`, or login fails
with a 500. Generate them with:

```bash
openssl rand -hex 32
```

`docker compose down` stops it, `docker compose logs -f` follows the output.
`docker compose down -v` also wipes the database.

### Calling the API

| From | URL |
|---|---|
| Browser | `https://localhost/api/v1/...` |
| Postman / curl | `http://localhost:3000/api/v1/...` (or `https://localhost`, with SSL verification off) |
| psql / GUI client | `localhost:5432` |

Ports 3000 and 5432 are bound to `127.0.0.1` only — reachable from your
machine, not from the network.

Day to day you probably want:

```bash
npm run db                # postgres only
npm run dev               # backend + frontend natively, fast reload
```

Run the full stack with `npm run up` before every push — that's what gets
evaluated.

## Requirements

Docker, and **Node >= 22.6** — type stripping runs `.ts` directly with no build step.
Node 20 fails with `bad option: --experimental-strip-types`.

**Linux** — the engine only, no desktop application:

```bash
sudo apt install docker.io docker-compose-v2      # or the distribution equivalent
sudo usermod -aG docker $USER                     # then log out and back in
systemctl --user start docker                     # rootless, or: sudo systemctl start docker
```

**macOS** — Docker Desktop, because macOS cannot run containers natively:

```bash
brew install --cask docker
```

Open it once and let it finish starting.

## Stack

| Layer | Choice |
|---|---|
| Frontend | React · Vite · TypeScript |
| Styling | Tailwind CSS with design tokens |
| Backend | Fastify · TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |
| Real-time | @fastify/websocket |
| Validation | Zod |
| i18n | react-i18next — AR / FR / EN |
| Authentication | JWT · argon2 |
| Testing | Vitest |
| Infrastructure | Docker Compose · nginx · TLS |
| Email | Resend |

Every choice is recorded on the Stack page of the specification, with its owner
and the module it earns. Changing one is a team decision.

## Database

`backend/prisma/schema.prisma` is the source of truth. After changing it:

```bash
npm run migrate:dev -- --name what_changed   # creates and applies a migration
npm run prisma:generate                      # regenerates the typed client
npm run studio                               # browse the data
```

The backend applies pending migrations before it starts; a failure
stops it rather than leaving a half-migrated schema. Never edit a
migration that has already run — add a new one.

Prisma commands run from the repository root, where npm workspaces hoist the
client package.

## Backups

```bash
docker compose exec -T postgres pg_dump -U m3allem m3allem | gzip > backup.sql.gz
gunzip -c backup.sql.gz | docker compose exec -T postgres psql -U m3allem -d m3allem
```

## Layout

```
backend/
  prisma/                schema.prisma + migrations
  src/
    modules/<feature>/   one folder per feature
    lib/                 auth · ws · mail · http helpers
frontend/
  src/
    pages/               one file per route
    layouts/             page shells
    components/
      ui/                the design system
      provider/ booking/ chat/ admin/
    lib/
      api/               fetch helpers and the types the frontend uses
      ws/                socket client
      hooks/             shared behaviour
    i18n/locales/        fr · ar · en
    styles/              tokens and globals
infra/
  nginx/                 Dockerfile (builds the frontend) + nginx config
```

One folder per backend feature, so people rarely edit the same file. Frontend components are grouped by the domain
they serve, with `ui/` reserved for the design system.

## Scope

The core loop, in order:

1. Sign up / log in (customer or cleaner)
2. A cleaner fills in a profile: city, hourly rate, bio
3. A customer searches cleaners by city and books a date + number of hours
4. The cleaner accepts or declines — both sides see it live
5. Chat on the booking
6. After the job, the customer leaves a review

Anything else waits until this works end to end.

## Rules

1. `main` always runs. If you break it, fixing it comes before your feature.
2. Small branches, merged within a few days. One approval, CI green.
3. Enums (`BookingStatus`, `Role`…) come from the Prisma client — no separate copy to maintain.
4. Need a new table or field? Change `schema.prisma`, run `npm run migrate:dev`, say it in the PR.

See `CONTRIBUTING.md`.

## Who owns what

| Area | Owner | GitHub |
|---|---|---|
| Full frontend: design system, every screen, i18n, integration | Ilias | `@Ielmahi` |
| Database schema, auth, users, providers | Iman | `@iman-iqor` |
| Bookings, reviews, search, notifications | Oumaima | `@Ouuuumyy` |
| Chat, realtime | Boxee | `@ossamatouayri` |
| Docker, nginx, CI, demo | Chaka | `@ismailchaka1` |

Ownership is by convention: anyone can open a PR anywhere, the owner is just
the person to ask.
