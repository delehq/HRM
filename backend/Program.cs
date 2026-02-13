using System.Text.Json.Nodes;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
var builder = WebApplication.CreateBuilder(args);
if (string.IsNullOrWhiteSpace(builder.Configuration["urls"])) builder.WebHost.UseUrls("http://localhost:5080");
builder.Services.AddSingleton<Store>();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.OnRejected = async (context, cancellation) =>
        await context.HttpContext.Response.WriteAsJsonAsync(
            new
            {
                message = "Too many sign-in attempts. Try again in a minute."
            }, cancellation);
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "local",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 20,
            Window = TimeSpan.FromMinutes(1)
        }));
});
var app = builder.Build();
var store = app.Services.GetRequiredService<Store>();
app.Use(async (ctx, next) =>
{
    try
    {
        if (ctx.Request.Path.StartsWithSegments("/api") && ctx.Request.Path != "/api/auth/login" && ctx.Request.Path != "/api/health")
        {
            var auth = ctx.Request.Headers.Authorization.ToString();
            if (!auth.StartsWith("Bearer ") || !store.Authenticate(auth[7..]))
                throw new ApiException("Please sign in to continue.", 401);
        }
        await next();
    }
    catch (ApiException ex)
    {
        ctx.Response.StatusCode = ex.Status;
        await ctx.Response.WriteAsJsonAsync(new
        {
            message = ex.Message
        });
    }
    catch (Exception ex) when (ex is System.Text.Json.JsonException or BadHttpRequestException)
    {
        ctx.Response.StatusCode = 400;
        await ctx.Response.WriteAsJsonAsync(new
        {
            message = "A valid JSON request is required."
        });
    }
    catch (Exception ex)
    {
        app.Logger.LogError(ex, "Request failed");
        ctx.Response.StatusCode = 500;
        await ctx.Response.WriteAsJsonAsync(new
        {
            message = "Request failed. Please try again."
        });
    }
});
app.UseRateLimiter();
app.UseDefaultFiles();
app.UseStaticFiles();
app.MapGet("/api/health", () => new { status = "healthy", application = "PeopleFlow HRM" });
app.MapPost("/api/auth/login", (JsonObject body) => store.Login(body)).RequireRateLimiting("login");
app.MapPost("/api/auth/logout", (HttpContext ctx) =>
{
    store.Logout(ctx.Request.Headers.Authorization.ToString()[7..]);
    return Results.NoContent();
});
app.MapGet("/api/bootstrap", () => store.Bootstrap());
app.MapPut("/api/settings", (JsonObject body) => store.Settings(body));
app.MapPost("/api/payroll/run", (JsonObject body) => store.RunPayroll(body));
app.MapPatch("/api/{collection}/{id}/status", (string collection, string id, JsonObject body) => store.Status(collection, id, body));
app.MapGet("/api/{collection}", (string collection) => store.List(collection));
app.MapPost("/api/{collection}", (string collection, JsonObject body) =>
{
    var row = store.Save(collection, null, body);
    return Results.Created($"/api/{collection}/{Store.S(row, "id")}", row);
});
app.MapPut("/api/{collection}/{id}", (string collection, string id, JsonObject body) => store.Save(collection, id, body));
app.MapDelete("/api/{collection}/{id}", (string collection, string id) =>
{
    store.Delete(collection, id);
    return Results.NoContent();
});
app.MapFallback("/api/{**path}", () => Results.NotFound(new { message = "API endpoint not found." }));
app.MapFallbackToFile("index.html");
app.Run();
public sealed class ApiException(string message, int status = 400) : Exception(message)
{
    public int Status { get; } = status;
}
