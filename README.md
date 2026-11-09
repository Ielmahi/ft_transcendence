*This project has been created as part of the 42 curriculum by ilelmahi, imiqor, oukadir, ostouayr, ichakank.*


# M3allem.ma

Book a trusted home cleaner (ménage) in Morocco: search, booking, chat, reviews.

## Description

**M3allem.ma** connects people who need their home cleaned with independent
cleaners in their city. "M3allem" is the Moroccan word for a skilled
professional you trust.

The platform offers **one service: ménage** (regular or deep cleaning).

The core loop:

1. Sign up / log in as a customer or as a cleaner
2. A cleaner fills in a profile: city, hourly rate, bio, availability
3. A customer searches cleaners by city, price and rating, then books a date
   and a number of hours
4. The cleaner accepts or declines; both sides see it live
5. Customer and cleaner chat on the booking, without sharing phone numbers
6. After the job, the customer leaves a review

### Key features

- Search with filters (city, max hourly rate, minimum rating, available now),
  sorting and pagination
- Booking flow with live status updates (requested → accepted → completed)
- Real-time chat per booking, with unread counts and a conversation list in
  the header
- Real-time notifications (bell) for bookings, reviews and friends
- Friends, public profiles and online status
- Accounts with avatar upload, profile editing and Google sign-in
- Three languages (French, Arabic, English) with full right-to-left layout
  in Arabic
- A custom design system, responsive from phone to desktop

## Instructions

### Prerequisites

| Tool | Version | Why |
|---|---|---|
| Docker + Docker Compose v2 | recent | runs the whole stack |
| Node.js | **>= 22.6** | only for local development (type stripping runs `.ts` directly; Node 20 fails with `bad option: --experimental-strip-types`) |
| make | any | optional shortcuts |

**Linux**: the engine only, no desktop application:

```bash
sudo apt install docker.io docker-compose-v2      # or the distribution equivalent
sudo usermod -aG docker $USER                     # then log out and back in
systemctl --user start docker                     # rootless, or: sudo systemctl start docker
```

**macOS**: Docker Desktop, because macOS cannot run containers natively:

```bash
brew install --cask docker
```

Open it once and let it finish starting.

### Configuration (.env)

Run everything from the repo root: `docker-compose.yml` lives there, and
Compose reads `.env` from the directory you run it in.

```bash
cp .env.example .env
```

Then fill in `.env`:

| Variable | What to put |
|---|---|
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | two different random values, at least 32 bytes: `openssl rand -hex 32`. Left at `change_me`, login fails with a 500. |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | database credentials |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Google OAuth app (optional: only for "Sign in with Google"). `GOOGLE_REDIRECT_URI` must be `https://localhost/api/v1/auth/google/callback`, and the same URI must be listed in the Google Cloud console. |

On first boot these secrets are copied into Vault, and the backend reads them from there at start-up. After that, change them in Vault: editing `.env` has no effect on them.

### Run

```bash
make            # or: docker compose up -d --build
```

Open **https://localhost**. The browser warns about the self-signed
certificate on first visit: that's expected, click through.

Tested on Chrome 155, Firefox (latest, October 2026) and Safari 27 (macOS).

On the first start, load the cities and the demo cleaners (without it the
city list is empty):

```bash
make seed
```

| Command | What it does |
|---|---|
| `make seed` | loads the cities and the demo cleaners |
| `make down` / `docker compose down` | stops the stack |
| `make logs` / `docker compose logs -f` | follows the output |
| `docker compose down -v` | also wipes the database |
| `make studio` | opens Prisma Studio on the running database |
| `make psql` | lists the tables, then opens `psql` |
| `make backup` / `make backups` | takes a backup now / lists the backups |
| `make restore FILE=latest` | restores the database from a backup (disaster recovery) |

The stack:

| Service | What it does |
|---|---|
| `postgres` | The database. Data lives in the `db_data` volume. |
| `backend` | Applies pending migrations, then starts the API on port 3000, reachable only inside the Docker network (through nginx). |
| `nginx` | Serves the built frontend, proxies `/api`, `/ws` and `/health` to the backend, redirects HTTP to HTTPS. |

`nginx` also runs the ModSecurity WAF with the OWASP Core Rule Set. `vault` holds the backend's secrets. `backup` writes daily database, Vault and uploads backups to `./backups`.

### Local development

```bash
npm install
make                                # the full stack must be running
npm run dev --workspace=frontend    # frontend natively, fast reload
```

The frontend dev server runs on http://localhost:5173 and proxies `/api`,
`/ws` and `/uploads` to `https://localhost` (nginx).

Run the full stack with `npm run up` before every push: that's what gets
evaluated.

### Calling the API

| From | URL |
|---|---|
| Browser | `https://localhost/api/v1/...` |
| Postman / curl | `https://localhost/api/v1/...` (SSL verification off, or `curl -k`) |
| psql / GUI client | `localhost:5432` |

Port 5432 is bound to `127.0.0.1` only: reachable from your machine, not
from the network.

## Team Information

| Member | GitHub | Role(s) | Responsibilities |
|---|---|---|---|
| Ilias (ilelmahi) | `@Ielmahi` | Product Owner, Frontend lead, Developer | Product vision and feature priorities, validates finished features; the whole frontend: design system, every screen, i18n and RTL, wiring the frontend to the API and WebSockets |
| Iman (imiqor) | `@iman-iqor` | Technical Lead, Backend developer | Architecture and technical decisions, reviews critical changes; database schema, authentication (JWT, Google OAuth), users, cleaner profiles, friends |
| Oumaima (oukadir) | `@Ouuuumyy` | Backend developer | Bookings, reviews, search and cities |
| Boxee (ostouayr) | `@ossamatouayri` | Backend developer | Chat, WebSockets, presence, notifications |
| Chaka (ichakank) | `@ismailchaka1` | Project Manager, DevOps & security, Developer | Organizes the weekly meetings, tracks progress and deadlines, removes blockers; Docker, nginx, CI, WAF, Vault, health checks and backups |

## Project Management

- **Work split**: by feature. Each person owns one area (table above) and the
  backend has one folder per feature, so people rarely edit the same file.
  Ownership is by convention: anyone can open a PR anywhere; the owner is the
  person to ask.
- **Contracts first**: before a feature is built, its API contract (paths,
  fields, error codes) is agreed and written in our shared M3allem.ma
  Blueprint document (and, for chat and notifications, in the module's
  README), so the frontend and the backend can be built in parallel.
- **Git workflow**: small branches merged within a few days through pull
  requests on GitHub, one approval, CI green. `main` always runs. See
  `CONTRIBUTING.md`.
- **Tools**: GitHub (repository, pull requests, code review, Actions CI),
  Discord, and the shared M3allem.ma Blueprint document for the API
  contracts.
- **Communication**: Discord for daily messages, and a meeting once a week
  in person at school.

## Technical Stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 19 · Vite 6 · TypeScript (strict) | The most widely used component library, with a large ecosystem; Vite gives instant reloads; strict TypeScript catches contract mismatches with the API at compile time |
| Routing | React Router | Lazy-loaded routes: each page is downloaded only when visited |
| Styling | Tailwind CSS v4 with `@theme` design tokens | One place for colors, radii and fonts; logical properties (`ms-`, `me-`, `start-`, `end-`) make the RTL layout mirror itself |
| Animation | Motion | Small entrance animations; respects "reduce motion" |
| i18n | i18next · react-i18next | Plurals for French, English and Arabic (6 forms), interpolation, language detection |
| Backend | Fastify · TypeScript | Fast and light, with a plugin system that gives each feature its own module and route prefix; the same language as the frontend, so the whole team reads one codebase |
| Validation | Zod | One schema validates a request body and gives its TypeScript type, so invalid input is rejected with a clear field-by-field error before it reaches the database |
| Database | PostgreSQL | Relational data (users, cleaners, bookings, reviews) with real foreign keys and constraints, transactions with row locks for the booking state machine, `citext` for case-insensitive emails and `jsonb` for notification payloads |
| ORM | Prisma | One schema file is the source of truth: it generates typed queries and the migrations, so a renamed field breaks the build instead of production |
| Real-time | @fastify/websocket | Live chat and notification delivery integrated with Fastify's authentication hooks and access checks |
| Authentication | JWT (short access token + refresh token) · argon2 · Google OAuth 2.0 | A 15-minute access token kept in memory limits the damage if one leaks; the 30-day refresh token lives in an HttpOnly cookie and is stored hashed in the database, so it can be revoked at logout; argon2id is the recommended password hash; Google sign-in saves users a new password |
| Infrastructure | Docker Compose · nginx · TLS · ModSecurity WAF · Vault | Chaka |

## Database Schema

`backend/prisma/schema.prisma` is the source of truth. PostgreSQL, every id is
a UUID, every date a `timestamptz`.

```
users ─┬─< refresh_tokens
       ├─< friendships (requester_id, addressee_id) >─ users
       ├── provider_profiles >── cities
       ├─< bookings (customer_id) >── provider_profiles, cities
       │      ├─< messages (booking_id, sender_id → users)
       │      └── reviews (one per booking) >── provider_profiles
       └─< notifications
```

| Table | Key fields | Relations |
|---|---|---|
| `users` | `email` (citext, unique), `password_hash` (null for Google-only accounts), `google_sub`, `full_name`, `phone`, `avatar_path`, `role` (customer · provider), `locale` (fr · ar · en), `status` (active · banned) | has one `provider_profiles` row when the user is a cleaner |
| `refresh_tokens` | `token_hash` (unique), `expires_at`, `revoked_at` | belongs to a user |
| `friendships` | `requester_id`, `addressee_id`, `status` (pending · accepted), `accepted_at` | two users; unique per pair |
| `cities` | `slug`, `name_fr`, `name_ar`, `name_en` | cleaners and bookings |
| `provider_profiles` | `hourly_rate` (decimal), `bio`, `is_available`, `rating_avg`, `review_count` | one user, one city |
| `bookings` | `address`, `scheduled_at`, `hours`, `price` (decimal), `notes`, `status` (requested · accepted · declined · completed · cancelled) | a customer, a cleaner, a city |
| `messages` | `body`, `read_at` | a booking and its sender |
| `reviews` | `rating` (1–5), `comment` | one per booking; the customer and the cleaner |
| `notifications` | `type`, `payload` (jsonb), `read_at` | belongs to a user |

After changing the schema:

```bash
npm run migrate:dev -- --name what_changed   # creates and applies a migration
npm run prisma:generate                      # regenerates the typed client
```

The backend applies pending migrations before it starts; a failure stops it
rather than leaving a half-migrated schema. Never edit a migration that has
already run: add a new one.

## Features List

| Feature | What it does | Who |
|---|---|---|
| Landing page | Hero with city search, services (regular / deep cleaning), how it works, why M3allem, become a cleaner, FAQ | Ilias |
| Sign up / log in | Customer or cleaner accounts, field-by-field errors translated from the API's error codes, session kept with a refresh token | Ilias (UI), Iman (API) |
| Google sign-in | "Continue with Google" on login and on sign-up (client or cleaner); returns to the page the user was heading to; Google errors shown translated | Ilias (UI), Iman (API) |
| Settings | Edit name, phone (Moroccan format), language; upload an avatar (JPG/PNG/WebP, 5 MB) with a default avatar made of initials | Ilias (UI), Iman (API) |
| Cleaner onboarding | A cleaner sets city, hourly rate, bio and availability | Ilias (UI), Iman (API) |
| Search | Filter by city, max hourly rate, minimum rating, available now; sort; paginate; filters kept in the URL | Ilias (UI), Oumaima (API) |
| Cleaner profile | Public page with rating, reviews (paginated) and a booking panel | Ilias (UI), Oumaima (API) |
| Booking | Pick a day, start time and number of hours, see the price, send the request; the cleaner accepts or declines; either side cancels; the cleaner marks it done | Ilias (UI), Oumaima (API) |
| Dashboard | A customer's or cleaner's bookings, by status, with stats | Ilias (UI), Oumaima (API) |
| Reviews | After a completed job, the customer rates 1–5 stars with a comment | Ilias (UI), Oumaima (API) |
| Chat | Per-booking chat, live, with history, unread counts and reconnection | Ilias (UI), Boxee (API + WebSocket) |
| Conversations menu | 💬 in the header: every booking chat with its last message and unread count, live | Ilias (UI), Boxee (API) |
| Notifications | 🔔 in the header and a full page: live, unread count, mark one / all as read | Ilias (UI), Boxee (API + WebSocket) |
| Friends | Send, accept, decline, cancel requests; remove a friend; online status | Ilias (UI), Iman (API), Boxee (presence) |
| Public profiles | Any user's page: name, avatar, member since, online status, friend button | Ilias (UI), Iman (API) |
| Languages | French, Arabic, English, switchable anywhere; Arabic mirrors the whole layout | Ilias |
| Legal pages | Privacy policy and terms of service, in the three languages | Ilias |
| Design system | 20 reusable components, colors, type and icons; living showcase at `/ui` | Ilias |
| Status page | `/status`: live state of the API, database, Vault and last backup | Ilias (UI), Chaka (health check) |
| Security | HTTPS everywhere, WAF with the OWASP Core Rule Set, rate-limited login, secrets in Vault | Chaka |
| Backups and recovery | Daily backups of the database, Vault and uploads, kept 7 days; one-command restore | Chaka |

## Modules

| Module | Type | Points | Who |
|---|---|---|---|
| Use a frontend framework (React) | Minor | 1 | Ilias |
| Use a backend framework (Fastify) | Minor | 1 | Iman, Oumaima, Boxee |
| Use an ORM for the database (Prisma) | Minor | 1 | Iman |
| Custom-made design system | Minor | 1 | Ilias |
| Support for multiple languages | Minor | 1 | Ilias |
| Right-to-left (RTL) language support | Minor | 1 | Ilias |
| Real-time features using WebSockets | Major | 2 | Boxee, Ilias |
| Standard user management and authentication | Major | 2 | Iman, Ilias |
| Advanced search (filters, sorting, pagination) | Minor | 1 | Oumaima, Ilias |
| Complete notification system | Minor | 1 | Boxee, Ilias |
| Health check, status page, automated backups and disaster recovery | Minor | 1 | Chaka |
| WAF/ModSecurity + HashiCorp Vault | Major | 2 | Chaka |
| **Total** | | **15** | |

**Bonus modules** (counted only on top of a complete mandatory part):

| Module | Type | Points | Who |
|---|---|---|---|
| Remote authentication with OAuth 2.0 (Google) | Minor | 1 | Iman, Ilias |
| Support for additional browsers (Firefox, Safari) | Minor | 1 | Ilias |
| Allow users to interact with other users (chat, public profiles, friends) | Major | 2 | Boxee, Iman, Ilias |

Mandatory modules: 15 points (14 required + 1 extra). With the bonus modules
(4 points), the total is 19: 14 + 5 bonus (the maximum).

### How the frontend modules were implemented

**Frontend framework (React).** React 19 + Vite + strict TypeScript. One file
per route in `pages/`, lazy-loaded (`router.tsx`) so the first page loads only
what it needs; libraries are split into cached chunks (React, router, i18n,
animation). Every API call goes through one client (`lib/api/client.ts`) that
adds the access token, renews it once when it expires (a single shared refresh,
even if ten requests fail at the same time), replays the request, and turns
every error into an `ApiError` with a code the screens translate.

**Custom-made design system.** Tokens on `:root` through Tailwind's `@theme`
(`styles/`): a green brand palette, ink / muted / line neutrals, status colors,
radii and fonts. 20 reusable components in `components/ui/` (Button, Input,
PasswordInput, Textarea, Select, Modal, Tabs, Toast, Avatar, Rating,
StarPicker, StatusPill, Pagination, Skeleton, EmptyState, Icon, Logo,
Container, Reveal, RotatingWord) and an icon set drawn as SVG paths. All of
them are shown at **`/ui`**.

**Multiple languages.** i18next with one file per language
(`i18n/locales/{fr,ar,en}`); no text is written in the components. Plurals use
each language's rules (Arabic has six forms). The language switcher is in the
header; the choice is saved to the account, so it follows the user to another
device. Dates, prices and relative times are formatted with `Intl` for the
current language. Errors come from the API as codes and are translated on
screen.

**Right-to-left.** Switching to Arabic sets `dir="rtl"` on `<html>` and the
whole layout mirrors: the components use logical CSS (`ms-`, `pe-`, `start-`,
`end-`) instead of left/right, so nothing is written twice. Icons that point
somewhere (arrows) are flipped; numbers and phone numbers stay left-to-right.
Arabic uses its own font.

**Real-time (frontend side).** One WebSocket helper (`lib/ws/socket.ts`) used
by the chat and the notifications: the token travels in the WebSocket
protocol list, never in the URL (URLs end up in logs); when the server closes
for an expired token (code 1008) the client renews it and reconnects; other
drops reconnect with a growing wait (1 s, 2 s, 4 s… up to 30 s); after a
reconnection the screen reloads what it may have missed.

**User management (frontend side).** Sign-up and login forms, protected
routes, settings with avatar upload, public profiles, friends page with
online status.

**OAuth 2.0 with Google (frontend side).** "Continue with Google" is a plain
link to `/api/v1/auth/google`, not a fetch: the browser goes to the server,
then to Google, then back to the server, which sets the refresh cookie and
redirects to `/login`. The app then finds the session as after any reload, so
no token ever travels in a URL. The page the user was heading to waits in
`sessionStorage` during the trip. Errors come back as `/login?error=CODE`; only
known codes are shown (translated), so a crafted link cannot put text on the
page. Shown on login and on sign-up: the account type picked on the sign-up
page (client or cleaner) is sent with the link, so a new Google account gets
that role.

**Advanced search (frontend side).** Filters, sort and page live in the URL,
so a search can be shared and the back button works.

**Additional browsers.** Every feature was tested on Firefox (latest, October 2026) and
Safari 27 as well as Chrome 155, on desktop and in each browser's responsive
mode: sign-up, login (Google included), search, profiles, booking, settings
and avatar upload, Arabic RTL, live chat and notifications. Nothing in the
code is browser-specific: only standard web features, built by Vite for
current browsers. The day and time pickers are our own components, not the
browser's, so they look the same everywhere. Known difference: scrollbars
keep each browser's native look.

**Notification system (frontend side).** One provider shares the unread count
between the bell and the notifications page, so reading one updates the other.
The count always comes from the server, never from adding up what one tab saw.

### How the real-time backend modules were implemented

**Chat and WebSockets (Boxee).** Each chat belongs to a booking. Only its
customer and cleaner can read history or join the booking's WebSocket room.
Sending uses an authenticated HTTP endpoint with Zod validation and requires
an accepted booking. A transaction locks the booking row with `FOR UPDATE`
while checking its status and saving the message. After commit, the saved
message is broadcast to the room's eligible connections, including the
sender's tabs. Cursor pagination, conversation previews, incoming unread
counts and explicit read operations complete the chat API. See the
[chat API contract](backend/src/modules/chat/README.md).

**Notifications (Boxee).** Authenticated endpoints list the current user's
notifications, return the total unread count, and mark one or all as read.
Booking, review and friendship actions save notifications in the same
transaction as the action, then publish them after commit. Personal
connections are grouped by user ID to support multiple tabs. Offline users
can fetch saved records later. The notification socket also sends
`chat.updated` hints to refresh conversation lists without creating new
notification rows. See the
[notification API contract](backend/src/modules/notifications/README.md).

**Connection security and presence (Boxee).** Socket authentication reuses
the existing JWT verification helpers. Browser connections provide the
access token through the WebSocket protocol list; the server selects only
the public protocol name. Connections close at token expiry, and delivery
rechecks expiry and recipient account status. A user is online while at
least one authenticated, unexpired chat or notification connection remains
open. Ping/pong heartbeats run every 30 seconds to clean up lost connections.
Rooms and presence are stored in memory on one backend instance. See the
[presence documentation](backend/src/lib/ws/README.md).

**Bookings, Reviews, Search and Cities (Oumaima).**
The core booking flow enforces an explicit finite state machine (`requested` -> `accepted` -> `completed`, alongside `declined` or `cancelled`). Status transitions are strictly guarded by actor roles (customer vs. cleaner) and validated via Zod schemas. Concurrency-safe status updates use PostgreSQL row-level locks (`SELECT ... FOR UPDATE`) within Prisma interactive transactions to eliminate race conditions between simultaneous customer cancellations and provider acceptances. Price calculations are fixed at booking creation using high-precision `Decimal` types to ensure historical immutability regardless of future provider rate adjustments.

The review engine guarantees a strict 1-to-1 relationship per booking via a unique database constraint on `booking_id`. Upon review creation, write-time aggregations (`tx.review.aggregate`) compute the provider's updated `rating_avg` and `review_count` atomically within the insertion transaction. This controlled denormalization ensures high-throughput search queries and profile page visits read rating aggregates instantly without running expensive runtime `AVG()` and `COUNT()` scans across the reviews table.

The search engine features multi-criteria filtering (by localized city slug, maximum hourly rate, minimum average rating, and real-time availability toggle), dynamic sorting (rating, price ascending/descending), and pagination. Localized city entities are seeded with multi-language name fields (`name_fr`, `name_ar`, `name_en`) and slug routes.

**User management, authentication and ORM (Iman).** Passwords are hashed
with argon2id. Login returns a 15-minute JWT access token (signed with `jose`)
and sets a 30-day refresh token in an HttpOnly, Secure cookie limited to
`/api/v1/auth`; only its SHA-256 hash is stored, so logout revokes it. A shared
helper checks the token and that the account still exists and is active
before every protected route. Users edit their profile and upload an avatar
(type and size checked, the old file removed). Friendships go through a
request that can be accepted, declined or cancelled. The whole schema lives
in `schema.prisma`; Prisma generates the typed client and the migrations,
which the backend applies on start.

**OAuth 2.0 with Google (Iman).** Authorization-code flow: the backend
redirects to Google with a signed `state` and `nonce` in cookies, exchanges
the code server to server, verifies the ID token (signature, issuer,
audience, expiry, nonce), then links the account by Google's `sub`, or
creates it with the role picked on the sign-up page. It ends by setting the
refresh cookie and redirecting to the frontend; no token travels in a URL.

**WAF and Vault (Chaka).** nginx runs ModSecurity with the OWASP Core Rule
Set; the few routes that legitimately trip a rule (such as the Google
callback) get a narrow exclusion instead of a rule turned off globally.
Vault initializes and unseals itself, stores the backend secrets in KV v2,
and the backend reads them at start through an AppRole with a read-only
policy.

**Health check, backups and disaster recovery (Chaka).** `/health` reports
the database, Vault and the last successful backup, and the `/status` page
shows it live. A backup service dumps PostgreSQL and archives Vault and the
uploads every day, keeping 7 days. To recover, `make restore FILE=latest`
(or a given file) restores the database from a dump.

## Individual Contributions

### Ilias (ilelmahi): frontend

- **Design system and branding**: the logo (SVG), color palette, typography,
  icons and the 20 `ui/` components.
- **Every screen**: landing, search, cleaner profile, booking, dashboard,
  booking detail with chat, reviews, onboarding, settings, friends, public
  profiles, notifications, contact, legal pages, 404.
- **Google sign-in**: the button, the return to the requested page, the
  translated error messages.
- **Header**: transparent over the hero, a "Find a cleaner" link, a language menu, the
  🔔 notifications bell and the 💬 conversations menu, a mobile menu.
- **i18n and RTL**: the three languages and the Arabic mirrored layout.
- **API and real-time integration**: the API client with token renewal, every
  screen wired to the real endpoints, WebSocket reconnection.
- **Responsive and accessible**: phone to desktop; keyboard navigation,
  visible focus, labels and screen-reader text for icons and color-only
  information.

**Challenges.**

- *Building before the API existed.* The frontend started weeks before the
  backend. Each API file first had a fake that followed the agreed contract
  (same paths, fields and error codes) behind one switch, `VITE_USE_FAKE_API`.
  When an endpoint was ready, only the real function was added; the screens did
  not change. Once every module was wired, the fakes were removed.
- *Differences between the contract and the real API* (field names, error
  formats, missing fields). Each was mapped in the API layer, so screens see
  one shape, and reported to the owner to fix on the backend.
- *Token expiry with many requests at once.* Several requests failing
  together used to start several refreshes at once. Fixed with one shared
  refresh that every failed request waits for.
- *Arabic layout.* Using logical CSS properties everywhere from the start made
  RTL a direction switch instead of a second stylesheet.
- *Phones.* Long names and wide grids overflowed on small screens; fixed with
  `minmax(0, 1fr)` grids, full-width dropdowns and a booking bar pinned to the
  bottom on the cleaner profile.

### Iman (imiqor)

Backend: authentication, users, cleaner profiles and friendships.

- Authentication: registration, login, authenticated-user retrieval, access-token renewal and logout. Passwords are hashed with Argon2id; JWTs are signed and verified with jose.
- Session management: refresh tokens stored in HttpOnly cookies, with their SHA-256 hashes stored in PostgreSQL for validation and revocation.
- Google sign-in: the authorization-code flow, signed state and nonce cookies, server-to-server code exchange, Google ID-token verification, customer and provider signup, and redirects to the frontend.
- User profiles: public profiles, profile updates, phone and language preferences, and avatar uploads with size and format validation.
- Cleaner profiles: profile creation and updates, provider search, and public profile responses with localized city names.
- Friendships: sending requests, listing incoming and outgoing requests with creation dates, accepting, rejecting or cancelling requests, listing friends and removing friendships.
- Shared authentication: a reusable helper that verifies access tokens and checks that the account exists and is active before protected operations.
- Validation and testing: TypeScript, Zod input validation, Postman, browser integration checks and focused automated tests.

**Challenges.**

- Google sign-in security. I used signed state and nonce cookies to connect the callback to the original login attempt, then verified Google’s ID token before allowing access.
- Connecting Google users to database accounts. I used googleSub to recognize returning Google users and handled conflicts when an email already belonged to an unlinked account.
- Frontend integration. I adjusted API responses to include missing fields such as phone, locale, avatar URL and friend-request creation dates.
- Avatar replacement. I handled deleting the previous image while keeping file storage and database updates consistent, including concurrent uploads.
- Session management. I implemented access-token renewal, refresh-token validation and revocation, and cookie cleanup during logout.
- Consistent names. Full names are trimmed and limited to 1–70 characters, both at registration and on profile updates.

### Oumaima (oukadir)

- **Bookings engine**: state machine transitions (`requested`, `accepted`, `declined`, `completed`, `cancelled`), role-based access checks, transaction-safe transitions, and immutable price calculations with Prisma `Decimal`.
- **Search & filtering API**: multi-variable cleaner discovery with city slug filtering, price caps, rating floors, availability filters, dynamic sorting, and pagination.
- **Reviews & ratings system**: review submission restricted to completed bookings, one review per booking constraint, and transactional write-time rating recalculation (`_avg`, `_count`).
- **Cities API & seed**: multi-lingual city endpoints, slug generation, and database seeding for Moroccan metropolitan regions.
- **API contracts & validation**: Zod schemas and error definitions for booking, review, and search routes.

**Challenges.**
- *Race conditions during booking transitions.* If a cleaner accepts a booking at the exact moment a customer cancels, a standard check-then-write creates an inconsistent state. Solved by locking the booking row with `FOR UPDATE` inside an interactive Prisma transaction, verifying status validity, and executing the transition atomically.
- *Search query performance vs. aggregate freshness.* Running dynamic `AVG()` and `COUNT()` aggregates across the `reviews` table during every search request degrades query performance under load. Solved with eager write-time aggregation: when a review is created, the new average and count are calculated within the transaction and written directly to `provider_profiles`.
- *Floating-point precision in pricing.* Storing hourly rates and calculated prices as standard floats risks binary rounding inaccuracies. Enforced PostgreSQL `numeric`/`Decimal` across the schema and conversion boundaries.


### Boxee (ostouayr)

- **Booking chat API**: participant access checks, validated message sending,
  paginated history, conversation previews, unread counts and marking incoming
  messages as read. Sending is restricted to accepted bookings; participants
  can still read history after completion or cancellation.
- **Chat WebSockets**: authenticated connections grouped by booking,
  broadcasting saved messages and read events, multiple-tab support, and
  cleanup when connections close or expire.
- **Notifications**: authenticated listing, pagination, unread totals,
  mark-one and mark-all operations, and personal WebSocket delivery.
  Integrated notification persistence and delivery into booking, review
  and friendship actions alongside the owners of those modules.
- **Online presence**: a shared connection tracker used by profile and friend
  routes, with ping/pong heartbeats, expiry checks and cleanup. A user stays
  online while at least one valid connection remains open.
- **API documentation**: documented authentication, endpoint behavior, event
  payloads and delivery limits in the chat, notification and presence READMEs.

**Challenges.**

- *Booking status changing during a send.* The message transaction locks the
  booking row until it finishes, preventing a completion or cancellation
  from changing that row between the status check and message insertion.
- *Authentication after connection.* A valid token can expire while its
  socket stays open. An expiry timer closes the connection, and delivery
  checks expiry again in case the timer runs late. Recipient account checks
  also block delivery to disabled or deleted users.
- *Offline users and broken connections.* Messages and notifications are
  saved before live delivery. Expected socket failures do not undo committed
  data; clients can retrieve saved records through the HTTP endpoints.
- *Multiple tabs and network loss.* Each tab has its own connections. Close
  handlers remove disconnected sockets, and ping/pong heartbeats detect
  connections lost without a normal close event.

### Chaka (ichakank): DevOps and security

- **Docker Compose stack**: one command (`docker compose up --build`) starts
  nginx, the backend, PostgreSQL, Vault and the backup service, on separate
  networks so only nginx is public (Postgres and Vault bind to localhost only).
- **nginx + WAF**: a multi-stage image builds the frontend and serves it from
  ModSecurity with the OWASP Core Rule Set. HTTP redirects to HTTPS (TLS 1.2/1.3),
  the API and WebSockets are proxied to the backend, and login/register/refresh
  are rate-limited per IP. CRS exclusions were written for the routes that
  legitimately trip it (e.g. the Google OAuth callback).
- **HashiCorp Vault**: a persistent Vault that initializes and unseals itself,
  seeds the backend secrets into KV v2 on first boot, and gives the backend
  read-only access through a dedicated policy and AppRole.
- **Health check and status page**: `/health` reports the database, Vault and
  the last successful backup.
- **Automated backups**: a service dumps PostgreSQL and archives Vault data
  and uploads on an interval, deletes old ones, and records the last success;
  `restore.sh` restores a given dump or the latest one.
- **CI**: GitHub Actions runs typecheck, tests, build and `npm audit`, then
  starts the full stack, waits for `/health` through nginx and runs a smoke test.

**Challenges.**

- *WAF false positives.* The CRS blocked legitimate requests (PATCH/DELETE,
  the OAuth callback); each was allowed with a narrow exclusion instead of
  turning rules off globally.
- *Vault on restart.* Vault comes back sealed after every restart, so the
  entrypoint unseals it and refreshes the AppRole credentials on each boot,
  while seeding secrets only once.
- *Backups that look successful but are not.* Every step checks for failure
  and writes to a temporary file first, so a failed dump is never reported
  as the latest backup.

## Resources

**Frontend**

- [React documentation](https://react.dev/)
- [Vite guide](https://vite.dev/guide/)
- [TypeScript handbook](https://www.typescriptlang.org/docs/handbook/)
- [Tailwind CSS v4: theme variables](https://tailwindcss.com/docs/theme)
- [React Router](https://reactrouter.com/)
- [i18next](https://www.i18next.com/) and [react-i18next](https://react.i18next.com/)
- [MDN: CSS logical properties](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_logical_properties_and_values)
- [W3C: structural markup and right-to-left text](https://www.w3.org/International/questions/qa-html-dir)
- [MDN: WebSocket API](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)
- [WAI-ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/) (disclosure, accordion, tabs, dialog)
- [WCAG 2.1](https://www.w3.org/TR/WCAG21/)
- [CLDR plural rules](https://cldr.unicode.org/index/cldr-spec/plural-rules)

**Backend and infrastructure**

- [Fastify](https://fastify.dev/docs/latest/)
- [Prisma](https://www.prisma.io/docs)
- [PostgreSQL](https://www.postgresql.org/docs/)
- [Zod](https://zod.dev/)
- [RFC 6455: The WebSocket Protocol](https://datatracker.ietf.org/doc/html/rfc6455)
- [OWASP JSON Web Token cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html)
- [Docker Compose](https://docs.docker.com/compose/)
- [nginx](https://nginx.org/en/docs/)
- [ModSecurity](https://github.com/owasp-modsecurity/ModSecurity) and the [OWASP Core Rule Set](https://coreruleset.org/docs/)
- [HashiCorp Vault](https://developer.hashicorp.com/vault/docs)
- [Google: OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)
- [OWASP Password Storage cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

### How AI was used

**Frontend (Ilias).** Claude Code (Anthropic) was used as an assistant for:

- explaining concepts (React, TypeScript, tokens and refresh, WebSockets,
  RTL) while I learned them;
- help with debugging and with some refactors;
- drafting the translations (French, Arabic, English), checked by the team;
- reviewing my code for bugs, accessibility and responsive issues.

The design, the structure and the decisions are mine. Every suggestion was
read, understood, run and tested before being merged.

**DevOps and security (Chaka).** Claude Code (Anthropic) was used only as
a light helper:

- explaining errors and docker/nginx logs while debugging;
- helping draft my section of this README.

The Docker, nginx, WAF, Vault, backup and CI code is my own work; AI did not
write it.

**Images.** The photos on the landing page (`frontend/public/images/`) are
AI-generated with ChatGPT. No real person is shown.

**Bookings & reviews, search & cities (oukadir).** Gemini was used as a technical thought partner for:
- Reviewing PostgreSQL isolation levels and interactive transaction patterns with Prisma for the booking state machine;
- Verifying the mathematical consistency of write-time aggregate recalculations for cleaner ratings;
- Formulating defense questions on database indexing, schema relations, and search query performance.
All final logic, Zod validation schemas, and database migrations were implemented, tested, and reviewed by the team.

**Boxee (ostouayr).** Codex (OpenAI) was used to explain the existing chat,
WebSocket, notification and presence code, trace backend request flows,
prepare defense questions, explain endpoint testing with browser developer
tools and curl, and help write these README sections using the code and
Git history as references.

**Authentication, users and friendships (Iman).** ChatGPT was used to
explain concepts (JWT, refresh tokens, OAuth 2.0 and OpenID Connect, argon2)
and to double-check parts of the implementation. The code was written,
tested and reviewed by me.

## Rules

1. `main` always runs. If you break it, fixing it comes before your feature.
2. Small branches, merged within a few days. One approval, CI green.
3. Enums (`BookingStatus`, `Role`…) come from the Prisma client: no separate copy to maintain.
4. Need a new table or field? Change `schema.prisma`, run `npm run migrate:dev`, say it in the PR.

## Project layout

```
backend/
  prisma/                schema.prisma + migrations + seed
  src/
    modules/<feature>/   one folder per feature (routes, service, schemas)
    lib/                 auth · ws · mail · http helpers
frontend/
  src/
    pages/               one file per route
    layouts/             header, footer, menus
    components/
      ui/                the design system
      landing/ provider/ booking/ chat/ friends/ notifications/ auth/
    lib/
      api/               the API client, one file per backend module
      ws/                WebSocket client
      hooks/             shared behaviour
      notifications/     unread count and live feed
    i18n/locales/        fr · ar · en
    styles/              tokens and globals
infra/
  nginx/                 Dockerfile (builds the frontend) + nginx config
```

## Known limitations

- One service only (ménage).
- Payment happens directly between customer and cleaner, outside the site.
- Chat and notification delivery is live on one backend instance; several
  instances would need a shared message bus.
