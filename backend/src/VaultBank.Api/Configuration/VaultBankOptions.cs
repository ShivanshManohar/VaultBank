namespace VaultBank.Api.Configuration;

public sealed class JwtOptions
{
    public const string SectionName = "JWT";

    public string Key { get; set; } = string.Empty;
    public string Issuer { get; set; } = "VaultBank";
    public string Audience { get; set; } = "VaultBankClients";
    public int ExpiryDays { get; set; } = 7;
}

public sealed class GeminiOptions
{
    public const string SectionName = "Gemini";

    public string ApiKey { get; set; } = string.Empty;
    public string Model { get; set; } = "gemini-2.0-flash-lite";
    public int TimeoutSeconds { get; set; } = 15;
    public int MaxOutputTokens { get; set; } = 600;
}

public sealed class CorsOptions
{
    public const string SectionName = "Cors";

    public string[] AllowedOrigins { get; set; } =
    [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000"
    ];
}
