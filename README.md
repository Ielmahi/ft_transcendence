*This project has been created as part of the 42 curriculum by ielmahi, imiqor, oukadir, ostouayr, ichakank.*

<!-- TODO(team): check every login above against your 42 intra login. -->

# M3allem.ma

Book a trusted home cleaner (ménage) in Morocco: search, booking, chat, reviews.

## Description

**M3allem.ma** connects people who need their home cleaned with independent
cleaners in their city. "M3allem" is the Moroccan word for a skilled
professional you trust.

We start with **one service: ménage** (regular or deep cleaning). Other trades
(plumbing, beauty…) come only if the core is finished before the deadline.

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
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Google OAuth app (optional: only for "Sign in with Google") |

On first boot these secrets are copied into Vault, and the backend reads them from there at start-up. After that, change them in Vault: editing `.env` has no effect on them.

### Run

```bash
make            # or: docker compose up -d --build
```

Open **https://localhost**. The browser warns about the self-signed
certificate on first visit: that's expected, click through.

Tested on Chrome 155, Firefox (latest, October 2026) and Safari 27 (macOS).

<!-- TODO(Chaka): the seed (cities + demo cleaner) must run automatically on
     first start, or document the command here. Without it the city list is
     empty. -->

| Command | What it does |
|---|---|
| `make down` / `docker compose down` | stops the stack |
| `make logs` / `docker compose logs -f` | follows the output |
| `docker compose down -v` | also wipes the database |
| `make studio` | opens Prisma Studio on the running database |
| `make psql` | lists the tables, then opens `psql` |

The stack:

| Service | What it does |
|---|---|
| `postgres` | The database. Data lives in the `db_data` volume. |
| `backend` | Applies pending migrations, then starts the API on port 3000. |
| `nginx` | Serves the built frontend, proxies `/api`, `/ws` and `/health` to the backend, redirects HTTP to HTTPS. |

`nginx` also runs the ModSecurity WAF with the OWASP Core Rule Set. `vault` holds the backend's secrets. `backup` writes daily database, Vault and uploads backups to `./backups`.

### Local development

```bash
npm install
npm run db                # postgres only
npm run dev               # backend + frontend natively, fast reload
```

The frontend dev server runs on http://localhost:5173 and proxies `/api`,
`/ws` and `/uploads` to the backend.

Run the full stack with `npm run up` before every push: that's what gets
evaluated.

### Calling the API

| From | URL |
|---|---|
| Browser | `https://localhost/api/v1/...` |
| Postman / curl | `http://localhost:3000/api/v1/...` (or `https://localhost`, with SSL verification off) |
| psql / GUI client | `localhost:5432` |

Ports 3000 and 5432 are bound to `127.0.0.1` only: reachable from your
machine, not from the network.

## Team Information

<!-- TODO(team): confirm the roles (PO, PM, Tech Lead, Developers). -->

| Member | GitHub | Role(s) | Responsibilities |
|---|---|---|---|
| Ilias (ielmahi) | `@Ielmahi` | Frontend lead, TODO | The whole frontend: design system, every screen, i18n and RTL, wiring the frontend to the API and WebSockets |
| Iman (imiqor) | `@iman-iqor` | TODO | Database schema, authentication (JWT, Google OAuth), users, cleaner profiles, friends |
| Oumaima (oukadir) | `@Ouuuumyy` | TODO | Bookings, reviews, search and cities |
| Boxee (ostouayr) | `@ossamatouayri` | Backend developer | Chat, WebSockets, presence, notifications |
| Chaka (TODO) | `@ismailchaka1` | TODO | Docker, nginx, CI, WAF, Vault, health checks and backups |

## Project Management

<!-- TODO(team): fill in meetings and channels. -->

- **Work split**: by feature. Each person owns one area (table above) and the
  backend has one folder per feature, so people rarely edit the same file.
  Ownership is by convention: anyone can open a PR anywhere; the owner is the
  person to ask.
- **Contracts first**: before a feature is built, its API contract (paths,
  fields, error codes) is agreed and written in the module's README, so the
  frontend and the backend can be built in parallel.
- **Git workflow**: small branches merged within a few days through pull
  requests on GitHub, one approval, CI green. `main` always runs. See
  `CONTRIBUTING.md`.
- **Tools**: GitHub (repository, pull requests, code review, Actions CI),
  TODO.
- **Communication**: TODO (Discord / WhatsApp…), meetings TODO.

## Technical Stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 19 · Vite 6 · TypeScript (strict) | The most widely used component library, with a large ecosystem; Vite gives instant reloads; strict TypeScript catches contract mismatches with the API at compile time |
| Routing | React Router | Lazy-loaded routes: each page is downloaded only when visited |
| Styling | Tailwind CSS v4 with `@theme` design tokens | One place for colors, radii and fonts; logical properties (`ms-`, `me-`, `start-`, `end-`) make the RTL layout mirror itself |
| Animation | Motion | Small entrance animations; respects "reduce motion" |
| i18n | i18next · react-i18next | Plurals for French, English and Arabic (6 forms), interpolation, language detection |
| Backend | Fastify · TypeScript | TODO(backend team) |
| Validation | Zod | TODO(backend team) |
| Database | PostgreSQL | TODO(Iman): why PostgreSQL |
| ORM | Prisma | TODO(Iman) |
| Real-time | @fastify/websocket | Live chat and notification delivery integrated with Fastify's authentication hooks and access checks |
| Authentication | JWT (short access token + rotating refresh token) · argon2 · Google OAuth 2.0 | TODO(Iman) |
| Testing | Vitest | |
| Infrastructure | Docker Compose · nginx · TLS · ModSecurity WAF · Vault | Chaka |
| Email | Resend | |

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
| TODO | backend, DevOps and security features | TODO |

## Modules

| Module | Type | Points | Who |
|---|---|---|---|
| Use a frontend framework (React) | Minor | 1 | Ilias |
| Use a backend framework (Fastify) | Minor | 1 | TODO |
| Use an ORM for the database (Prisma) | Minor | 1 | Iman |
| Custom-made design system | Minor | 1 | Ilias |
| Support for multiple languages | Minor | 1 | Ilias |
| Right-to-left (RTL) language support | Minor | 1 | Ilias |
| Real-time features using WebSockets | Major | 2 | Boxee, Ilias |
| Standard user management and authentication | Major | 2 | Iman, Ilias |
| Advanced search (filters, sorting, pagination) | Minor | 1 | Oumaima, Ilias |
| Complete notification system | Minor | 1 | Boxee, Ilias |
| Health check, status page, automated backups | Minor | 1 | Chaka |
| WAF/ModSecurity + HashiCorp Vault | Major | 2 | Chaka |
| **Total** | | **15** | |

**Bonus modules** (counted only on top of a complete mandatory part):

| Module | Type | Points | Who |
|---|---|---|---|
| Remote authentication with OAuth 2.0 (Google) | Minor | 1 | Iman, Ilias |
| Support for additional browsers (Firefox, Safari) | Minor | 1 | Ilias |
| Allow users to interact with other users (chat, public profiles, friends) | Major | 2 | Boxee, Iman, Ilias |

With these, the total is 19 points: 14 mandatory + 5 bonus (the maximum).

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

<!-- TODO(team): how the remaining backend / DevOps modules were implemented. -->

## Individual Contributions

### Ilias (ielmahi): frontend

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
  together used to start several refreshes, and the refresh token is single
  use. Fixed with one shared refresh that every failed request waits for.
- *Arabic layout.* Using logical CSS properties everywhere from the start made
  RTL a direction switch instead of a second stylesheet.
- *Phones.* Long names and wide grids overflowed on small screens; fixed with
  `minmax(0, 1fr)` grids, full-width dropdowns and a booking bar pinned to the
  bottom on the cleaner profile.

### Iman (imiqor)

Imane: backend — authentication, users, providers and friendships
- Authentication: registration, login, authenticated-user retrieval, access-token renewal and logout. Passwords are hashed with Argon2id; JWTs are signed and verified with jose.
- Session management: refresh tokens stored in HttpOnly cookies, with their SHA-256 hashes stored in PostgreSQL for validation and revocation.
- Google sign-in: the authorization-code flow, signed state and nonce cookies, server-to-server code exchange, Google ID-token verification, customer and provider signup, and redirects to the frontend.
- User profiles: public profiles, profile updates, phone and language preferences, and avatar uploads with size and format validation.
- Cleaner profiles: profile creation and updates, provider search, and public profile responses with localized city names.
- Friendships: sending requests, listing incoming and outgoing requests with creation dates, accepting, rejecting or cancelling requests, listing friends and removing friendships.
- Shared authentication: a reusable helper that verifies access tokens and checks that the account exists and is active before protected operations.
- Validation and testing: TypeScript, Zod input validation, Postman, browser integration checks and focused automated tests.
Challenges.
- Connecting Google authentication to our own accounts. Google identifies users through sub, stored as googleSub. Existing linked accounts log in; new accounts receive their own application user ID.
- Protecting the Google login attempt. Signed cookies preserve state and nonce. The callback checks state, then verifies Google’s token signature, issuer, audience, expiration and nonce before authenticating the user.
- Integrating with the frontend. Response fields were adjusted to the agreed contract, including phone, locale and avatar URL in /auth/me, and creation dates in friend requests.
- Replacing avatars correctly. Uploading a new picture must also remove the previous file. Cleanup handles failed database updates and concurrent replacements.
- Validating names consistently. Full names are trimmed and limited to 1–70 characters during registration and profile updates.
- Managing refresh tokens. /refresh validates the existing refresh token and returns a new access token without creating another refresh-token record. Logout revokes the refresh token and clears its cookie.

**Challenges.**

- Google sign-in security. I used signed state and nonce cookies to connect the callback to the original login attempt, then verified Google’s ID token before allowing access.
- Connecting Google users to database accounts. I used googleSub to recognize returning Google users and handled conflicts when an email already belonged to an unlinked account.
- Frontend integration. I adjusted API responses to include missing fields such as phone, locale, avatar URL and friend-request creation dates.
- Avatar replacement. I handled deleting the previous image while keeping file storage and database updates consistent, including concurrent uploads.
- Session management. I implemented access-token renewal, refresh-token validation and revocation, and cookie cleanup during logout.

### Oumaima (oukadir)

TODO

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

### Chaka (TODO)
alleeeeee chaka
TODO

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
- TODO(team): add yours

### How AI was used

**Frontend (Ilias).** Claude Code (Anthropic) was used as a coding assistant
for:

- writing and refactoring React components and pages from the designs and
  the API contracts;
- the API layer, the fakes and the WebSocket client;
- the translations (French, Arabic, English), checked by the team;
- reviewing code for bugs, accessibility and responsive issues, and testing
  pages in the browser.

Every change was read, run and tested before being merged; design decisions
(what to build, how it should look and behave) were made by us.

**Images.** The photos on the landing page (`frontend/public/images/`) are
AI-generated: TODO name the tool. No real person is shown.

**Boxee (ostouayr).** Codex (OpenAI) was used to explain the existing chat,
WebSocket, notification and presence code, trace backend request flows,
prepare defense questions, explain endpoint testing with browser developer
tools and curl, and help write these README sections using the code and
Git history as references.

**Rest of the team.** TODO(each member): which AI tools, for which tasks and
which parts.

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
    modules/<feature>/   one folder per feature, each with its README (the API contract)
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

<!-- TODO(team): update before the evaluation. -->

- One service only (ménage).
- Payment happens directly between customer and cleaner, outside the site.
- Chat and notification delivery is live on one backend instance; several
  instances would need a shared message bus.
