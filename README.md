# M3allem.ma

Book a home cleaner (ménage) near you — search, booking, chat, reviews.

We start with **one service: ménage**. Other trades (plombier, beauté…) come
only if the core is finished before the deadline.

## Run it

Run everything from the repo root — `docker-compose.yml` lives there, and
Compose reads `.env` from the directory you run it in. Running it from a
subfolder loads nothing and starts a broken stack.

```bash
docker compose up -d --build
```

That's it, open https://localhost. No `.env`, certs or `npm install` needed:
compose has dev defaults (override any of them with a `.env`, see
`.env.example`), the `certs` service generates a self-signed TLS cert, and
dependencies install inside the images. The first build needs a network;
after that `docker compose up -d` works offline.

`docker compose down` stops it, `docker compose logs -f` follows the output.

The browser will warn about the self-signed certificate on first visit. Expected.

Day to day you probably want:

```bash
npm run db                # postgres + vault only
npm run dev               # backend + frontend natively, fast reload
```

**Both modes matter.** `npm run dev` is where you live. `npm run up` is what gets
evaluated — run it before every push, or you find out on demo day that the WAF
blocks WebSockets.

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

Open it once and let it finish starting. `npm run preflight` reports what is
missing on either platform.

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
| Security | ModSecurity WAF · Vault |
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

`npm run up` applies pending migrations before the backend starts; a failure
stops the stack rather than leaving a half-migrated schema. Never edit a
migration that has already run — add a new one.

Prisma commands run from the repository root, where npm workspaces hoist the
client package.

## WAF

ModSecurity + OWASP CRS run in front of everything, in **detection mode** —
every rule evaluates and logs, nothing is blocked. That is deliberate: CRS knows
nothing about this app, so enabling it blind would 403 real users.

```bash
sh infra/scripts/waf-report.sh          # what would have been blocked, last week
sh infra/scripts/waf-report.sh 24h      # or a shorter window
```

Read it weekly. Real attacks are fine — leave them. A false positive gets a
**scoped** exclusion in `infra/modsecurity/exclusions.conf`, justified by the
log line. Near the end, set `MODSEC_RULE_ENGINE=On` in the compose file and walk
the whole product.

`/ws` is exempt (rule 1000) — CRS blocks the WebSocket handshake by default, and
detection mode would not have warned you.

## Backups

```bash
sh infra/scripts/backup.sh                     # -> backups/m3allem-<stamp>.sql.gz
sh infra/scripts/restore.sh backups/<file>     # destructive, asks first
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
  nginx/ modsecurity/ scripts/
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
| Docker, nginx, WAF, Vault, CI, demo | Chaka | `@ismailchaka1` |

Ownership is by convention: anyone can open a PR anywhere, the owner is just
the person to ask.
