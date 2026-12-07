using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using VaultBank.Api.Common;
using VaultBank.Api.Models.DTOs;
using VaultBank.Api.Services.Interfaces;

namespace VaultBank.Api.Controllers;

[Authorize]
[Route("api/[controller]")]
public class AiController : BaseApiController
{
    private readonly IVaultAiService _aiService;

    public AiController(IVaultAiService aiService)
    {
        _aiService = aiService;
    }

    [EnableRateLimiting("ai-chat")]
    [HttpPost("chat")]
    public async Task<ActionResult<ApiResponse<AiChatResponse>>> Chat(
        [FromBody] AiChatRequest request,
        CancellationToken cancellationToken)
    {
        var customerId = GetAuthenticatedCustomerId();
        var userRole = User.FindFirst(ClaimTypes.Role)?.Value ?? "Customer";
        var response = await _aiService.ProcessChatAsync(customerId, userRole, request, cancellationToken);
        return Ok(ApiResponse<AiChatResponse>.Ok(response));
    }
}
