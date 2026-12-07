using VaultBank.Api.Models.DTOs;

namespace VaultBank.Api.Services.Interfaces;

public interface IBankingService
{
    Task<List<SavingsAccountResponse>> GetCustomerAccountsAsync(Guid customerId, CancellationToken cancellationToken = default);
    Task<SavingsAccountResponse?> GetAccountByIdAsync(Guid accountId, Guid customerId, CancellationToken cancellationToken = default);
    Task<TransactionResponse> DepositAsync(Guid accountId, Guid customerId, DepositRequest request, CancellationToken cancellationToken = default);
    Task<TransactionResponse> WithdrawAsync(Guid accountId, Guid customerId, WithdrawalRequest request, CancellationToken cancellationToken = default);
    Task<List<TransactionResponse>> GetAccountTransactionsAsync(Guid accountId, Guid customerId, int limit = 50, string? category = null, CancellationToken cancellationToken = default);
}

public interface IFixedDepositService
{
    Task<List<FixedDepositResponse>> GetCustomerFDsAsync(Guid customerId, CancellationToken cancellationToken = default);
    Task<FixedDepositResponse?> GetFDByIdAsync(Guid fdId, Guid customerId, CancellationToken cancellationToken = default);
    Task<FixedDepositResponse> CreateFixedDepositAsync(Guid customerId, CreateFDRequest request, CancellationToken cancellationToken = default);
    Task<PrematureWithdrawalPreviewResponse> PreviewPrematureWithdrawalAsync(Guid fdId, Guid customerId, CancellationToken cancellationToken = default);
    Task<FixedDepositResponse> ExecutePrematureWithdrawalAsync(Guid fdId, Guid customerId, CancellationToken cancellationToken = default);
}

public interface IGoalService
{
    Task<List<GoalResponse>> GetGoalsAsync(Guid customerId, CancellationToken cancellationToken = default);
    Task<GoalResponse> CreateGoalAsync(Guid customerId, CreateGoalRequest request, CancellationToken cancellationToken = default);
    Task<GoalResponse> AllocateFundsAsync(Guid goalId, Guid customerId, AllocateGoalRequest request, CancellationToken cancellationToken = default);
    Task<GoalResponse> ReleaseFundsAsync(Guid goalId, Guid customerId, decimal amount, CancellationToken cancellationToken = default);
}

public interface ISimulationService
{
    GrowthSimulationResponse SimulateGrowth(GrowthSimulationRequest request);
    ScenarioCompareResponse CompareScenarios(ScenarioCompareRequest request);
    FDLadderResponse BuildLadder(FDLadderRequest request);
}

public interface IFinancialIntelligenceService
{
    Task<FinancialOverviewResponse> GetOverviewAsync(Guid customerId, CancellationToken cancellationToken = default);
    Task<MonthlyPulseResponse> GetMonthlyPulseAsync(Guid customerId, CancellationToken cancellationToken = default);
    Task<List<CategorySpendingResponse>> GetSpendingBreakdownAsync(Guid customerId, CancellationToken cancellationToken = default);
    Task<List<FinancialAlertResponse>> GetAlertsAsync(Guid customerId, CancellationToken cancellationToken = default);
    Task<List<WealthJournalSnapshotResponse>> GetJournalAsync(Guid customerId, CancellationToken cancellationToken = default);
}

public interface IExternalFinancialDataService
{
    Task<MacroIndicatorsDto> GetMacroIndicatorsAsync(CancellationToken cancellationToken = default);
}

public interface IPolicyRagService
{
    IReadOnlyList<PolicyCitationChunk> RetrieveRelevantPolicies(string query, string userRole, int topK = 3);
}

public interface IVaultAiService
{
    Task<AiChatResponse> ProcessChatAsync(Guid customerId, string userRole, AiChatRequest request, CancellationToken cancellationToken = default);
}
