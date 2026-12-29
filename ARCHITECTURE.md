# Verse architecture

This document describes how Verse is built and why. For setup, environment variables, migrations,
deployment and troubleshooting, see [RUNNING.md](RUNNING.md).

---

## Architecture Overview

Verse uses server-rendered HTML with minimal JavaScript.

Primary stack:

- Go (core backend)
- Templ (server-side rendering)
- HTMX (dynamic interactions)
- TailwindCSS (styling)
- PostgreSQL (data layer)

---

## Tech Stack (Detailed)

### Backend

- Go 1.27 (declared in `go.mod`)
- Chi router
- pgx v5 (PostgreSQL driver)
- Hand-written SQL. There is no query generator: every statement is in `internal/services`, and
  `tests/readme_schema_test.go` checks the schema block below against the live database
- `internal/migrate`, which embeds the `.sql` files and applies them in filename order with a
  recorded checksum per file. Not a migration framework — see [RUNNING.md](RUNNING.md)

Why Go:

- Single-binary deployment
- Explicit error handling
- A strong standard library

### Templ (Server Rendering)

Templ generates type-safe HTML components.

Used for:

- Editor page
- Library, dashboard, Caelum, share and recycle surfaces
- Layout system, with the navigation rendered out of band on an HTMX swap
- Reusable UI components

### HTMX

Author templates use the request's asset manifest. Each router snapshots the
allowlisted files at startup; matching content fingerprints get immutable
responses. Direct template rendering and missing assets use the plain paths.
The editor installs document handlers once and wires each Focus dialog on
first open, including cloned dialogs restored from HTMX history.

HTMX handles:

- Update a work without a full page reload
- Swap a surface without a full page reload
- Replace the heatmap for a chosen month
- Retain and restore a superseded revision

Each reader page loads one first-party script. Home also loads the activities module on demand.
Cosmos uses its own script and stylesheet. The authoring site has five scripts. All eight
bundles are compiled from TypeScript in `web/ts` by `scripts/build_js.ts`.

The reader uses Go templates and TypeScript. The v0.6 reader trial found that a standalone Svelte
Share studio worked but made the matched minified bundle roughly eight times larger. SvelteKit
could render the same core reader routes without hydrating them; its static output still needed
an assembly step to discard duplicate work data and pass through the publisher's validation and
fingerprinting. The existing publisher keeps those steps in one build.

### Cosmos

The opening spiral and filament field start with small previews and refine in
animation-frame slices. Nebulae accumulate detail while visible. Black holes
cache both faces of the accretion disk separately from the lens so the disk
can tilt while the central shadow stays round.

`/cosmos` opens on **The Universe**. The opening and deep field share a perspective
camera. `web/ts/universe.ts` places five galaxies per sector from a catalogue of
550 destinations: 25 galaxies, 100 star systems, 300 planets and 125 phenomena.
Each galaxy has two regions. The same designs recur at distant addresses; adjacent
sectors never share a design. A rolling 5 × 5 neighbourhood holds 125 placements.
Returning to an evicted sector regenerates its positions. Published works are
additional and belong to a specific address, including where designs recur.
`web/ts/galaxy.ts` generates star fields, filaments, spiral dust and terrain locally.
`web/ts/cosmos.ts` projects the galaxies, orbits and rotating worlds. A low-resolution
world is available immediately; the renderer builds finer terrain in short passes
only while that scene is active. `planet-gpu.ts` requests a low-power WebGPU
device on the first planetary visit. It uploads the finished terrain once and
updates the rotation uniform during movement. Canvas uses the same surface with
cached projection and lighting when an adapter is unavailable, software-only or
lost. Both paths reuse ring artwork. The renderer caps canvas resolution and
suspends animation while hidden. Reduced motion starts paused.
`cosmos-renderer.ts` limits three main RGBA surfaces to 28.8 MB combined,
excluding textures and driver allocations. Resolution drops after sustained
slow frames and recovers after 300 stable frames outside transitions.
Sixteen consecutive WebGPU planet frames between 65 and 200 ms outside
transitions switch that page to Canvas. `cosmos-navigation.ts` tracks flight
progress so Back can reverse a flight in place.
Each object has a native button. Home remains a regular link without scripting.

The publisher fingerprints both Cosmos assets and validates them against the embedded bytes.
Only the Cosmos page can load that pair. `stardust.ts` adds a decorative WebGL2 star volume over
Canvas 2D. The underlying scene and navigation remain available if WebGL2 is unavailable
or its context is lost. `phenomena.ts` draws the close views. Each published work's
public ID seeds its object type, host and orbit independently of publication order.
Dense host galaxies use at most ten orbital groups plus a separate target for
the located work. Clusters open a scoped list; Published works opens the full
catalogue. Lists over 40 titles have filtering and progressive display. Locate
returns to the original host galaxy and focuses the matching button. Empty collections retain
all generated destinations.

Production JSON uses Go's `encoding/json/v2`. The export test compares bytes with the
previous encoder. The HTTP response writer uses `json.DefaultOptionsV1` to preserve the
existing client contract. Imports now reject duplicate object names and invalid UTF-8.

### TailwindCSS

Used via:

- Standalone CLI
- Bun scripts and the container build

Provides:

- Dark theme
- Typography control
- Minimal aesthetic

---

## Project Structure

```
verse/
|
├── cmd/
|   ├── server/        the application, and the migration run at its boot
|   ├── migrate/       the standalone migration runner, same migrations
|   ├── publish/       the static public-site builder
|   ├── verse-export/  the standalone export command
|   ├── verse-publish/ writes the published set and asks for a deploy
|   ├── verse-artifact/ fetches the published set the deployment builds from
|   └── verse-cleanup/  report-only owner-credential inventory, with no delete path
|
├── internal/
|   ├── server/        routes, security headers, sessions, CSRF, guest sessions
|   ├── handlers/      HTTP handlers; one file per surface
|   ├── services/      the application-domain SQL: poems, versions, dashboard, private and public links
|   ├── database/      connection, pool configuration, schema assertion
|   ├── migrate/       the migration runner: checksums, advisory lock, timeouts
|   ├── models/        domain types
|   ├── presenters/    content flattening and truncation for rendering
|   ├── export/        the export writers, JSON and Markdown
|   ├── publish/       the public site renderer, validator, and atomic writer
|   ├── origin/        origin derivation for private and public-link URLs
|   ├── htmx/          the one HTMX-request predicate
|   ├── clock/         the injectable clock
|   ├── cleanup/       the read-only row inventory behind cmd/verse-cleanup
|   └── testsupport/   disposable-DSN gate and scratch schemas
|
├── templ/             one .templ per surface, each with its generated Go counterpart
|   ├── layout.templ   shell, navigation, and the CSP-relevant script tags
|   ├── editor.templ   the editor and its Focus Mode
|   ├── guest.templ    the private-link editor and its submission confirmation
|   ├── public_submit.templ  the unauthenticated two-slide public submission page
|   ├── heatmap.templ  the month grid
|   ├── public.templ   the static public site: index, archive, work pages, and 404
|   └── security.go    the CSRF field the mutating routes require
|
├── web/ts/            TypeScript sources: editor.ts, navigation.ts, share.ts, guest.ts, public.ts,
|                      public_submit.ts, plus the dom.ts/scroll_lock.ts/share_card.ts modules they import
├── static/
|   ├── css/input.css  Tailwind entry point, with its @source directives
|   └── js/            compiled editor.js, navigation.js, share.js, guest.js, public_submit.js,
|                      and vendored htmx
|
├── migrations/        embedded SQL migrations, applied by the server, cmd/migrate and cmd/publish
|
├── db/                role bootstrap: the least-privilege grants, applied once by an operator
|                      and deliberately not a migration, because it needs a credential the
|                      service should not hold
|
├── Dockerfile         the second build path, exercised by CI
├── go.mod
├── ARCHITECTURE.md    this document
├── RUNNING.md         operations, environment variables, the migration contract
└── README.md          what Verse is, and where to find the rest
```

`internal/services` holds all the application-domain SQL — poems, versions, the dashboard
aggregates, and the private-link drafts and proposals. The rate limiter, export writers, migration
bookkeeping, and the boot-time `to_regclass` assertion keep their queries next to the code that owns
them.

---

## Origins

The authoring origin is derived per request by `internal/origin` and can be overridden with the
configured `VERSE_AUTHOR_BASE_URL` when a proxy hides the external host. The reader base URL is
`PUBLIC_BASE_URL` (origin plus the optional `/verse` mount), used only for the public work address
and the sitemap/feed. Both the authoring
service and publish workflow use the same `PUBLIC_BASE_URL` name. Request-derived hosts must be
ASCII; punycode A-labels such as `xn--r8jz45g.xn--zckzah` are accepted, while U-labels are refused.
An operator-supplied `VERSE_AUTHOR_BASE_URL` should likewise be an A-label: that path currently
validates the scheme and shape but does not run the host through the same ASCII check.

## Anonymous write routes

`GET /p/{token}` and `POST /p/{token}/submit` are the only write surface open to anyone who obtains
the URL. Private-link routes also write without an author session, but require their own capability. A public
link is a token for one published work; every submission is appended to `public_submissions` and
reviewed read-only in History and in the author's **Manage Public Link** dialog on Share. The dialog
pages through suggestions newest-first from a separate authenticated endpoint, so the large text
is fetched only inside the dialog. A failed read returns an explicit unavailable flag rather than
claiming the work has no suggestions. Both author surfaces render a suggestion's time identically:
UTC as `Jan 2, 2006 15:04 UTC` in History's template and the Share overlay's `formatUTC`. Link dates
beside a Share row deliberately stay in the browser's local time.
The route group carries no-store/noindex, its token is redacted from
logs, both entry and submit are rate-limited per address, and a double-submit CSRF cookie guards the
form. The reader's static site is unchanged.

`GET /p/{token}` renders two slides. The first is the linked work, read-only, with Copy Text wired by
the page's one first-party bundle from the text the server rendered; the second is the form above.
The switch is a pair of native radios with CSS sibling selectors, so it works with no script at all.
The page never enumerates other works, issues a session, or exposes the `/p` capability as a link.
The work's text and the publication/revocation check come from one service statement, so an
unpublish, soft delete or revoke between two reads cannot leave a withdrawn body on screen.

## Database Schema

There is no `users` table, no registration, and no multi-tenancy. Authentication is a single
passphrase compared against a configured value; the poems belong to whoever holds it.

The block below is checked against the live schema by `TestDocumentedSchemaMatchesTheDatabase`, so it
cannot drift again silently. Types are documented by alias (`timestamptz` for
`timestamp with time zone`); the test compares table and column names, and checks each documented
type is one the schema actually uses.

<!-- documented-schema:begin -->

```sql
table poems {
    id           uuid        -- primary key
    content      text        -- the work itself, stored verbatim
    created_at   timestamptz -- nullable: the column has a default but is not declared NOT NULL
    deleted_at   timestamptz -- nullable: set by a soft delete, NULL while the work is live
    published_at timestamptz -- nullable: set by an explicit publish, NULL while the work is a draft
}

table poem_versions {
    id           uuid        -- primary key
    poem_id      uuid        -- references poems(id); the work this revision belongs to
    content      text        -- what the work said immediately before an edit
    recorded_at  timestamptz -- when that edit happened; human-facing, not used for ordering
    seq          bigint      -- identity; the history is ordered by this, because recorded_at can tie
}

table private_links {
    id          uuid        -- primary key
    poem_id     uuid        -- references poems(id); the one work this link can edit
    token_hash  text        -- sha256 of the raw token, also the lookup key and recovery check
    token_seed  text        -- nullable random seed; NULL means a pre-v0.5.9 link that cannot be copied
    created_at  timestamptz
    expires_at  timestamptz -- eight hours after creation; no renewal
    revoked_at  timestamptz -- nullable: NULL means the link still works
}

table work_proposals {
    id          uuid        -- primary key
    poem_id     uuid        -- references poems(id)
    link_id     uuid        -- references private_links(id); which link carried the suggestion
    branch      text        -- 'primary', or an opaque id for an explicitly parallel submission
    guest_name  text        -- optional attribution, "Anonymous" when left blank
    content     text        -- the submitted rewrite; never written to poems by the guest
    created_at  timestamptz
    updated_at  timestamptz -- last submission on this branch
    applied_at  timestamptz -- nullable: NULL until the author applies it to the draft
}

table guest_drafts {
    link_id     uuid        -- part of the primary key; references private_links(id)
    branch      text        -- 'primary', or 'alt:<uuid>'; one continuous body per branch
    poem_id     uuid        -- references poems(id)
    guest_name  text        -- optional attribution, remembered between visits
    content     text        -- one continuous body, autosaved for the link's eight-hour window
    base_hash   text        -- sha256 of the body at the last send, for change detection
    updated_at  timestamptz
}

table public_links {
    id          uuid        -- primary key
    poem_id     uuid        -- references poems(id); one link per published work
    token_hash  text        -- sha256 of the raw token, also the lookup key and recovery check
    token_seed  text        -- nullable random seed; NULL means a pre-v0.5.9 link that cannot be copied
    created_at  timestamptz
    revoked_at  timestamptz -- nullable: NULL means the link still accepts submissions
}

table public_submissions {
    id          uuid        -- primary key
    link_id     uuid        -- references public_links(id)
    poem_id     uuid        -- references poems(id)
    guest_name  text        -- optional attribution
    content     text        -- appended verbatim; never applied to the work automatically
    created_at  timestamptz
}

table guest_requests {
    subject       bytea       -- part of the key; HMAC of the caller address
    kind          text        -- entry, editor or public; part of the key
    window_start  timestamptz
    count         integer
}

table login_attempts {
    subject        bytea                 -- HMAC of the caller address; never the address itself
    failures       integer
    first_failure  timestamptz
    blocked_until  timestamptz           -- nullable: NULL means not blocked
}

table schema_migrations {
    filename   text       -- primary key
    checksum   text       -- sha256 of the file, so an applied migration cannot be edited
    applied_at timestamp
}
```

<!-- documented-schema:end -->

Notes:

**Every timestamp in the schema is `timestamptz` except one.** `schema_migrations.applied_at` is the
exception, and it is left as `timestamp` on purpose: nothing reads it — the runner selects only
`filename` and `checksum` — it records when a migration ran rather than anything the application
interprets, and the runner creates that table with `IF NOT EXISTS` against databases that may predate
it, so its column definitions are not ours to change incompatibly.

**`poems.created_at` is nullable.** It has a default but was never declared `NOT NULL`, so a row
inserted with an explicit `NULL` is representable. The conversion to `timestamptz` left such a row as a
`NULL` rather than inventing a creation instant for it, and a work with no creation instant is
absent from the heatmap and from the streak, which is visible and recoverable. Promoting the column to
`NOT NULL` is a separate decision and is not done here.

**A day is a UTC day.** `DATE(created_at)` would resolve in the session's time zone, so both dashboard
queries say `AT TIME ZONE 'UTC'` and the connection pool pins every session to UTC as well. A poem
written at 20:00 UTC is already the next calendar day at `+05:30`; without this it would be credited to
the following day, and a real streak would read as broken. The clause and the pin are deliberately
redundant — the clause states the intent for whoever reads the query, the pin covers a future query
written without it.

**`poems.published_at` is how a work becomes public.** `007_published_at.sql` added it for the
author/viewer split. It has no `DEFAULT`, so the migration backfilled existing rows to `NULL` without
a rewrite and published nothing. Publication is an explicit act by the author.

It follows `deleted_at` rather than introducing a `status` enum, because many query sites already
read `deleted_at IS NULL` and a second idiom for the same kind of fact is a second thing to get wrong.
The publisher's filter is `published_at IS NOT NULL AND deleted_at IS NULL` — both halves
load-bearing, since a work can be published and then deleted — and it lives in exactly one place,
`models.PublishedFilter`.

**Publishing is an act, not a statement.** The work's own screen carries the control, and it says
which state the work is in. The published set then travels as a file: the authoring environment
writes it out and stores it, and the deployment environment reads it and builds from it. That is
what keeps the database credential out of the build environment.

**The publication boundary is a rule, not a role.** Publication writes `published_at` from the
serving credential only in `internal/services/publication.go`. Recycling withdraws the work
atomically; a restore from Recycle or History returns it as a draft. There is
no second pool or dedicated writer role. A repository-wide source guard fails on any writer outside
this service, with the locally gated seed as the sole named exception, and the review rule in
`SECURITY.md` treats a new writer or credential as a publication-boundary change. R24 records the
accepted residual risk.

**`poem_versions` has no pruning.** Nothing updates or deletes a row, and there is no purge path.
Restoring a revision is an ordinary edit, which records what it replaced, so the history is
append-only and a restore can itself be undone.

---

## History and export reads

History uses work-scoped cursors for drafts, suggestions and public submissions.
Draft previews read at most 513 characters to detect truncation at 512. The
full draft lookup and restore both require the work and version IDs. Guest
autosave returns the row from its own upsert, so a second save cannot replace
the first response.

Full exports read works and revisions in one read-only repeatable-read
transaction. Active-only exports exclude deleted revisions in SQL. Published
exports use a single query without reading history. Serialization still buffers
the download so a failed export can return an error before sending any bytes.

## Streak Logic

Computed dynamically.

Algorithm:

1. Fetch poem dates
2. Sort descending
3. Count consecutive days
4. Reset on gap > 1 day

No cached streak field.

---

## Design Direction

Default:

- Dark mode
- Serif typography for poems
- Minimal UI chrome
- Subtle violet accent

Focus:

> Writing space over interface.

---

## Caelum

`Caelum` is the inspiration surface within Verse.

`templ/caelum_sky.templ` renders the star buttons and ships the [bright star catalog](internal/sky/README.md)
only with Caelum. `web/ts/sky.ts` projects the stars onto a canvas in the author shell.
The sky uses at most 2.4 million backing pixels. Broad Milky Way glows share a
lower-resolution layer projected with the same camera as the sharp stars.
`web/ts/constellation.ts` rotates nine fixed directions with the sky. The same quaternion
and projection position the catalog, buttons and curved SVG connections. Selecting a
star centres it. Its label moves with the button, which opens the prompt on a second tap.
Reset returns to the zenith. Repeated HTMX events for the same panel reuse the
controller. New mounts replace cached SVG paths with exactly one set of connections.
Switching views moves one generator panel between a native dialog and the
inline surface. Leaving Caelum through HTMX disconnects the canvas, observers and event listeners.

The authenticated author layout permits same-origin geolocation because an HTMX fragment
inherits the permissions policy of the document that loaded it. Anonymous, guest and other
responses retain the default denial. Only the location button requests a position. Coordinates
are rounded to whole degrees in the browser and never sent to Verse or stored in the database.

`internal/prompts/exercises.json` holds complete, original prompts grouped by type and tone.
Go embeds the file for the Caelum screen and draws from its Concepts for the `/prompt`
HTMX fallback. `web/ts/caelum.ts` enhances that screen from the persistent author navigation
bundle. A prompt reference follows only the corresponding Open Editor request; it has no form
field and enters the draft only on explicit insertion.

`web/ts/prompts.ts` and `web/ts/inkling.ts` share selection and word controls across
Caelum and Inkling. They bundle `words.json` and `fragments.json` into author navigation
and the lazy public activities module. The complete exercises stay off the public site.
History, personal words and locks live in memory. No model or prompt database is required.

---

## Future Roadmap

- Local-first mode
- Offline support
- Desktop wrapper (Tauri)

---

## Why Verse Exists

Verse exists to make daily writing a habit: to create, reflect, and keep a record over time.
It is optimized for depth, not virality.
