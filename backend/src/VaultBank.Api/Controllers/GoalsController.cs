using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VaultBank.Api.Common;
using VaultBank.Api.Models.DTOs;
using VaultBank.Api.Services;
using VaultBank.Api.Services.Interfaces;

namespace VaultBank.Api.Controllers;

[Authorize]
[Route("api/[controller]")]
public class GoalsController : BaseApiController
{
    private readonly IGoalService _goalService;
    private readonly IdempotencyService _idempotency;

    public GoalsController(IGoalService goalService, IdempotencyService idempotency)
    {
        _goalService = goalService;
        _idempotency = idempotency;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<GoalResponse>>>> GetGoals(CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        var goals = await _goalService.GetGoalsAsync(customerId, cancellationToken);
        return Ok(ApiResponse<List<GoalResponse>>.Ok(goals));
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<GoalResponse>>> CreateGoal(
        [FromBody] CreateGoalRequest request,
        [FromHeader(Name = "Idempotency-Key")] string? idempotencyKey,
        CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        const string endpoint = "POST:/api/goals";
        var (found, cached) = await _idempotency.TryGetAsync<GoalResponse>(customerId, idempotencyKey, endpoint, cancellationToken);
        if (found && cached != null)
        {
            return Ok(ApiResponse<GoalResponse>.Ok(cached, "Idempotent replay: Savings goal already created."));
        }

        var goal = await _goalService.CreateGoalAsync(customerId, request, cancellationToken);
        await _idempotency.SaveAsync(customerId, idempotencyKey, endpoint, goal, cancellationToken);
        return Ok(ApiResponse<GoalResponse>.Ok(goal, "Savings goal established with virtual earmark."));
    }

    [HttpPost("{id}/allocate")]
    public async Task<ActionResult<ApiResponse<GoalResponse>>> AllocateFunds(
        Guid id,
        [FromBody] AllocateGoalRequest request,
        [FromHeader(Name = "Idempotency-Key")] string? idempotencyKey,
        CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        string endpoint = $"POST:/api/goals/{id}/allocate";
        var (found, cached) = await _idempotency.TryGetAsync<GoalResponse>(customerId, idempotencyKey, endpoint, cancellationToken);
        if (found && cached != null)
        {
            return Ok(ApiResponse<GoalResponse>.Ok(cached, "Idempotent replay: Funds already allocated."));
        }

        var goal = await _goalService.AllocateFundsAsync(id, customerId, request, cancellationToken);
        await _idempotency.SaveAsync(customerId, idempotencyKey, endpoint, goal, cancellationToken);
        return Ok(ApiResponse<GoalResponse>.Ok(goal, "Funds virtually earmarked for goal. Available balance updated."));
    }

    [HttpPost("{id}/release")]
    public async Task<ActionResult<ApiResponse<GoalResponse>>> ReleaseFunds(
        Guid id,
        [FromQuery] decimal amount,
        [FromHeader(Name = "Idempotency-Key")] string? idempotencyKey,
        CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        string endpoint = $"POST:/api/goals/{id}/release";
        var (found, cached) = await _idempotency.TryGetAsync<GoalResponse>(customerId, idempotencyKey, endpoint, cancellationToken);
        if (found && cached != null)
        {
            return Ok(ApiResponse<GoalResponse>.Ok(cached, "Idempotent replay: Funds already released."));
        }

        var goal = await _goalService.ReleaseFundsAsync(id, customerId, amount, cancellationToken);
        await _idempotency.SaveAsync(customerId, idempotencyKey, endpoint, goal, cancellationToken);
        return Ok(ApiResponse<GoalResponse>.Ok(goal, "Virtual funds released back to available balance."));
    }
}
