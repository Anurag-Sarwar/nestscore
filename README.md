# NestScore

Collaborative flat-hunting, objective multi-criteria ranking, commute intelligence, and AI lease red-flag analysis—built as a full-stack TypeScript monorepo.

## Core Engineering Pillars

- **Multi-Tenant Auth & RBAC:** Short-lived JWT access tokens (stored in memory) + `HttpOnly` refresh cookies with atomic token rotation in PostgreSQL, group-scoped `OWNER`/`MEMBER` authorization, rate limiting, and RFC 7807 `ProblemDetails` errors.
- **Objective Ranking Engine (Strategy Pattern):** Swappable OOP ranking strategies (`TopsisStrategy` and `WeightedSumStrategy`) backed by `RankingStrategyFactory` to score shortlisted flats objectively across weighted criteria.
- **Redis-Cached Commute Matrix:** Evaluates flat-to-destination travel times concurrently with 4-decimal coordinate quantization and 24-hour Upstash Redis TTL caching, exposing live cache hit/miss telemetry.
- **AI Lease Red-Flag Analyzer:** Analyzes rental agreements using Google Gemini (`gemini-2.5-flash`) with an automatic deterministic Indian residential lease fallback engine, overlapping RAG text chunking, and atomic `prisma.$transaction` persistence.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend (`apps/web`)** | React 19, TypeScript, Vite 8, Tailwind CSS v4 |
| **Backend (`apps/api`)** | Node.js 24, Express 5, TypeScript, Prisma 7, Zod, Pino |
| **Data & Caching** | Neon PostgreSQL (`pgvector`), Upstash Redis (`ioredis`) |
| **Testing & CI/CD** | Jest, `@swc/jest`, Supertest, GitHub Actions, Render, Vercel |

## Monorepo Structure

```text
nestscore/
├── .github/workflows/ci.yml   # Automated typecheck, build & unit test CI
├── render.yaml                # Render API deployment blueprint
└── apps/
    ├── api/                   # Express 5 + Prisma 7 backend (@nestscore/api)
    └── web/                   # React 19 + Vite + Tailwind frontend (@nestscore/web)