using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VaultBank.Api.Common;
using VaultBank.Api.Models.DTOs;
using VaultBank.Api.Services;
using VaultBank.Api.Services.Interfaces;

namespace VaultBank.Api.Controllers;

[Authorize]
[Route("api/[controller]")]
public class IntelligenceController : BaseApiController
{
    private readonly IFinancialIntelligenceService _intelligenceService;
    private readonly IExternalFinancialDataService _externalDataService;

    public IntelligenceController(
        IFinancialIntelligenceService intelligenceService,
        IExternalFinancialDataService externalDataService)
    {
        _intelligenceService = intelligenceService;
        _externalDataService = externalDataService;
    }

    [HttpGet("overview")]
    public async Task<ActionResult<ApiResponse<FinancialOverviewResponse>>> GetOverview(CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        var overview = await _intelligenceService.GetOverviewAsync(customerId, cancellationToken);
        return Ok(ApiResponse<FinancialOverviewResponse>.Ok(overview));
    }

    [HttpGet("monthly-pulse")]
    public async Task<ActionResult<ApiResponse<MonthlyPulseResponse>>> GetMonthlyPulse(CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        var pulse = await _intelligenceService.GetMonthlyPulseAsync(customerId, cancellationToken);
        return Ok(ApiResponse<MonthlyPulseResponse>.Ok(pulse));
    }

    [HttpGet("spending")]
    public async Task<ActionResult<ApiResponse<List<CategorySpendingResponse>>>> GetSpendingBreakdown(CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        var spending = await _intelligenceService.GetSpendingBreakdownAsync(customerId, cancellationToken);
        return Ok(ApiResponse<List<CategorySpendingResponse>>.Ok(spending));
    }

    [HttpGet("alerts")]
    public async Task<ActionResult<ApiResponse<List<FinancialAlertResponse>>>> GetAlerts(CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        var alerts = await _intelligenceService.GetAlertsAsync(customerId, cancellationToken);
        return Ok(ApiResponse<List<FinancialAlertResponse>>.Ok(alerts));
    }

    [HttpGet("journal")]
    public async Task<ActionResult<ApiResponse<List<WealthJournalSnapshotResponse>>>> GetJournal(CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        var journal = await _intelligenceService.GetJournalAsync(customerId, cancellationToken);
        return Ok(ApiResponse<List<WealthJournalSnapshotResponse>>.Ok(journal));
    }

    [AllowAnonymous]
    [HttpGet("macro-indicators")]
    public async Task<ActionResult<ApiResponse<MacroIndicatorsDto>>> GetMacroIndicators(CancellationToken cancellationToken)
    {
        var indicators = await _externalDataService.GetMacroIndicatorsAsync(cancellationToken);
        return Ok(ApiResponse<MacroIndicatorsDto>.Ok(indicators));
    }
}
