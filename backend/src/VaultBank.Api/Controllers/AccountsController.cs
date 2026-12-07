using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VaultBank.Api.Common;
using VaultBank.Api.Models.DTOs;
using VaultBank.Api.Services;
using VaultBank.Api.Services.Interfaces;

namespace VaultBank.Api.Controllers;

[Authorize]
[Route("api/[controller]")]
public class AccountsController : BaseApiController
{
    private readonly IBankingService _bankingService;
    private readonly IdempotencyService _idempotency;

    public AccountsController(IBankingService bankingService, IdempotencyService idempotency)
    {
        _bankingService = bankingService;
        _idempotency = idempotency;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<SavingsAccountResponse>>>> GetAccounts(CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        var accounts = await _bankingService.GetCustomerAccountsAsync(customerId, cancellationToken);
        return Ok(ApiResponse<List<SavingsAccountResponse>>.Ok(accounts));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<ApiResponse<SavingsAccountResponse>>> GetAccountById(Guid id, CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        var account = await _bankingService.GetAccountByIdAsync(id, customerId, cancellationToken);
        if (account == null)
        {
            return NotFound(ApiResponse<SavingsAccountResponse>.Fail("Account not found."));
        }
        return Ok(ApiResponse<SavingsAccountResponse>.Ok(account));
    }

    [HttpPost("{id}/deposit")]
    public async Task<ActionResult<ApiResponse<TransactionResponse>>> Deposit(
        Guid id,
        [FromBody] DepositRequest request,
        [FromHeader(Name = "Idempotency-Key")] string? idempotencyKey,
        CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        string endpoint = $"POST:/api/accounts/{id}/deposit";
        var (found, cached) = await _idempotency.TryGetAsync<TransactionResponse>(customerId, idempotencyKey, endpoint, cancellationToken);
        if (found && cached != null)
        {
            return Ok(ApiResponse<TransactionResponse>.Ok(cached, "Idempotent replay: deposit already recorded."));
        }

        var txn = await _bankingService.DepositAsync(id, customerId, request, cancellationToken);
        await _idempotency.SaveAsync(customerId, idempotencyKey, endpoint, txn, cancellationToken);
        return Ok(ApiResponse<TransactionResponse>.Ok(txn, "Simulated deposit credited successfully."));
    }

    [HttpPost("{id}/withdraw")]
    public async Task<ActionResult<ApiResponse<TransactionResponse>>> Withdraw(
        Guid id,
        [FromBody] WithdrawalRequest request,
        [FromHeader(Name = "Idempotency-Key")] string? idempotencyKey,
        CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        string endpoint = $"POST:/api/accounts/{id}/withdraw";
        var (found, cached) = await _idempotency.TryGetAsync<TransactionResponse>(customerId, idempotencyKey, endpoint, cancellationToken);
        if (found && cached != null)
        {
            return Ok(ApiResponse<TransactionResponse>.Ok(cached, "Idempotent replay: withdrawal already recorded."));
        }

        var txn = await _bankingService.WithdrawAsync(id, customerId, request, cancellationToken);
        await _idempotency.SaveAsync(customerId, idempotencyKey, endpoint, txn, cancellationToken);
        return Ok(ApiResponse<TransactionResponse>.Ok(txn, "Simulated withdrawal processed successfully."));
    }

    [HttpGet("{id}/transactions")]
    public async Task<ActionResult<ApiResponse<List<TransactionResponse>>>> GetTransactions(
        Guid id,
        [FromQuery] int limit = 50,
        [FromQuery] string? category = null,
        CancellationToken cancellationToken = default)
    {
        var customerId = GetAuthenticatedCustomerId();
        var txns = await _bankingService.GetAccountTransactionsAsync(id, customerId, limit, category, cancellationToken);
        return Ok(ApiResponse<List<TransactionResponse>>.Ok(txns));
    }
}
