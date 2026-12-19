# VaultBank

> *"Beyond Banking. Into Wealth Intelligence."*

**Live Deployed Demo:** [https://vaultbank-sage.vercel.app/](https://vaultbank-sage.vercel.app/)

VaultBank is my full-stack capstone project exploring how digital banking and personal wealth planning fit together when built on strict financial accounting rules rather than generic CRUD forms.

Instead of treating savings, fixed deposits, goals, and AI advice as disconnected screens, I wanted one cohesive system built with **ASP.NET Core 8**, **Entity Framework Core**, **React 18 + TypeScript**, **Google Gemini + Policy RAG**, **xUnit**, **Docker**, **Helm/Kubernetes**, and **AWS Terraform**.

---
![Screenshot](01-dashboard.jpg)

## 1. Try the Live Demo

You can open the deployed application directly here without setting anything up locally:

- **Live Web App (Vercel):** [https://vaultbank-sage.vercel.app/](https://vaultbank-sage.vercel.app/)
- The hosted frontend runs out of the box in interactive **Sandbox** mode (notice the `Sandbox` indicator in the top bar) so anyone reviewing the UI can immediately test deposits, withdrawals, FD compound curves, virtual goal earmarks, CSV/ICS exports, light/dark themes, and VAULT AI policy citations.
- To evaluate with the live `.NET 8` API + database persistence, follow the Quick Start steps below.

---

## 2. How This Project Came Together (The Story & Features)

When I started planning VaultBank, most banking apps stopped at basic deposit/withdrawal forms. I kept asking four questions any real saver actually cares about: *How much money do I have? Where is it locked or reserved? How is it growing by exact calendar dates? And what should I pay attention to next?* Answering those four questions shaped every part of the build:

1. **Starting with an Honest Banking Core (`decimal` + Invariants)**  
   Floating-point math (`double`) silently drifts on multi-year interest compounding, so I wrote a dedicated `InterestCalculationEngine` strictly in C# `decimal` ($A = P(1 + r/n)^{nt}$). From there I realized a second trap: if a user double-clicks "Deposit" or retries a slow request, a naive API credits the balance twice. That led me to add `Idempotency-Key` request deduplication (`IdempotencyRecord`) and optimistic `[ConcurrencyCheck]` tokens (`ConcurrencyStamp`) on accounts and fixed deposits.

2. **Solving the "Fake Transaction" Problem with Virtual Goal Earmarks**  
   Early on, I thought about modelling savings goals (like an Emergency Fund) by transferring money into sub-accounts. The flaw was obvious: transferring money internally makes transaction logs noisy and inflates deposit/withdrawal totals. Instead, I designed goals as **virtual earmarks** against an account's `AvailableBalance`—reserving funds from accidental spending or FD booking while keeping actual ledger `Balance` untouched, with a one-click **Release** flow when plans change.

3. **Turning Static Calculators into Decision Tools**  
   Rather than showing a single maturity number, I wanted users to see *when* capital grows. That turned into the **FD Growth Simulator** (with real calendar dates on the trajectory table, Google Calendar links, and downloadable `.ics` files), a **What-If Comparison** screen overlaying 2-year, 3-year, and 5-year compounding curves, and an **FD Ladder Builder** that splits a lump sum across annual maturities so liquidity opens up every year without paying premature closure penalties.

4. **Fixing VAULT AI with Grounded Policy RAG & Guardrails**  
   My first AI chat prototype was fragile—it forgot earlier messages in the conversation and risked returning generic responses. To make it genuinely trustworthy, I added multi-turn conversation history, strict read-only portfolio summaries, XSS-safe React rendering (removing `dangerouslySetInnerHTML`), prompt-injection guardrails, and a lightweight **Role-Filtered Policy RAG service** (`PolicyRagService`). Now when someone asks about premature withdrawal penalties or goal earmarks, VAULT AI retrieves and cites the exact VaultBank policy section (`VB-POL-01` .. `VB-POL-06`), while blocking customer sessions from ever seeing internal admin documents (`VB-ADM-01`).

5. **Polishing the Interface & Making It Production-Ready**  
   After switching between dark and light themes during testing, several inset cards and buttons lost contrast in light mode, so I reworked the surface palette into a crisp off-white canvas (`#F6F7F9`), pure `#FFFFFF` cards, slate inset panels, and accessible bronze-gold accents alongside a server-synced world clock bar (`/api/time`). Finally, I added correlation-ID logging, Kubernetes liveness/readiness probes, non-root Dockerfiles, a Helm chart, AWS VPC/EKS/private-RDS Terraform configs, and a GitHub Actions pipeline so the project is genuinely deployable.

---

## 3. Quick Start (Run Locally in Under 3 Minutes)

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
   Vite proxies `/api/*` directly to `http://localhost:5000`, switching the top-bar badge from `Sandbox` to `Live API`.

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

## 4. Environment Variables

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
| `VITE_API_BASE_URL` | Optional frontend env var pointing Vercel to a hosted `.NET 8` API URL | No (defaults to `/api` / Sandbox) |

---

## 5. Documentation Index

- [Requirements & Domain Invariants](./docs/REQUIREMENTS.md)
- [System Architecture & Clean Abstractions](./docs/ARCHITECTURE.md)
- [Technical Architecture Decisions (ADRs)](./docs/TECHNICAL-DECISIONS.md)
- [Relational Database Design & SQL](./docs/DATABASE-DESIGN.md)
- [RESTful API Specifications](./docs/API-DOCUMENTATION.md)
- [VAULT AI & Policy RAG Architecture](./docs/AI-ARCHITECTURE.md)
- [Deployment Guide (Docker, Helm/K8s, AWS Terraform, CI/CD)](./docs/DEPLOYMENT.md)
- [Demo Guide & Evaluator Walkthrough](./docs/DEMO-GUIDE.md)

---

## 6. Engineering Architecture & Capstone Capabilities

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
- **Containers & Orchestration:** Non-root multi-stage `backend/Dockerfile` & `frontend/Dockerfile`, `docker-compose.yml`, `vercel.json`, Helm chart (`infra/helm/vaultbank/`), AWS EKS + private RDS Terraform (`infra/terraform/`), and GitHub Actions CI/CD (`.github/workflows/ci-cd.yml`).

---

## 7. Verification Commands

```bash
# Backend build & xUnit test suite (14 tests)
dotnet build backend/VaultBank.sln -c Release
dotnet test backend/VaultBank.sln -c Release --no-build --verbosity normal

# Frontend TypeScript check & Vite production bundle
cd frontend
npm run build
```

---

## 8. Project Disclaimer

VaultBank is an educational digital banking and wealth intelligence simulation developed for learning and demonstration purposes. It does not process real financial transactions, hold actual deposits, or represent a licensed financial institution.
