using System.Text.RegularExpressions;
using VaultBank.Api.Models.DTOs;
using VaultBank.Api.Services.Interfaces;

namespace VaultBank.Api.Services;

/// <summary>
/// Grounded Retrieval-Augmented Generation (RAG) knowledge base over VaultBank banking policies,
/// compound calculation specifications, and Indian regulatory/tax guidelines.
/// Enforces role-based metadata filtering prior to returning retrieved chunks.
/// </summary>
public sealed class PolicyRagService : IPolicyRagService
{
    private sealed record PolicyDocumentChunk(
        string DocumentId,
        string Title,
        string Section,
        string RequiredRole,
        string[] Keywords,
        string Content);

    private static readonly IReadOnlyList<PolicyDocumentChunk> Corpus =
    [
        new(
            "VB-POL-01",
            "Term Deposit Product & Yield Schedule",
            "Section 2.1 · Compounding Formula",
            "Customer",
            ["fd", "fixed deposit", "rate", "interest", "compound", "quarterly", "annual", "formula", "yield", "tenure", "maturity"],
            "VaultBank Fixed Deposits compound quarterly (n=4) using A = P * (1 + r/n)^(nt) with exact decimal arithmetic. Standard tenures earn 6.80% p.a. (12M, min ₹5,000), 7.25% p.a. (24M, min ₹10,000), 7.50% p.a. (36M, min ₹15,000), and 7.75% p.a. (60M, min ₹25,000)."
        ),
        new(
            "VB-POL-02",
            "Premature Liquidation & Penalty Policy",
            "Section 3.2 · Penalty Deduction",
            "Customer",
            ["penalty", "premature", "early", "liquidate", "break", "withdraw", "closure", "settlement"],
            "Active Fixed Deposits may be liquidated prior to maturity subject to the bank policy penalty rate (default 1.00%) subtracted from the contractual annual interest rate for the elapsed duration: AdjustedRate = max(0, ContractRate - PenaltyRate). Original principal remains 100% protected and net proceeds credit atomically."
        ),
        new(
            "VB-POL-03",
            "Virtual Savings Goal Earmark Invariant",
            "Section 4.1 · Available vs Ledger Balance",
            "Customer",
            ["goal", "earmark", "available", "balance", "virtual", "reserve", "release", "emergency", "disappeared", "where"],
            "Savings Goal allocations create a virtual reservation against an account's AvailableBalance without debiting its actual Ledger Balance or writing artificial deposit/withdrawal ledger transactions. Releasing a goal earmark restores AvailableBalance immediately."
        ),
        new(
            "VB-POL-04",
            "Fixed Deposit Laddering Strategy Playbook",
            "Section 5.1 · Liquidity Tranches",
            "Customer",
            ["ladder", "laddering", "tranche", "staggered", "liquidity", "reinvest", "strategy"],
            "FD Laddering partitions lump-sum capital across staggered annual maturities (e.g., 1, 2, 3, and 4 years). Each year a tranche settles without premature penalties, supplying recurring cash liquidity while remaining tranches capture higher long-tenure yields."
        ),
        new(
            "VB-POL-05",
            "TDS & Statutory Deposit Guidelines (India)",
            "Section 6.1 · Section 194A & Macro Context",
            "Customer",
            ["tax", "tds", "194a", "pan", "15g", "15h", "rbi", "repo", "inflation", "real return"],
            "Under Section 194A of the Income Tax Act, TDS at 10% applies when aggregate FD interest exceeds ₹40,000 per financial year (₹50,000 for senior citizens) with valid PAN, or 20% without PAN; Form 15G/15H may be filed when eligible. Against RBI Policy Repo Rate (6.50%) and CPI inflation (~4.85%), long-tenure VaultBank FDs preserve positive real return spread."
        ),
        new(
            "VB-POL-06",
            "Calendar Milestones & Batch Settlement",
            "Section 7.1 · Auto-Credit & Sync",
            "Customer",
            ["calendar", "google", "ics", "sync", "remind", "mature", "maturity", "date", "payout", "settlement"],
            "Matured Fixed Deposits are settled idempotently to their linked savings account once MaturityDate <= CurrentUtcDate. Clients can export any FD maturity date or savings goal target via Google Calendar links or standard RFC-5545 .ics downloads."
        ),
        new(
            "VB-ADM-01",
            "Internal Treasury & Capital Adequacy Mandate",
            "Admin Operations · Basel III CAR",
            "Admin",
            ["admin", "treasury", "car", "adequacy", "basel", "reserve ratio", "batch", "policy", "liabilities"],
            "Internal Treasury Mandate: Maintain simulated Capital Adequacy Ratio above 12.0% (currently 14.8%) and execute idempotent MaturitySettlement batch sweeps on active contracts. Policy updates take effect immediately for new premature liquidation previews."
        )
    ];

    public IReadOnlyList<PolicyCitationChunk> RetrieveRelevantPolicies(string query, string userRole, int topK = 3)
    {
        if (string.IsNullOrWhiteSpace(query))
        {
            return Array.Empty<PolicyCitationChunk>();
        }

        // Day 10 RAG access-control rule: filter corpus by role BEFORE retrieval scoring
        bool isAdmin = string.Equals(userRole, "Admin", StringComparison.OrdinalIgnoreCase);
        var authorizedCorpus = Corpus.Where(doc => isAdmin || doc.RequiredRole == "Customer");

        var queryTokens = Tokenize(query);
        if (queryTokens.Count == 0)
        {
            return Array.Empty<PolicyCitationChunk>();
        }

        string lowerQuery = query.ToLowerInvariant();
        var scored = new List<PolicyCitationChunk>();

        foreach (var doc in authorizedCorpus)
        {
            double score = 0.0;

            foreach (var kw in doc.Keywords)
            {
                if (lowerQuery.Contains(kw, StringComparison.Ordinal))
                {
                    score += kw.Contains(' ') ? 3.0 : 2.0;
                }
            }

            var contentTokens = Tokenize($"{doc.Title} {doc.Section} {doc.Content}");
            int overlap = queryTokens.Count(t => contentTokens.Contains(t));
            score += overlap * 0.75;

            if (score > 0.5)
            {
                double normalizedScore = Math.Round(Math.Min(0.99, score / 8.0), 2);
                scored.Add(new PolicyCitationChunk(
                    doc.DocumentId,
                    doc.Title,
                    doc.Section,
                    doc.Content,
                    normalizedScore));
            }
        }

        return scored
            .OrderByDescending(c => c.RelevanceScore)
            .Take(Math.Clamp(topK, 1, 5))
            .ToList();
    }

    private static HashSet<string> Tokenize(string input)
    {
        var matches = Regex.Matches(input.ToLowerInvariant(), @"[a-z0-9]{2,}");
        var stopWords = new HashSet<string>(StringComparer.Ordinal)
        {
            "the", "and", "for", "with", "how", "what", "when", "does", "from",
            "that", "this", "your", "have", "can", "you", "are", "much", "many"
        };

        var tokens = new HashSet<string>(StringComparer.Ordinal);
        foreach (Match match in matches)
        {
            if (!stopWords.Contains(match.Value))
            {
                tokens.Add(match.Value);
            }
        }
        return tokens;
    }
}
