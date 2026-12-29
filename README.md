# SocialReply AI — Instagram Business Automation Platform

> **Turn Instagram conversations into customers.**

SocialReply AI is a full-stack, multi-tenant SaaS platform that helps businesses automate Instagram comments, Direct Messages (DMs), lead capture, customer support, and analytics using official Meta APIs and Knowledge-Base-grounded AI.

---

## Architecture Overview

- **Frontend & Backend:** Next.js 15 (App Router), TypeScript (strict), Tailwind CSS, custom accessible UI design system (light & dark mode via `next-themes`), Recharts analytics, Lucide icons.
- **Database & ORM:** Prisma ORM.
  - **Local Zero-Config:** SQLite (`prisma/schema.prisma`, `file:./dev.db`) so anyone can clone, run `npm run db:setup`, and test immediately without external database credentials.
  - **Production PostgreSQL:** Ready-to-deploy schema at `prisma/schema.postgresql.prisma` (compatible with Supabase, Neon, Vercel Postgres, RDS).
- **Authentication & RBAC:** Salted `bcryptjs` (cost 12) password hashing, HS256 JWT sessions (`jose`) in `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookies, single-use hashed password reset tokens, and server-side tenant + role enforcement (`OWNER`, `ADMIN`, `AGENT`).
- **AI Engine (`src/lib/ai/`):**
  - Live OpenAI API integration (`gpt-4o-mini` configurable via `OPENAI_MODEL`) when `OPENAI_API_KEY` is provided.
  - Deterministic **Local Grounded Fallback** engine when `OPENAI_API_KEY` is unset (clearly labeled in UI).
  - Anti-hallucination KB retrieval (`retrieval.ts`), prompt-injection sanitization, spam detection, duplicate prevention, confidence thresholds, and human handoff escalation (`safety.ts`).
- **Meta / Instagram Integration (`src/lib/meta/`):**
  - Official Meta OAuth 2.0 flow (`v21.0`), long-lived token exchange, AES-256-GCM encrypted token storage at rest, account profile sync, disconnect, and HMAC-SHA256 verified idempotent webhook processing.
  - Clearly labeled **Development / Demo Mode** simulator (`/instagram`) so end-to-end comment/DM workflows work without waiting for Meta App Review.
- **Billing & Usage (`src/lib/billing/`):**
  - 4 plans (`Free`, `Starter`, `Pro`, `Agency`) with monthly/annual pricing, real usage tracking, limit enforcement, and invoice history. Ready for Stripe Checkout & HMAC-verified Stripe webhooks when configured.

---

## Folder Structure

```text
├── prisma/
│   ├── schema.prisma              # Zero-config local SQLite schema
│   ├── schema.postgresql.prisma   # Production PostgreSQL schema
│   └── seed.ts                    # Seeds 4 plans + Demo workspace (Velour Botanicals)
├── scripts/
│   └── smoke-test.ts              # Automated smoke tests (crypto, HMAC, safety, AI, DB)
├── src/
│   ├── app/
│   │   ├── page.tsx               # Landing page
│   │   ├── login/page.tsx         # Login page (with demo credential autofill)
│   │   ├── signup/page.tsx        # Sign up page
│   │   ├── forgot-password/       # Forgot password flow
│   │   ├── reset-password/        # Token-verified password reset
│   │   ├── onboarding/page.tsx    # 4-step onboarding wizard
│   │   ├── (app)/                 # Auth-guarded SaaS workspace shell
│   │   │   ├── layout.tsx
│   │   │   ├── dashboard/         # Main dashboard
│   │   │   ├── instagram/         # Meta OAuth, webhooks & Demo Simulator
│   │   │   ├── inbox/             # Unified inbox, AI pause, notes, tags, assign
│   │   │   ├── automations/       # Visual automation builder + 7 templates
│   │   │   ├── ai-settings/       # Reply styles, guardrails & live playground
│   │   │   ├── knowledge-base/    # KB CRUD + file upload (.txt/.md/.csv/.json)
│   │   │   ├── analytics/         # Interactive Recharts + CSV export
│   │   │   ├── team/              # RBAC member management & audit log
│   │   │   ├── billing/           # Plans, usage meters & history
│   │   │   ├── settings/          # Profile, business, password, integration status
│   │   │   └── help/              # Setup guides & support ticket form
│   │   └── api/                   # Tenant-scoped REST API route handlers
│   ├── components/                # BrandLogo, ThemeProvider, ThemeToggle, AppShell, UI primitives
│   └── lib/                       # auth, db, crypto, env, logger, rate-limit, retry, validation, ai/, meta/, billing/
├── .env.example
├── next.config.ts
├── tailwind.config.ts
└── tsconfig.json
```

---

## Local Setup Instructions

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template and add random secrets
cp .env.example .env

# 3. Generate Prisma client, push schema, and seed demo data
npm run db:setup

# 4. Run smoke tests
npm run test:smoke

# 5. Start the development server
npm run dev
```

Visit `http://localhost:3000`.

### Seeded Demo Account
- **Email:** `demo@socialreply.ai`
- **Password:** `DemoPass123!`
- **Workspace:** Velour Botanicals (Demo) — preloaded with Knowledge Base docs, 5 automation rules, DM threads, pending comment approvals, spam examples, and 30 days of analytics.

---

## Meta Developer App Configuration Guide

1. Go to [Meta for Developers](https://developers.facebook.com/) and create a **Business** app.
2. Add the **Instagram Graph API** and **Webhooks** products.
3. Under **Facebook Login / OAuth Settings**, add your redirect URI:
   ```
   https://YOUR_DOMAIN/api/instagram/callback
   ```
4. Configure **Webhooks → Instagram**:
   - Callback URL: `https://YOUR_DOMAIN/api/webhooks/instagram`
   - Verify Token: exact value of `META_WEBHOOK_VERIFY_TOKEN`
   - Subscribe to fields: `comments`, `messages`
5. Request Meta App Review permissions:
   - `instagram_basic`
   - `instagram_manage_comments`
   - `instagram_manage_messages`
   - `pages_show_list`
   - `pages_read_engagement`
   - `pages_manage_metadata`
6. Set environment variables: `META_APP_ID`, `META_APP_SECRET`, `META_WEBHOOK_VERIFY_TOKEN`, `META_GRAPH_VERSION="v21.0"`.

---

## Deployment Guide (Vercel + Managed PostgreSQL)

1. Provision a PostgreSQL database (Supabase, Neon, or Vercel Postgres).
2. Copy the PostgreSQL schema into place:
   ```bash
   cp prisma/schema.postgresql.prisma prisma/schema.prisma
   ```
3. Set production environment variables on Vercel (see `.env.example`):
   - `DATABASE_URL` (PostgreSQL connection string)
   - `SESSION_SECRET` (32+ random bytes)
   - `ENCRYPTION_KEY` (32-byte hex key)
   - `NEXT_PUBLIC_APP_URL`
   - Optional live keys: `OPENAI_API_KEY`, `META_APP_ID`, `META_APP_SECRET`, `META_WEBHOOK_VERIFY_TOKEN`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`.
4. Run migrations during release:
   ```bash
   npx prisma migrate deploy
   ```
5. Build & deploy (`npm run build`).

---

## Features Requiring External Credentials or Meta Approval

| Feature | Status Without Credentials | Required To Enable Live |
| :--- | :--- | :--- |
| Live Instagram OAuth & Profile Sync | Clearly labeled Demo Mode | `META_APP_ID`, `META_APP_SECRET`, Meta App Review |
| Live IG Comment Replies & DMs | Simulated in Demo Mode | Approved `instagram_manage_comments` & `instagram_manage_messages` |
| Live Meta Webhooks | HMAC route active; returns 503 if secret unset | `META_APP_SECRET`, `META_WEBHOOK_VERIFY_TOKEN`, public HTTPS |
| OpenAI LLM Generation | Local Grounded KB Fallback | `OPENAI_API_KEY` |
| Live Stripe Checkout | Demo Mode plan switching | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, Price IDs |
| Transactional Emails (reset / invites) | Dev-mode reset link logged & shown safely | `RESEND_API_KEY` |
| Google OAuth Login | Email/password login active | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |

---

## Security Highlights

- Tenant isolation (`businessId`) derived strictly from verified JWT cookie + active DB membership — never trusted from request payloads.
- AES-256-GCM encryption at rest for OAuth tokens (`src/lib/crypto.ts`).
- Timing-safe HMAC-SHA256 verification for Meta and Stripe webhooks.
- Idempotent webhook deduplication via SHA-256 event hashes and unique external comment/message IDs.
- Prompt-injection sanitization & strict Knowledge Base grounding to prevent hallucinated prices/policies.
- Security response headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`).
- Structured logger with automatic secret/token redaction.
- Rate limiting on registration, login, password reset, and AI playground endpoints.
- Official Meta APIs only — zero scraping, zero password collection.
