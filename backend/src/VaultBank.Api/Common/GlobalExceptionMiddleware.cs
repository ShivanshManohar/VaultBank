using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace VaultBank.Api.Common;

public class GlobalExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionMiddleware> _logger;

    public GlobalExceptionMiddleware(RequestDelegate next, ILogger<GlobalExceptionMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            _logger.LogWarning(ex, "Optimistic concurrency conflict detected at {Path}", context.Request.Path);
            await HandleExceptionAsync(
                context,
                HttpStatusCode.Conflict,
                "Concurrent modification detected on your account or contract. Please refresh and retry.");
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning(ex, "Domain business validation failed: {Message}", ex.Message);
            await HandleExceptionAsync(context, HttpStatusCode.BadRequest, ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            _logger.LogWarning(ex, "Unauthorized resource access attempt: {Message}", ex.Message);
            await HandleExceptionAsync(context, HttpStatusCode.Forbidden, "Access forbidden to requested financial resource.");
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            _logger.LogInformation("Client cancelled request to {Path}", context.Request.Path);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled server error processing request: {Path}", context.Request.Path);
            await HandleExceptionAsync(
                context,
                HttpStatusCode.InternalServerError,
                "An unexpected financial system error occurred. Reference CorrelationId in response headers.");
        }
    }

    private static async Task HandleExceptionAsync(HttpContext context, HttpStatusCode statusCode, string message)
    {
        if (context.Response.HasStarted) return;

        context.Response.ContentType = "application/json";
        context.Response.StatusCode = (int)statusCode;

        var response = ApiResponse<object>.Fail(message);
        var json = JsonSerializer.Serialize(response, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });

        await context.Response.WriteAsync(json);
    }
}
