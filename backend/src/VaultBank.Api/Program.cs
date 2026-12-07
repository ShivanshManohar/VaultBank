using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using VaultBank.Api.BackgroundJobs;
using VaultBank.Api.Common;
using VaultBank.Api.Configuration;
using VaultBank.Api.Controllers;
using VaultBank.Api.Data;
using VaultBank.Api.Services;
using VaultBank.Api.Services.Interfaces;

var builder = WebApplication.CreateBuilder(args);

// 1. Strongly-Typed Configuration (Options Pattern)
builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection(JwtOptions.SectionName));
builder.Services.Configure<GeminiOptions>(options =>
{
    builder.Configuration.GetSection(GeminiOptions.SectionName).Bind(options);
    if (string.IsNullOrWhiteSpace(options.ApiKey))
        options.ApiKey = builder.Configuration["GEMINI_API_KEY"] ?? string.Empty;
    if (string.IsNullOrWhiteSpace(options.Model))
        options.Model = builder.Configuration["GEMINI_MODEL"] ?? "gemini-2.0-flash-lite";
});
builder.Services.Configure<CorsOptions>(builder.Configuration.GetSection(CorsOptions.SectionName));

// 2. Controller, ProblemDetails & JSON Configuration
builder.Services.AddProblemDetails();
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    });

// 3. Explicit CORS Allowlist
var corsOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>();
if (corsOrigins == null || corsOrigins.Length == 0)
{
    corsOrigins =
    [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000"
    ];
}

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins(corsOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

// 4. Database Context (Dual-Provider: SQL Server & SQLite)
string dbProvider = builder.Configuration["DatabaseProvider"] ?? "Sqlite";
string connectionString = builder.Configuration.GetConnectionString("VaultBankDb") ?? "Data Source=vaultbank.db";

builder.Services.AddDbContext<VaultBankDbContext>(options =>
{
    if (dbProvider.Equals("SqlServer", StringComparison.OrdinalIgnoreCase))
    {
        options.UseSqlServer(connectionString);
    }
    else
    {
        options.UseSqlite(connectionString);
    }
});

// 5. JWT Authentication & RBAC Authorization
var jwtOptions = builder.Configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();
var jwtSecret = AuthController.ResolveJwtKey(jwtOptions.Key, builder.Environment.IsDevelopment());
var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret));

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidAudience = jwtOptions.Audience,
            IssuerSigningKey = signingKey,
            ClockSkew = TimeSpan.FromMinutes(1)
        };
    });

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("AdminOnly", policy => policy.RequireRole("Admin"));
    options.AddPolicy("CustomerOnly", policy => policy.RequireRole("Customer"));
});

// 6. Rate Limiting for Auth and AI endpoints
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.AddFixedWindowLimiter("auth", opt =>
    {
        opt.Window = TimeSpan.FromMinutes(1);
        opt.PermitLimit = 20;
        opt.QueueLimit = 0;
    });

    options.AddFixedWindowLimiter("ai-chat", opt =>
    {
        opt.Window = TimeSpan.FromMinutes(1);
        opt.PermitLimit = 25;
        opt.QueueLimit = 2;
        opt.QueueProcessingOrder = QueueProcessingOrder.OldestFirst;
    });
});

// 7. Dependency Injection (Clean Architecture Interface Abstractions)
builder.Services.AddScoped<IBankingService, BankingService>();
builder.Services.AddScoped<IFixedDepositService, FixedDepositService>();
builder.Services.AddScoped<IGoalService, GoalService>();
builder.Services.AddScoped<ISimulationService, SimulationService>();
builder.Services.AddScoped<IFinancialIntelligenceService, FinancialIntelligenceService>();
builder.Services.AddScoped<IExternalFinancialDataService, ExternalFinancialDataService>();
builder.Services.AddSingleton<IPolicyRagService, PolicyRagService>();
builder.Services.AddScoped<IVaultAiService, VaultAiService>();
builder.Services.AddScoped<IdempotencyService>();

// Backward-compatible concrete registrations if any consumer resolves directly
builder.Services.AddScoped<BankingService>();
builder.Services.AddScoped<FixedDepositService>();
builder.Services.AddScoped<GoalService>();
builder.Services.AddScoped<SimulationService>();
builder.Services.AddScoped<FinancialIntelligenceService>();
builder.Services.AddScoped<ExternalFinancialDataService>();
builder.Services.AddScoped<VaultAiService>();

// 8. Background Automation & Health Checks
builder.Services.AddHostedService<InterestAccrualBackgroundService>();
builder.Services.AddHealthChecks()
    .AddCheck<DatabaseHealthCheck>("database", tags: ["ready"]);

// 9. Resilient HTTP Client Factory for Gemini
builder.Services.AddHttpClient("GeminiClient", client =>
{
    int timeoutSec = builder.Configuration.GetValue("Gemini:TimeoutSeconds", 15);
    client.Timeout = TimeSpan.FromSeconds(timeoutSec > 0 ? timeoutSec : 15);
});

// 10. Swagger Documentation with JWT Bearer Support
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "VaultBank API",
        Version = "v1",
        Description = "API for VaultBank — AI-Powered Digital Banking & Personal Wealth Intelligence Platform"
    });

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter JWT Bearer token"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

// 11. Automatic Database Initialization & Seeding
using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider.GetRequiredService<VaultBankDbContext>();
    await context.Database.EnsureCreatedAsync();
    await DbInitializer.SeedAsync(context);
}

// 12. Ordered HTTP Pipeline
app.UseMiddleware<CorrelationIdMiddleware>();
app.UseMiddleware<SecurityHeadersMiddleware>();
app.UseMiddleware<GlobalExceptionMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("AllowFrontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

// Kubernetes Readiness & Liveness Health Checks
app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready"),
    ResponseWriter = async (context, report) =>
    {
        context.Response.ContentType = "application/json";
        var payload = new
        {
            status = report.Status.ToString(),
            checks = report.Entries.Select(e => new { name = e.Key, status = e.Value.Status.ToString(), durationMs = e.Value.Duration.TotalMilliseconds }),
            timestamp = DateTime.UtcNow
        };
        await context.Response.WriteAsync(JsonSerializer.Serialize(payload));
    }
});
app.MapHealthChecks("/health");

app.MapControllers();

app.Run();
