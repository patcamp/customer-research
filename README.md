# Customer Research Cockpit

Multi-tenant customer research SaaS with:

- Company login and private dashboard
- Survey builder and public survey links
- Response storage and analytics
- AI clustering with evidence-backed insights
- Grounded AI chat + research engine with citations

The original feedback clustering engine remains in place and now also processes open-ended survey answers.

## Stack

- Next.js + TypeScript
- Tailwind CSS
- PostgreSQL + Prisma
- tRPC for typed internal dashboard APIs
- Auth.js (credentials)
- Optional hosted LLM API for grounded answer generation
- Background jobs via DB-backed queue runner (`ProcessingJob`)

## Step-by-Step Setup

1. Install dependencies

```bash
npm install
```

2. Create environment file

```bash
cp .env.example .env
```

3. Create and set up Postgres

```bash
sudo -u postgres psql
```

```sql
CREATE ROLE customer_research_user WITH LOGIN PASSWORD 'customer_research_pass';
CREATE DATABASE customer_research OWNER customer_research_user;
GRANT ALL PRIVILEGES ON DATABASE customer_research TO customer_research_user;
\q
```

4. Set env values in `.env`

```env
DATABASE_URL="postgresql://customer_research_user:customer_research_pass@localhost:5432/customer_research?schema=public"
NEXTAUTH_SECRET="replace-with-a-long-random-string"
NEXTAUTH_URL="http://localhost:3000"
OPENAI_API_KEY=""
OPENAI_CHAT_MODEL="gpt-4.1-mini"
```

`OPENAI_API_KEY` is optional. If omitted, the assistant still works in grounded fallback mode.

5. Generate Prisma client and run migrations

```bash
npm run prisma:generate
npm run prisma:migrate -- --name init
```

If you already had the app running before the AI update, run an additional migration for AI models:

```bash
npm run prisma:migrate -- --name ai_chat_research_engine
```

If you hit `P3014` (shadow DB permission), grant `CREATEDB` to your app role:

```bash
sudo -u postgres psql
ALTER ROLE customer_research_user CREATEDB;
\q
```

6. Seed demo company/user

```bash
npm run seed
```

Seeded login:

- Email: `admin@demo.com`
- Password: `demo1234`

If login returns `401`, run:

```bash
npm run seed
```

Then restart the dev server and verify `NEXTAUTH_URL` matches the exact port shown by `npm run dev`.

7. Start app

```bash
npm run dev
```

App URL: `http://localhost:3000`

8. Optional worker (batch processing)

```bash
npm run worker
```

## Development Test Data

Option 1: Backend script (recommended)

```bash
npm run seed:dev
```

This creates:

- Demo company user (`admin@demo.com` / `demo1234`)
- 2 published surveys
- Survey responses and answer records
- Additional feedback items from mixed sources
- Clustered AI themes (runs clustering job automatically)

Option 2: SQL-only inserts

```bash
psql "$DATABASE_URL" -f scripts/dev_seed.sql
npm run worker
```

The SQL path inserts extra feedback rows for quick testing and then `worker` recalculates clusters.

## Main Routes

Private company app:

- `/` dashboard
- `/surveys` survey list
- `/surveys/new` survey builder
- `/surveys/[id]/edit` survey editor + publish
- `/responses` raw response explorer
- `/insights` AI insight cards
- `/assistant` AI chat + research assistant
- `/clusters` cluster review
- `/ingest` legacy ingestion for CSV/transcript
- `/search` feedback search
- `/exports` markdown brief export

Public respondent app:

- `/s/[publicId]` no-login survey page

## End-to-End Flow

1. Sign in as company user.
2. Create a survey in `/surveys/new`.
3. Publish it from `/surveys/[id]/edit`.
4. Share the public link `/s/{publicId}`.
5. Submit responses as a respondent.
6. Review results in `/responses`, `/insights`, and `/clusters`.

## AI Chat + Research Engine

The AI layer is retrieval-grounded and company-scoped:

1. User asks a question in `/assistant`.
2. Query is embedded and matched against company feedback, clusters, and insights.
3. Context is assembled into a grounded prompt.
4. Answer is generated with citations and evidence.
5. Retrieval traces, prompt version, latency, and metadata are stored for auditability.

Key AI entities now include:

- `ChatSession`
- `ChatMessage`
- `RetrievalTrace`
- `PromptVersion`
- `EvalEvent`

Guardrails:

- Answers are based on company data and retrieved context.
- Evidence citations are attached to assistant responses.
- If strong evidence is missing, the assistant says so instead of guessing.

## Data Model

Core multi-tenant entities:

- `Company`
- `User`
- `Survey`
- `SurveyQuestion`
- `SurveyResponse`
- `SurveyAnswer`
- `FeedbackItem`
- `Cluster`
- `Insight`
- `ExportJob`
- `ProcessingJob`

See [schema.prisma](/home/patrickcampfield/Desktop/Projects/customer-research/prisma/schema.prisma).
