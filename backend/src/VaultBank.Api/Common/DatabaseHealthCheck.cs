using Microsoft.Extensions.Diagnostics.HealthChecks;
using VaultBank.Api.Data;

namespace VaultBank.Api.Common;

public class DatabaseHealthCheck : IHealthCheck
{
    private readonly VaultBankDbContext _dbContext;

    public DatabaseHealthCheck(VaultBankDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            bool canConnect = await _dbContext.Database.CanConnectAsync(cancellationToken);
            return canConnect
                ? HealthCheckResult.Healthy("Database connection verified.")
                : HealthCheckResult.Unhealthy("Database unreachable.");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("Database health check failed.", ex);
        }
    }
}
