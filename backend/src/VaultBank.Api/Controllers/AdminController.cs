using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VaultBank.Api.BackgroundJobs;
using VaultBank.Api.Common;
using VaultBank.Api.Data;
using VaultBank.Api.Models.Entities;

namespace VaultBank.Api.Controllers;

[Authorize(Roles = "Admin")]
[Route("api/[controller]")]
public class AdminController : ControllerBase
{
    private readonly VaultBankDbContext _context;

    public AdminController(VaultBankDbContext context)
    {
        _context = context;
    }

    [HttpGet("overview")]
    public async Task<ActionResult<ApiResponse<object>>> GetBankOverview(CancellationToken cancellationToken)
    {
        var totalCustomers = await _context.Customers.AsNoTracking().CountAsync(cancellationToken);
        var accounts = await _context.SavingsAccounts.AsNoTracking().ToListAsync(cancellationToken);
        var activeFDs = await _context.FixedDeposits
            .AsNoTracking()
            .Where(f => f.Status == "Active")
            .ToListAsync(cancellationToken);

        var totalSavingsAccounts = accounts.Count;
        var totalSavingsLiabilities = accounts.Sum(a => a.Balance);
        var totalActiveFDs = activeFDs.Count;
        var totalFDPrincipal = activeFDs.Sum(f => f.PrincipalAmount);
        var totalProjectedMaturity = activeFDs.Sum(f => f.ExpectedMaturityAmount);

        var overview = new
        {
            totalCustomers,
            totalSavingsAccounts,
            totalSavingsLiabilities,
            totalActiveFDs,
            totalFDPrincipal,
            totalProjectedMaturity,
            bankReserveRatio = "14.8%"
        };

        return Ok(ApiResponse<object>.Ok(overview));
    }

    [HttpGet("customers")]
    public async Task<ActionResult<ApiResponse<object>>> GetAllCustomers(CancellationToken cancellationToken)
    {
        var rawCustomers = await _context.Customers
            .AsNoTracking()
            .Include(c => c.SavingsAccounts)
            .Include(c => c.FixedDeposits)
            .ToListAsync(cancellationToken);

        var customers = rawCustomers
            .Select(c => new
            {
                c.Id,
                c.CustomerNumber,
                c.FullName,
                c.Email,
                c.PhoneNumber,
                c.KYCStatus,
                TotalSavings = c.SavingsAccounts.Sum(a => a.Balance),
                TotalFDPrincipal = c.FixedDeposits.Where(f => f.Status == "Active").Sum(f => f.PrincipalAmount),
                AccountCount = c.SavingsAccounts.Count,
                ActiveFDCount = c.FixedDeposits.Count(f => f.Status == "Active"),
                c.CreatedAt
            })
            .ToList();

        return Ok(ApiResponse<object>.Ok(customers));
    }

    [HttpGet("policies")]
    public async Task<ActionResult<ApiResponse<List<BankPolicy>>>> GetPolicies(CancellationToken cancellationToken)
    {
        var policies = await _context.BankPolicies.AsNoTracking().ToListAsync(cancellationToken);
        return Ok(ApiResponse<List<BankPolicy>>.Ok(policies));
    }

    [HttpPut("policies/{key}")]
    public async Task<ActionResult<ApiResponse<BankPolicy>>> UpdatePolicy(
        string key,
        [FromBody] UpdatePolicyRequest request,
        CancellationToken cancellationToken)
    {
        var policy = await _context.BankPolicies.FirstOrDefaultAsync(p => p.PolicyKey == key, cancellationToken);
        if (policy == null)
        {
            return NotFound(ApiResponse<BankPolicy>.Fail("Policy not found."));
        }

        if (!decimal.TryParse(request.Value, out var numericVal) || numericVal < 0 || numericVal > 50000000)
        {
            return BadRequest(ApiResponse<BankPolicy>.Fail("Invalid policy numeric value."));
        }

        policy.PolicyValue = request.Value;
        policy.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);

        return Ok(ApiResponse<BankPolicy>.Ok(policy, "Bank policy updated successfully."));
    }

    [HttpPost("processing/settle-maturities")]
    public async Task<ActionResult<ApiResponse<object>>> TriggerMaturityBatch()
    {
        int settledCount = await InterestAccrualBackgroundService.ProcessMaturitiesAsync(_context, triggerType: "ManualAdmin");
        return Ok(ApiResponse<object>.Ok(new { settledContracts = settledCount }, $"Batch completed. {settledCount} matured contracts processed."));
    }

    [HttpGet("logs")]
    public async Task<ActionResult<ApiResponse<List<ProcessingLog>>>> GetProcessingLogs(CancellationToken cancellationToken)
    {
        var logs = await _context.ProcessingLogs
            .AsNoTracking()
            .OrderByDescending(l => l.ExecutedAt)
            .Take(25)
            .ToListAsync(cancellationToken);

        return Ok(ApiResponse<List<ProcessingLog>>.Ok(logs));
    }
}

public class UpdatePolicyRequest
{
    public string Value { get; set; } = string.Empty;
}
