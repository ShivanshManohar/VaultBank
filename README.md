# VaultBank
### AI-Powered Digital Banking & Personal Wealth Intelligence Platform

> *"Beyond Banking. Into Wealth Intelligence."*

VaultBank is an educational digital banking and personal wealth intelligence platform built with **ASP.NET Core 8**, **Entity Framework Core**, **React 18 + TypeScript**, **Google Gemini + Policy RAG**, **xUnit**, **Docker**, **Helm/Kubernetes**, and **AWS Terraform**.

---

## 1. Quick Start (Run Locally in Under 3 Minutes)

### Option A: Local Development (.NET 8 + Vite)

1. **Start the Backend API (`http://localhost:5000`):**
   ```bash
   cd backend
   dotnet restore
   dotnet run --project src/VaultBank.Api
   ```
   The SQLite database (`vaultbank.db`) initializes and seeds automatically on startup.
   - Swagger UI: `http://localhost:5000/swagger`
   - Health Checks: `http://localhost:5000/health/live`, `http://localhost:5000/health/ready`

2. **Start the Frontend (`http://localhost:5173`):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Vite proxies `/api/*` directly to `http://localhost:5000`. If the backend is stopped, the frontend gracefully switches to an interactive **Sandbox** mode (notice the `Live API` / `Sandbox` indicator in the top bar).

3. **Demo Accounts (Real JWT Authentication):**
   - **Client:** `alex.morgan` / `Vault@2026!`
   - **Admin:** `marcus.admin` / `VaultAdmin@2026!`

### Option B: Docker Compose (Production Containers)

```bash
cp .env.example .env
docker compose up --build
```
- Web UI: `http://localhost:8080`
- API Health: `http://localhost:5000/health/ready`

---

## 2. Environment Variables

| Variable | Purpose | Required in Prod |
|---|---|---|
| `JWT__Key` | HMAC-SHA256 signing secret (minimum 32 chars) | Yes |
| `JWT__Issuer` | Expected JWT issuer (`VaultBank`) | Yes |
| `JWT__Audience` | Expected JWT audience (`VaultBankClients`) | Yes |
| `DatabaseProvider` | `Sqlite` (local/dev) or `SqlServer` (AWS RDS / prod) | Yes |
| `ConnectionStrings__VaultBankDb` | EF Core database connection string | Yes |
| `Gemini__ApiKey` | Google Gemini API key (server-side only; optional) | No (falls back to grounded RAG engine) |
| `Gemini__Model` | Gemini model ID (default: `gemini-2.0-flash-lite`) | No |
| `Cors__AllowedOrigins__0` | Explicit browser origin allowlist | Yes |

---

## 3. Documentation Index

- [Requirements & Domain Invariants](./docs/REQUIREMENTS.md)
- [System Architecture & Clean Abstractions](./docs/ARCHITECTURE.md)
- [Technical Architecture Decisions (ADRs)](./docs/TECHNICAL-DECISIONS.md)
- [Relational Database Design & SQL](./docs/DATABASE-DESIGN.md)
- [RESTful API Specifications](./docs/API-DOCUMENTATION.md)
- [VAULT AI & Policy RAG Architecture](./docs/AI-ARCHITECTURE.md)
- [Deployment Guide (Docker, Helm/K8s, AWS Terraform, CI/CD)](./docs/DEPLOYMENT.md)
- [Demo Guide & Evaluator Walkthrough](./docs/DEMO-GUIDE.md)

---

## 4. Engineering Architecture & Capstone Capabilities

### A. Banking Core & Financial Correctness
- **Exact Decimal Arithmetic (`InterestCalculationEngine`):** Quarterly/monthly/annual compound interest $A = P(1 + r/n)^{nt}$ using C# `decimal`.
- **Optimistic Concurrency & Idempotency:** `[ConcurrencyCheck]` `ConcurrencyStamp` tokens on `SavingsAccount` and `FixedDeposit`, plus persistent `Idempotency-Key` protection on deposits, withdrawals, FD booking, premature liquidation, and goal mutations.
- **Virtual Goal Earmarks:** Goal allocations reserve `AvailableBalance` without mutating actual ledger `Balance` or fabricating transactions. Supports both **Allocate** and **Release**.
- **Audited Statement Export:** Client-side CSV export of any savings account ledger and RFC-5545 `.ics` calendar exports alongside Google Calendar links.

### B. Wealth Simulators & Intelligence
- **FD Growth Simulator:** Interactive projection curves (1–15 years) with real calendar dates and milestone tables.
- **What-If Comparison:** Superimposed multi-curve SVG comparison across 2Y, 3Y, and 5Y lock-in horizons with adjustable principal.
- **FD Ladder Builder:** Automated annual tranche partitioning for staggered liquidity.
- **Intelligence Hub & Wealth Journal:** Category spending breakdown, RBI macro indicators, and monthly historical snapshots.

### C. VAULT AI + Role-Filtered Policy RAG
- **Policy RAG (`PolicyRagService`):** Retrieves cited VaultBank rules (`VB-POL-01` .. `VB-POL-06`, `VB-ADM-01`) with **role-based access control enforced prior to retrieval** (customers never retrieve admin treasury documents).
- **Guardrails & Security:** Prompt-injection detection, zero PII/secret leakage in logs, read-only enforcement, XSS-safe React inline rendering (no `dangerouslySetInnerHTML`), and rate limiting.
- **Multi-Turn Memory & Resilience:** Carries up to 10 turns of conversation context, retries transient Gemini `429`/`5xx` failures with backoff, and degrades cleanly to the grounded offline RAG engine.

### D. DevOps, Observability & Cloud Readiness
- **Middleware & Probes:** `X-Correlation-Id` request/log tracing, security response headers, `/health/live` & `/health/ready` endpoints, and RFC ProblemDetails handling.
- **Containers & Orchestration:** Non-root multi-stage `backend/Dockerfile` & `frontend/Dockerfile`, `docker-compose.yml`, Helm chart (`infra/helm/vaultbank/`), AWS EKS + private RDS Terraform (`infra/terraform/`), and GitHub Actions CI/CD (`.github/workflows/ci-cd.yml`).

---

## 5. Verification Commands

```bash
# Backend build & xUnit test suite (14 tests)
dotnet build backend/VaultBank.sln -c Release
dotnet test backend/VaultBank.sln -c Release --no-build --verbosity normal

# Frontend TypeScript check & Vite production bundle
cd frontend
npm run build
```

---

## 6. Project Disclaimer

VaultBank is an educational digital banking and wealth intelligence simulation developed for learning and demonstration purposes. It does not process real financial transactions, hold actual deposits, or represent a licensed financial institution.
