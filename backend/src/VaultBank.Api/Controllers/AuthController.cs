using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using VaultBank.Api.Common;
using VaultBank.Api.Configuration;
using VaultBank.Api.Data;
using VaultBank.Api.Models.DTOs;
using VaultBank.Api.Models.Entities;

namespace VaultBank.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    internal const string DevelopmentFallbackJwtKey = "VaultBank_LocalDev_OnlyKey_2026!_DoNotUseInProduction_987654";

    private readonly VaultBankDbContext _context;
    private readonly JwtOptions _jwtOptions;
    private readonly IHostEnvironment _environment;

    public AuthController(
        VaultBankDbContext context,
        IOptions<JwtOptions> jwtOptions,
        IHostEnvironment environment)
    {
        _context = context;
        _jwtOptions = jwtOptions.Value;
        _environment = environment;
    }

    [EnableRateLimiting("auth")]
    [HttpPost("login")]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> Login(
        [FromBody] LoginRequest request,
        CancellationToken cancellationToken)
    {
        var user = await _context.Users
            .AsNoTracking()
            .Include(u => u.Customer)
            .FirstOrDefaultAsync(
                u => u.Username == request.UsernameOrEmail || u.Email == request.UsernameOrEmail,
                cancellationToken);

        if (user == null || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        {
            return Unauthorized(ApiResponse<AuthResponse>.Fail("Invalid credentials provided."));
        }

        if (!user.IsActive)
        {
            return StatusCode(403, ApiResponse<AuthResponse>.Fail("User account is currently deactivated."));
        }

        string token = GenerateJwtToken(user);

        var response = new AuthResponse
        {
            Token = token,
            Username = user.Username,
            Email = user.Email,
            FullName = user.Customer?.FullName ?? user.Username,
            CustomerNumber = user.Customer?.CustomerNumber ?? "ADMIN",
            Role = user.Role,
            CustomerId = user.Customer?.Id ?? Guid.Empty
        };

        return Ok(ApiResponse<AuthResponse>.Ok(response, "Login successful."));
    }

    [EnableRateLimiting("auth")]
    [HttpPost("register")]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> Register(
        [FromBody] RegisterRequest request,
        CancellationToken cancellationToken)
    {
        if (await _context.Users.AsNoTracking().AnyAsync(u => u.Username == request.Username, cancellationToken))
        {
            return BadRequest(ApiResponse<AuthResponse>.Fail("Username is already taken."));
        }

        if (await _context.Users.AsNoTracking().AnyAsync(u => u.Email == request.Email, cancellationToken))
        {
            return BadRequest(ApiResponse<AuthResponse>.Fail("Email is already registered."));
        }

        using var tx = await _context.Database.BeginTransactionAsync(cancellationToken);

        var user = new User
        {
            Username = request.Username,
            Email = request.Email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
            Role = "Customer",
            CreatedAt = DateTime.UtcNow
        };
        _context.Users.Add(user);

        var customer = new Customer
        {
            User = user,
            CustomerNumber = "VB-CUST-" + Random.Shared.Next(100000, 999999),
            FullName = request.FullName,
            Email = request.Email,
            PhoneNumber = request.PhoneNumber,
            KYCStatus = "Verified",
            CreatedAt = DateTime.UtcNow
        };
        _context.Customers.Add(customer);

        var primaryAccount = new SavingsAccount
        {
            Customer = customer,
            AccountNumber = "VB-SAV-" + Random.Shared.Next(10000000, 99999999),
            AccountType = "Standard Savings Reserve",
            Balance = 50000.00m,
            AvailableBalance = 50000.00m,
            Currency = "INR",
            Status = "Active",
            CreatedAt = DateTime.UtcNow
        };
        _context.SavingsAccounts.Add(primaryAccount);

        var initialTxn = new Transaction
        {
            Account = primaryAccount,
            TransactionReference = "TXN-" + DateTime.UtcNow.ToString("yyyyMMddHHmmss") + "-INIT",
            Type = "Deposit",
            Amount = 50000.00m,
            BalanceAfter = 50000.00m,
            Category = "Salary",
            Description = "Welcome promotional deposit",
            TransactionDate = DateTime.UtcNow,
            Status = "Completed"
        };
        _context.Transactions.Add(initialTxn);

        await _context.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        string token = GenerateJwtToken(user);

        var response = new AuthResponse
        {
            Token = token,
            Username = user.Username,
            Email = user.Email,
            FullName = customer.FullName,
            CustomerNumber = customer.CustomerNumber,
            Role = user.Role,
            CustomerId = customer.Id
        };

        return Ok(ApiResponse<AuthResponse>.Ok(response, "Registration successful. Welcome to VaultBank."));
    }

    [Authorize]
    [HttpGet("me")]
    public ActionResult<ApiResponse<AuthResponse>> Me()
    {
        var customerIdClaim = User.FindFirst("CustomerId")?.Value;
        Guid.TryParse(customerIdClaim, out var customerId);

        var response = new AuthResponse
        {
            Token = string.Empty,
            Username = User.FindFirst(ClaimTypes.Name)?.Value ?? string.Empty,
            Email = User.FindFirst(ClaimTypes.Email)?.Value ?? string.Empty,
            FullName = User.FindFirst("FullName")?.Value ?? User.FindFirst(ClaimTypes.Name)?.Value ?? string.Empty,
            CustomerNumber = User.FindFirst("CustomerNumber")?.Value ?? string.Empty,
            Role = User.FindFirst(ClaimTypes.Role)?.Value ?? "Customer",
            CustomerId = customerId
        };

        return Ok(ApiResponse<AuthResponse>.Ok(response));
    }

    private string GenerateJwtToken(User user)
    {
        var jwtSecret = ResolveJwtKey(_jwtOptions.Key, _environment.IsDevelopment());
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.Username),
            new(ClaimTypes.Email, user.Email),
            new(ClaimTypes.Role, user.Role),
            new("CustomerId", user.Customer?.Id.ToString() ?? string.Empty),
            new("FullName", user.Customer?.FullName ?? user.Username),
            new("CustomerNumber", user.Customer?.CustomerNumber ?? "ADMIN")
        };

        var token = new JwtSecurityToken(
            issuer: _jwtOptions.Issuer,
            audience: _jwtOptions.Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddDays(_jwtOptions.ExpiryDays > 0 ? _jwtOptions.ExpiryDays : 7),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    internal static string ResolveJwtKey(string configuredKey, bool isDevelopment)
    {
        if (!string.IsNullOrWhiteSpace(configuredKey) && configuredKey.Length >= 32)
        {
            return configuredKey;
        }

        if (isDevelopment)
        {
            return DevelopmentFallbackJwtKey;
        }

        throw new InvalidOperationException("JWT:Key must be configured with at least 32 characters in non-development environments.");
    }
}
