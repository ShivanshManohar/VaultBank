using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VaultBank.Api.Common;
using VaultBank.Api.Models.DTOs;
using VaultBank.Api.Services;
using VaultBank.Api.Services.Interfaces;

namespace VaultBank.Api.Controllers;

[Authorize]
[Route("api/[controller]")]
[Route("api/fds")]
public class FixedDepositsController : BaseApiController
{
    private readonly IFixedDepositService _fdService;
    private readonly IdempotencyService _idempotency;

    public FixedDepositsController(IFixedDepositService fdService, IdempotencyService idempotency)
    {
        _fdService = fdService;
        _idempotency = idempotency;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<FixedDepositResponse>>>> GetFixedDeposits(CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        var fds = await _fdService.GetCustomerFDsAsync(customerId, cancellationToken);
        return Ok(ApiResponse<List<FixedDepositResponse>>.Ok(fds));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<ApiResponse<FixedDepositResponse>>> GetFDById(Guid id, CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        var fd = await _fdService.GetFDByIdAsync(id, customerId, cancellationToken);
        if (fd == null)
        {
            return NotFound(ApiResponse<FixedDepositResponse>.Fail("Fixed deposit not found."));
        }
        return Ok(ApiResponse<FixedDepositResponse>.Ok(fd));
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<FixedDepositResponse>>> CreateFixedDeposit(
        [FromBody] CreateFDRequest request,
        [FromHeader(Name = "Idempotency-Key")] string? idempotencyKey,
        CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        const string endpoint = "POST:/api/fds";
        var (found, cached) = await _idempotency.TryGetAsync<FixedDepositResponse>(customerId, idempotencyKey, endpoint, cancellationToken);
        if (found && cached != null)
        {
            return Ok(ApiResponse<FixedDepositResponse>.Ok(cached, "Idempotent replay: Fixed deposit already booked."));
        }

        var fd = await _fdService.CreateFixedDepositAsync(customerId, request, cancellationToken);
        await _idempotency.SaveAsync(customerId, idempotencyKey, endpoint, fd, cancellationToken);
        return Ok(ApiResponse<FixedDepositResponse>.Ok(fd, "Fixed deposit successfully booked and funded."));
    }

    [HttpGet("{id}/premature-preview")]
    public async Task<ActionResult<ApiResponse<PrematureWithdrawalPreviewResponse>>> PreviewPrematureLiquidation(
        Guid id,
        CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        var preview = await _fdService.PreviewPrematureWithdrawalAsync(id, customerId, cancellationToken);
        return Ok(ApiResponse<PrematureWithdrawalPreviewResponse>.Ok(preview));
    }

    [HttpPost("{id}/premature-withdraw")]
    public async Task<ActionResult<ApiResponse<FixedDepositResponse>>> ExecutePrematureLiquidation(
        Guid id,
        [FromHeader(Name = "Idempotency-Key")] string? idempotencyKey,
        CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        string endpoint = $"POST:/api/fds/{id}/premature-withdraw";
        var (found, cached) = await _idempotency.TryGetAsync<FixedDepositResponse>(customerId, idempotencyKey, endpoint, cancellationToken);
        if (found && cached != null)
        {
            return Ok(ApiResponse<FixedDepositResponse>.Ok(cached, "Idempotent replay: Fixed deposit already liquidated."));
        }

        var fd = await _fdService.ExecutePrematureWithdrawalAsync(id, customerId, cancellationToken);
        await _idempotency.SaveAsync(customerId, idempotencyKey, endpoint, fd, cancellationToken);
        return Ok(ApiResponse<FixedDepositResponse>.Ok(fd, "Fixed deposit liquidated prematurely. Net proceeds credited to reserve account."));
    }
}
