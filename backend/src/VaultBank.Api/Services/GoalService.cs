using Microsoft.EntityFrameworkCore;
using VaultBank.Api.Data;
using VaultBank.Api.Models.DTOs;
using VaultBank.Api.Models.Entities;
using VaultBank.Api.Services.Interfaces;

namespace VaultBank.Api.Services;

public class GoalService : IGoalService
{
    private readonly VaultBankDbContext _context;

    public GoalService(VaultBankDbContext context)
    {
        _context = context;
    }

    public async Task<List<GoalResponse>> GetGoalsAsync(
        Guid customerId,
        CancellationToken cancellationToken = default)
    {
        var goals = await _context.SavingsGoals
            .AsNoTracking()
            .Include(g => g.Account)
            .Where(g => g.CustomerId == customerId)
            .OrderBy(g => g.TargetDate)
            .ToListAsync(cancellationToken);

        return goals.Select(MapGoalToDto).ToList();
    }

    public async Task<GoalResponse> CreateGoalAsync(
        Guid customerId,
        CreateGoalRequest request,
        CancellationToken cancellationToken = default)
    {
        using var dbTransaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        var account = await _context.SavingsAccounts
            .FirstOrDefaultAsync(a => a.Id == request.AccountId && a.CustomerId == customerId, cancellationToken);

        if (account == null)
        {
            throw new InvalidOperationException("Linked savings account not found or access unauthorized.");
        }

        if (request.InitialAllocation > 0)
        {
            if (account.AvailableBalance < request.InitialAllocation)
            {
                throw new InvalidOperationException(
                    $"Insufficient available balance for initial goal earmark. Available: ₹{account.AvailableBalance:N2}, Requested: ₹{request.InitialAllocation:N2}.");
            }

            account.AvailableBalance -= request.InitialAllocation;
            account.UpdatedAt = DateTime.UtcNow;
            account.ConcurrencyStamp = Guid.NewGuid();
        }

        var goal = new SavingsGoal
        {
            CustomerId = customerId,
            AccountId = account.Id,
            Title = request.Title,
            Category = string.IsNullOrWhiteSpace(request.Category) ? "General" : request.Category,
            TargetAmount = request.TargetAmount,
            AllocatedAmount = request.InitialAllocation,
            TargetDate = request.TargetDate,
            Status = request.InitialAllocation >= request.TargetAmount ? "Achieved" : "InProgress",
            CreatedAt = DateTime.UtcNow
        };

        _context.SavingsGoals.Add(goal);

        if (request.InitialAllocation > 0)
        {
            var allocation = new GoalAllocation
            {
                Goal = goal,
                Amount = request.InitialAllocation,
                AllocationDate = DateTime.UtcNow,
                Notes = "Initial goal earmark allocation"
            };
            _context.GoalAllocations.Add(allocation);
        }

        await _context.SaveChangesAsync(cancellationToken);
        await dbTransaction.CommitAsync(cancellationToken);

        goal.Account = account;
        return MapGoalToDto(goal);
    }

    public async Task<GoalResponse> AllocateFundsAsync(
        Guid goalId,
        Guid customerId,
        AllocateGoalRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.Amount <= 0)
        {
            throw new InvalidOperationException("Allocation amount must be greater than zero.");
        }

        using var dbTransaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        var goal = await _context.SavingsGoals
            .Include(g => g.Account)
            .FirstOrDefaultAsync(g => g.Id == goalId && g.CustomerId == customerId, cancellationToken);

        if (goal == null)
        {
            throw new InvalidOperationException("Savings goal not found.");
        }

        var account = goal.Account ?? await _context.SavingsAccounts.FirstAsync(a => a.Id == goal.AccountId, cancellationToken);

        if (account.AvailableBalance < request.Amount)
        {
            throw new InvalidOperationException(
                $"Insufficient available funds to earmark for goal. Available: ₹{account.AvailableBalance:N2}, Requested: ₹{request.Amount:N2}.");
        }

        account.AvailableBalance -= request.Amount;
        account.UpdatedAt = DateTime.UtcNow;
        account.ConcurrencyStamp = Guid.NewGuid();

        goal.AllocatedAmount += request.Amount;
        if (goal.AllocatedAmount >= goal.TargetAmount)
        {
            goal.Status = "Achieved";
        }

        var allocation = new GoalAllocation
        {
            GoalId = goal.Id,
            Amount = request.Amount,
            AllocationDate = DateTime.UtcNow,
            Notes = request.Notes
        };
        _context.GoalAllocations.Add(allocation);

        await _context.SaveChangesAsync(cancellationToken);
        await dbTransaction.CommitAsync(cancellationToken);

        return MapGoalToDto(goal);
    }

    public async Task<GoalResponse> ReleaseFundsAsync(
        Guid goalId,
        Guid customerId,
        decimal amount,
        CancellationToken cancellationToken = default)
    {
        if (amount <= 0)
        {
            throw new InvalidOperationException("Release amount must be greater than zero.");
        }

        using var dbTransaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        var goal = await _context.SavingsGoals
            .Include(g => g.Account)
            .FirstOrDefaultAsync(g => g.Id == goalId && g.CustomerId == customerId, cancellationToken);

        if (goal == null)
        {
            throw new InvalidOperationException("Savings goal not found.");
        }

        if (goal.AllocatedAmount < amount)
        {
            throw new InvalidOperationException($"Cannot release ₹{amount:N2} as only ₹{goal.AllocatedAmount:N2} is currently allocated.");
        }

        var account = goal.Account ?? await _context.SavingsAccounts.FirstAsync(a => a.Id == goal.AccountId, cancellationToken);

        account.AvailableBalance += amount;
        account.UpdatedAt = DateTime.UtcNow;
        account.ConcurrencyStamp = Guid.NewGuid();

        goal.AllocatedAmount -= amount;
        if (goal.Status == "Achieved" && goal.AllocatedAmount < goal.TargetAmount)
        {
            goal.Status = "InProgress";
        }

        var allocation = new GoalAllocation
        {
            GoalId = goal.Id,
            Amount = -amount,
            AllocationDate = DateTime.UtcNow,
            Notes = "Released virtual earmark back to available balance"
        };
        _context.GoalAllocations.Add(allocation);

        await _context.SaveChangesAsync(cancellationToken);
        await dbTransaction.CommitAsync(cancellationToken);

        return MapGoalToDto(goal);
    }

    private static GoalResponse MapGoalToDto(SavingsGoal g) => new()
    {
        Id = g.Id,
        AccountId = g.AccountId,
        AccountNumber = g.Account?.AccountNumber ?? string.Empty,
        Title = g.Title,
        Category = g.Category,
        TargetAmount = g.TargetAmount,
        AllocatedAmount = g.AllocatedAmount,
        TargetDate = g.TargetDate,
        Status = g.Status,
        CreatedAt = g.CreatedAt
    };
}
