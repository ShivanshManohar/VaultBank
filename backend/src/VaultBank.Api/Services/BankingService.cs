using Microsoft.EntityFrameworkCore;
using VaultBank.Api.Data;
using VaultBank.Api.Models.DTOs;
using VaultBank.Api.Models.Entities;
using VaultBank.Api.Services.Interfaces;

namespace VaultBank.Api.Services;

public class BankingService : IBankingService
{
    private readonly VaultBankDbContext _context;

    public BankingService(VaultBankDbContext context)
    {
        _context = context;
    }

    public async Task<List<SavingsAccountResponse>> GetCustomerAccountsAsync(
        Guid customerId,
        CancellationToken cancellationToken = default)
    {
        var accounts = await _context.SavingsAccounts
            .AsNoTracking()
            .Where(a => a.CustomerId == customerId && a.Status == "Active")
            .ToListAsync(cancellationToken);

        return accounts
            .OrderByDescending(a => a.Balance)
            .Select(MapAccountToDto)
            .ToList();
    }

    public async Task<SavingsAccountResponse?> GetAccountByIdAsync(
        Guid accountId,
        Guid customerId,
        CancellationToken cancellationToken = default)
    {
        var account = await _context.SavingsAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == accountId && a.CustomerId == customerId, cancellationToken);

        return account == null ? null : MapAccountToDto(account);
    }

    public async Task<TransactionResponse> DepositAsync(
        Guid accountId,
        Guid customerId,
        DepositRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.Amount <= 0)
        {
            throw new InvalidOperationException("Deposit amount must be strictly greater than zero.");
        }

        using var dbTransaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        var account = await _context.SavingsAccounts
            .FirstOrDefaultAsync(a => a.Id == accountId && a.CustomerId == customerId, cancellationToken);

        if (account == null)
        {
            throw new InvalidOperationException("Savings account not found or access unauthorized.");
        }

        account.Balance += request.Amount;
        account.AvailableBalance += request.Amount;
        account.UpdatedAt = DateTime.UtcNow;
        account.ConcurrencyStamp = Guid.NewGuid();

        var txn = new Transaction
        {
            AccountId = account.Id,
            TransactionReference = "TXN-" + DateTime.UtcNow.ToString("yyyyMMddHHmmss") + "-" + Guid.NewGuid().ToString()[..6].ToUpper(),
            Type = "Deposit",
            Amount = request.Amount,
            BalanceAfter = account.Balance,
            Category = string.IsNullOrWhiteSpace(request.Category) ? "Deposit" : request.Category,
            Description = request.Description,
            TransactionDate = DateTime.UtcNow,
            Status = "Completed"
        };

        _context.Transactions.Add(txn);
        await _context.SaveChangesAsync(cancellationToken);
        await dbTransaction.CommitAsync(cancellationToken);

        return MapTransactionToDto(txn);
    }

    public async Task<TransactionResponse> WithdrawAsync(
        Guid accountId,
        Guid customerId,
        WithdrawalRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.Amount <= 0)
        {
            throw new InvalidOperationException("Withdrawal amount must be strictly greater than zero.");
        }

        using var dbTransaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        var account = await _context.SavingsAccounts
            .FirstOrDefaultAsync(a => a.Id == accountId && a.CustomerId == customerId, cancellationToken);

        if (account == null)
        {
            throw new InvalidOperationException("Savings account not found or access unauthorized.");
        }

        if (account.AvailableBalance < request.Amount)
        {
            throw new InvalidOperationException(
                $"Insufficient available balance. Available: ₹{account.AvailableBalance:N2}, Requested: ₹{request.Amount:N2}. Note: Earmarked funds in savings goals reserve available balance.");
        }

        account.Balance -= request.Amount;
        account.AvailableBalance -= request.Amount;
        account.UpdatedAt = DateTime.UtcNow;
        account.ConcurrencyStamp = Guid.NewGuid();

        var txn = new Transaction
        {
            AccountId = account.Id,
            TransactionReference = "TXN-" + DateTime.UtcNow.ToString("yyyyMMddHHmmss") + "-" + Guid.NewGuid().ToString()[..6].ToUpper(),
            Type = "Withdrawal",
            Amount = request.Amount,
            BalanceAfter = account.Balance,
            Category = string.IsNullOrWhiteSpace(request.Category) ? "Other" : request.Category,
            Description = request.Description,
            TransactionDate = DateTime.UtcNow,
            Status = "Completed"
        };

        _context.Transactions.Add(txn);
        await _context.SaveChangesAsync(cancellationToken);
        await dbTransaction.CommitAsync(cancellationToken);

        return MapTransactionToDto(txn);
    }

    public async Task<List<TransactionResponse>> GetAccountTransactionsAsync(
        Guid accountId,
        Guid customerId,
        int limit = 50,
        string? category = null,
        CancellationToken cancellationToken = default)
    {
        var account = await _context.SavingsAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == accountId && a.CustomerId == customerId, cancellationToken);

        if (account == null)
        {
            throw new InvalidOperationException("Account not found or access unauthorized.");
        }

        var query = _context.Transactions
            .AsNoTracking()
            .Where(t => t.AccountId == accountId);

        if (!string.IsNullOrWhiteSpace(category) && category != "All")
        {
            query = query.Where(t => t.Category == category);
        }

        var transactions = await query
            .OrderByDescending(t => t.TransactionDate)
            .Take(Math.Clamp(limit, 1, 200))
            .ToListAsync(cancellationToken);

        return transactions.Select(MapTransactionToDto).ToList();
    }

    private static SavingsAccountResponse MapAccountToDto(SavingsAccount a) => new()
    {
        Id = a.Id,
        AccountNumber = a.AccountNumber,
        AccountType = a.AccountType,
        Balance = a.Balance,
        AvailableBalance = a.AvailableBalance,
        Currency = a.Currency,
        Status = a.Status,
        CreatedAt = a.CreatedAt
    };

    private static TransactionResponse MapTransactionToDto(Transaction t) => new()
    {
        Id = t.Id,
        TransactionReference = t.TransactionReference,
        Type = t.Type,
        Amount = t.Amount,
        BalanceAfter = t.BalanceAfter,
        Category = t.Category,
        Description = t.Description,
        TransactionDate = t.TransactionDate,
        Status = t.Status
    };
}
