# Stage 1: Build & Publish
FROM mcr.microsoft.com/dotnet/sdk:8.0-alpine AS build
WORKDIR /src

COPY VaultBank.sln ./
COPY src/VaultBank.Api/VaultBank.Api.csproj src/VaultBank.Api/
COPY tests/VaultBank.Tests/VaultBank.Tests.csproj tests/VaultBank.Tests/
RUN dotnet restore src/VaultBank.Api/VaultBank.Api.csproj

COPY src/VaultBank.Api/ src/VaultBank.Api/
RUN dotnet publish src/VaultBank.Api/VaultBank.Api.csproj -c Release -o /app/publish --no-restore

# Stage 2: Minimal Non-Root Runtime
FROM mcr.microsoft.com/dotnet/aspnet:8.0-alpine AS runtime
WORKDIR /app

# Create writable data directory for SQLite volume and switch to non-root user
RUN mkdir -p /app/data && chown -R app:app /app
USER app

ENV ASPNETCORE_URLS=http://+:8080
ENV ASPNETCORE_ENVIRONMENT=Production
ENV ConnectionStrings__VaultBankDb="Data Source=/app/data/vaultbank.db"

COPY --from=build --chown=app:app /app/publish ./

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:8080/health/live || exit 1

ENTRYPOINT ["dotnet", "VaultBank.Api.dll"]
