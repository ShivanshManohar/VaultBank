using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using VaultBank.Api.Data;
using VaultBank.Api.Models.DTOs;
using VaultBank.Api.Models.Entities;
using VaultBank.Api.Services;
using Xunit;

namespace VaultBank.Tests.Banking;

public class BankingCoreTests
{
    private static VaultBankDbContext CreateInMemoryContext()
    {
        var options = new DbContextOptionsBuilder<VaultBankDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning))
            .Options;

        return new VaultBankDbContext(options);
    }

    [Fact]
    public async Task Withdraw_RespectsAvailableBalanceNotTotalBalance()
    {
        using var context = CreateInMemoryContext();
        var customerId = Guid.NewGuid();
        var account = new SavingsAccount
        {
            CustomerId = customerId,
            AccountNumber = "VB-TEST-ACC-01",
            Balance = 100000m,
            AvailableBalance = 60000m, // 40k virtually earmarked
            Status = "Active"
        };
        context.SavingsAccounts.Add(account);
        await context.SaveChangesAsync();

        var banking = new BankingService(context);

        // Attempt withdrawal of 75k (less than 100k ledger balance, but > 60k available)
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            banking.WithdrawAsync(account.Id, customerId, new WithdrawalRequest { Amount = 75000m }));

        // Valid withdrawal of 25k
        var txn = await banking.WithdrawAsync(account.Id, customerId, new WithdrawalRequest
        {
            Amount = 25000m,
            Category = "Utilities",
            Description = "Cloud infrastructure bill"
        });

        Assert.Equal(75000m, txn.BalanceAfter);
        var updated = await context.SavingsAccounts.FindAsync(account.Id);
        Assert.NotNull(updated);
        Assert.Equal(75000m, updated.Balance);
        Assert.Equal(35000m, updated.AvailableBalance);
    }

    [Fact]
    public async Task CreateFixedDeposit_AndPrematureLiquidation_MaintainsAtomicBalances()
    {
        using var context = CreateInMemoryContext();
        var customerId = Guid.NewGuid();
        var account = new SavingsAccount
        {
            CustomerId = customerId,
            AccountNumber = "VB-TEST-ACC-02",
            Balance = 100000m,
            AvailableBalance = 100000m,
            Status = "Active"
        };
        context.SavingsAccounts.Add(account);
        context.BankPolicies.Add(new BankPolicy { PolicyKey = "MinFixedDepositPrincipal", PolicyValue = "5000" });
        context.BankPolicies.Add(new BankPolicy { PolicyKey = "PrematureWithdrawalPenaltyRate", PolicyValue = "1.00" });
        await context.SaveChangesAsync();

        var fdService = new FixedDepositService(context);

        // Book FD of 50,000
        var fd = await fdService.CreateFixedDepositAsync(customerId, new CreateFDRequest
        {
            SourceAccountId = account.Id,
            PrincipalAmount = 50000m,
            TenureMonths = 24,
            InterestRate = 7.25m,
            CompoundingFrequency = "Quarterly"
        });

        Assert.Equal("Active", fd.Status);
        var accAfterBook = await context.SavingsAccounts.FindAsync(account.Id);
        Assert.Equal(50000m, accAfterBook!.Balance);

        // Premature liquidation returns at least principal
        var closedFd = await fdService.ExecutePrematureWithdrawalAsync(fd.Id, customerId);
        Assert.Equal("PrematurelyClosed", closedFd.Status);
        Assert.True(closedFd.ActualSettledAmount >= 50000m);

        var accAfterClose = await context.SavingsAccounts.FindAsync(account.Id);
        Assert.Equal(50000m + closedFd.ActualSettledAmount, accAfterClose!.Balance);
    }

    [Fact]
    public async Task IdempotencyService_PreventsDuplicateResponseReplayDivergence()
    {
        using var context = CreateInMemoryContext();
        var customerId = Guid.NewGuid();
        var idempotency = new IdempotencyService(context);

        var sampleTxn = new TransactionResponse
        {
            Id = Guid.NewGuid(),
            TransactionReference = "TXN-IDEMP-01",
            Type = "Deposit",
            Amount = 10000m,
            BalanceAfter = 60000m,
            Status = "Completed"
        };

        await idempotency.SaveAsync(customerId, "key-123", "POST:/api/accounts/1/deposit", sampleTxn);
        var (found, cached) = await idempotency.TryGetAsync<TransactionResponse>(customerId, "key-123", "POST:/api/accounts/1/deposit");

        Assert.True(found);
        Assert.NotNull(cached);
        Assert.Equal("TXN-IDEMP-01", cached!.TransactionReference);
        Assert.Equal(10000m, cached.Amount);
    }
}
