# Kimz Legion — the wall

An anonymous wall for hardship: grief, money, relapse, caregiving, burnout, immigration,
shame. People write what actually happened; other people who have stood in the same place
leave one mark — **I've been here**.

No names, no photographs, no follower counts, no ranking.

---

## Copyright & credits

**© 2026 Lameck Chim. All rights reserved.**

| Role | Person |
| --- | --- |
| **Owner** | **Lameck Chim** |
| **Co-Executive Developer** | **Annylove** |
| **Co-Developer** | **Restitutaa Kimath** |

See [`LICENSE`](./LICENSE) for the full terms.

---

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack) |
| Language | TypeScript, strict |
| Database | PostgreSQL via Drizzle ORM |
| Auth | bcrypt password hashing, DB-backed session tokens |
| Styling | Tailwind CSS 4 |
| Motion | Framer Motion |
| Model | Inkling 2 Mini (`thinkingmachines/inkling-2-mini`), OpenAI-compatible |

---

## Running it

```bash
cp .env.example .env      # then fill in your values
npm install
npm run build
npm start
```

Development:

```bash
npm run dev
```

### Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | yes | `postgresql://user:pass@host:5432/dbname` |
| `NEXT_PUBLIC_SITE_URL` | recommended | canonical origin for sitemap/robots/OpenGraph |
| `AI_API_KEY` | optional | enables The Scribe's model mode |
| `AI_BASE_URL` | optional | defaults to `https://integrate.api.nvidia.com/v1` |
| `AI_MODEL` | optional | defaults to `thinkingmachines/inkling-2-mini` |

**No AI key is required.** The Scribe falls back to built-in heuristics (privacy scanning,
tag suggestion, content notes, writing prompts) and reports which mode produced an answer.

---

## Deployment

Deploying to Vercel — including the environment variables that must be set and
why the build needs a lazily-initialised database client — is documented in
[`DEPLOY.md`](./DEPLOY.md).

In short:

1. **Database** — point `DATABASE_URL` at a PostgreSQL 13+ instance (use the
   pooled connection string on serverless hosts).
   The app **provisions its own schema on first request** (`src/lib/schema.ts` runs
   idempotent `CREATE TABLE IF NOT EXISTS` DDL), so a brand-new empty database works with
   no manual migration step. `npx drizzle-kit push` still works if you prefer.
2. **Build & start** — `npm run build && npm start`. The build completes without
   a database present; the pool is created on first use.
3. **Health check** — `GET /api/health` returns `{"ok":true}` once the database is reachable.
4. **Seeding** — the wall seeds itself on first request and is safe to call concurrently;
   it is idempotent.
5. **Scaling** — sessions are stored in Postgres, so multiple instances are fine.
   Rate limiting (`src/lib/rate-limit.ts`) is per-process; swap in Redis or a table if you
   run more than one replica.

---

## Architecture

```
src/
├── app/
│   ├── (app)/              the wall, circles, roll, pocket, stories, compose, profile
│   ├── api/                auth, posts, replies, holds, saves, circles,
│   │                       notifications, profile, stats, scribe, health
│   ├── enter/              the members entrance (sign in / sign up)
│   ├── error.tsx           route error boundary
│   ├── global-error.tsx    root error boundary
│   ├── not-found.tsx       404
│   ├── icon.svg robots.ts sitemap.ts
├── components/             feed, slips, sidebar, scribe, notices, forms
├── db/                     drizzle client + schema
└── lib/
    ├── auth.ts             sessions (cookie + `x-session-token` header)
    ├── session.ts          client session store and API wrapper
    ├── schema.ts           self-provisioning DDL
    ├── seed.ts             realistic seed data
    ├── queries.ts          feed / circles / roll / notices queries
    ├── ai.ts               model client + local heuristics
    └── rate-limit.ts       auth throttling
```

### Two session transports

The session token is carried both as an `HttpOnly` cookie **and** as an
`x-session-token` header. That matters because the preview often runs inside a sandboxed
frame where browsers refuse to send cookies — with only a cookie, a valid session would
look like "please sign in again" on every page. The cookie uses `SameSite=None; Secure`
over HTTPS and `SameSite=Lax` on plain HTTP.

### Private pages

`/pocket`, `/stories`, `/compose` and `/profile` are gated client-side against
`GET /api/auth/me`, which validates the token against the database before any signed-in
state is rendered. `/wall`, `/circles` and `/roll` are public to read.

---

## The house rules

1. No names, no employers, no addresses. If a sentence could find a real person, it does not
   go up.
2. Nobody argues about who has it worse here.
3. **I've been here** is not a like. It is a witness mark. Use it only when it is true.

---

## Support

**Kimz Legion is not an emergency or crisis service.** If you are in danger, contact your
local emergency number or a crisis line tonight.
