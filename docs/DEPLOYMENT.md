# VaultBank Deployment & Infrastructure Guide

This document describes how VaultBank transitions from local SQLite development to containerized Docker Compose, Kubernetes/Helm, and AWS EKS + private RDS SQL Server.

## 1. Containerized Deployment (Docker & Docker Compose)

Both runtime images follow least-privilege container practices:
- **Multi-stage builds** keep SDKs (`dotnet/sdk:8.0-alpine`, `node:20-alpine`) out of final runtime images.
- **Non-root execution** (`USER app` for `.NET 8`, `nginxinc/nginx-unprivileged` UID `101` for frontend).
- **Zero baked secrets**: All sensitive keys (`JWT__Key`, `Gemini__ApiKey`, `ConnectionStrings__VaultBankDb`) are injected strictly at runtime.

```bash
cp .env.example .env
# Edit .env and set a 32+ character JWT_KEY
docker compose up --build -d
```

## 2. Kubernetes & Helm (`infra/helm/vaultbank/`)

The Helm chart configures:
- Separate Deployments (`vaultbank-api`, `vaultbank-web`) with `runAsNonRoot: true` and `allowPrivilegeEscalation: false`.
- **Liveness probe**: `GET /health/live` (process responsiveness).
- **Readiness probe**: `GET /health/ready` (verifies `VaultBankDbContext.Database.CanConnectAsync()` before routing traffic).
- `ConfigMap` for non-sensitive environment config and `existingSecretName: vaultbank-secrets` for sensitive credentials.
- `Ingress` routing `/api/*` to the backend service and `/` to the static web frontend.

Example secret creation & install:
```bash
kubectl create secret generic vaultbank-secrets \
  --from-literal=ConnectionStrings__VaultBankDb="<SQL_SERVER_CONN_STRING>" \
  --from-literal=JWT__Key="<STRONG_32_CHAR_KEY>" \
  --from-literal=Gemini__ApiKey="<OPTIONAL_GEMINI_KEY>"

helm upgrade --install vaultbank ./infra/helm/vaultbank
```

## 3. AWS Architecture (`infra/terraform/`)

The Terraform blueprint provisions:
- **VPC with Public & Private Subnets**: EKS ingress lives in public/app layers while `aws_db_instance.sqlserver` (`publicly_accessible = false`, encrypted storage) resides strictly in private subnets.
- **Least-Privilege Security Groups**: SQL Server port `1433` accepts traffic solely from `aws_security_group.eks_nodes`.
- **IAM Role**: Control-plane permissions via `aws_iam_role.eks_cluster` instead of static access keys.
- **Cost Guardrails**: `aws_budgets_budget.monthly_cost` triggers an email alert at 80% of monthly budget threshold, with uniform `Project/Environment/ManagedBy` default tags.

## 4. CI/CD Pipeline (`.github/workflows/ci-cd.yml`)

Every push or pull request to `main` executes:
1. `backend-build-and-test`: `.NET 8` Release compile + all xUnit tests.
2. `frontend-build`: TypeScript type check (`tsc`) + Vite bundle build.
3. `container-verification`: Validates both `backend/Dockerfile` and `frontend/Dockerfile` build cleanly.
