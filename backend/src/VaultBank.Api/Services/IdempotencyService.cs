using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using VaultBank.Api.Data;
using VaultBank.Api.Models.Entities;

namespace VaultBank.Api.Services;

public class IdempotencyService
{
    private readonly VaultBankDbContext _context;
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public IdempotencyService(VaultBankDbContext context)
    {
        _context = context;
    }

    public async Task<(bool Found, T? CachedResult)> TryGetAsync<T>(
        Guid customerId,
        string? idempotencyKey,
        string endpoint,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            return (false, default);
        }

        string normalizedKey = idempotencyKey.Trim();
        var record = await _context.IdempotencyRecords
            .AsNoTracking()
            .FirstOrDefaultAsync(
                r => r.CustomerId == customerId &&
                     r.IdempotencyKey == normalizedKey &&
                     r.Endpoint == endpoint,
                cancellationToken);

        if (record == null)
        {
            return (false, default);
        }

        var deserialized = JsonSerializer.Deserialize<T>(record.ResponseJson, JsonOptions);
        return (true, deserialized);
    }

    public async Task SaveAsync<T>(
        Guid customerId,
        string? idempotencyKey,
        string endpoint,
        T result,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            return;
        }

        string normalizedKey = idempotencyKey.Trim();
        if (normalizedKey.Length > 100) normalizedKey = normalizedKey[..100];

        bool exists = await _context.IdempotencyRecords
            .AsNoTracking()
            .AnyAsync(
                r => r.CustomerId == customerId &&
                     r.IdempotencyKey == normalizedKey &&
                     r.Endpoint == endpoint,
                cancellationToken);

        if (exists) return;

        var record = new IdempotencyRecord
        {
            CustomerId = customerId,
            IdempotencyKey = normalizedKey,
            Endpoint = endpoint,
            StatusCode = 200,
            ResponseJson = JsonSerializer.Serialize(result, JsonOptions),
            CreatedAt = DateTime.UtcNow
        };

        _context.IdempotencyRecords.Add(record);
        await _context.SaveChangesAsync(cancellationToken);
    }
}
