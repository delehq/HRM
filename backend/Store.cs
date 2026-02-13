using System.Globalization;
using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;

public sealed partial class Store : IDisposable
{
    readonly SqliteConnection db;
    readonly object gate = new();
    public static readonly string[] Collections = ["employees", "departments", "designations", "attendance", "leaves", "holidays", "payroll", "jobs", "candidates", "performance", "training", "assets"];
    public Store(IWebHostEnvironment env)
    {
        var dir = Environment.GetEnvironmentVariable("HRM_DATA_DIR") ?? Path.Combine(env.ContentRootPath, "App_Data");
        Directory.CreateDirectory(dir);
        db = new SqliteConnection($"Data Source={Path.Combine(dir, "peopleflow.db")}");
        db.Open();
        Exec("PRAGMA journal_mode=WAL;CREATE TABLE IF NOT EXISTS records(collection TEXT NOT NULL,id TEXT NOT NULL,json TEXT NOT NULL,PRIMARY KEY(collection,id));CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY,salt TEXT NOT NULL,hash TEXT NOT NULL);CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,expires TEXT NOT NULL);");
        var salt = RandomNumberGenerator.GetBytes(32);
        Exec("INSERT OR IGNORE INTO users VALUES($a,$b,$c)", "admin@peopleflow.local", Convert.ToBase64String(salt), Convert.ToBase64String(Rfc2898DeriveBytes.Pbkdf2("Demo@12345", salt, 210000, HashAlgorithmName.SHA256, 32)));
        if (Read("settings", "company") is null)
            Transaction(() =>
            {
                Seed();
                return true;
            });
    }
    void Exec(string sql, params object[] args)
    {
        using var cmd = db.CreateCommand();
        cmd.CommandText = sql;
        for (var i = 0; i < args.Length; i++)
            cmd.Parameters.AddWithValue("$" + (char)('a' + i), args[i]);
        cmd.ExecuteNonQuery();
    }
    JsonObject? Read(string c, string id)
    {
        using var cmd = db.CreateCommand();
        cmd.CommandText = "SELECT json FROM records WHERE collection=$a AND id=$b";
        cmd.Parameters.AddWithValue("$a", c);
        cmd.Parameters.AddWithValue("$b", id);
        return cmd.ExecuteScalar() is string s ? JsonNode.Parse(s)!.AsObject() : null;
    }
    List<JsonObject> Rows(string c)
    {
        using var cmd = db.CreateCommand();
        cmd.CommandText = "SELECT json FROM records WHERE collection=$a ORDER BY rowid";
        cmd.Parameters.AddWithValue("$a", c);
        using var r = cmd.ExecuteReader();
        var rows = new List<JsonObject>();
        while (r.Read())
            rows.Add(JsonNode.Parse(r.GetString(0))!.AsObject());
        return rows;
    }
    void Put(string c, JsonObject row) => Exec("INSERT INTO records VALUES($a,$b,$c) ON CONFLICT(collection,id) DO UPDATE SET json=excluded.json", c, S(row, "id"), row.ToJsonString());
    T Transaction<T>(Func<T> action)
    {
        using var tx = db.BeginTransaction();
        try
        {
            var result = action();
            tx.Commit();
            return result;
        }
        catch
        {
            tx.Rollback();
            throw;
        }
    }
    static string Hash(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    public object Login(JsonObject b)
    {
        lock (gate)
        {
            var email = S(b, "email").Trim().ToLowerInvariant();
            using var cmd = db.CreateCommand();
            cmd.CommandText = "SELECT salt,hash FROM users WHERE email=$a";
            cmd.Parameters.AddWithValue("$a", email);
            using var r = cmd.ExecuteReader();
            if (!r.Read() || !CryptographicOperations.FixedTimeEquals(Rfc2898DeriveBytes.Pbkdf2(S(b, "password"), Convert.FromBase64String(r.GetString(0)), 210000, HashAlgorithmName.SHA256, 32), Convert.FromBase64String(r.GetString(1))))
                throw new ApiException("Email or password is incorrect.", 401);
            r.Close();
            var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
            Exec("DELETE FROM sessions WHERE expires<$a", DateTimeOffset.UtcNow.ToString("O"));
            Exec("INSERT INTO sessions VALUES($a,$b)", Hash(token), DateTimeOffset.UtcNow.AddHours(12).ToString("O"));
            return new
            {
                token,
                user = new
                {
                    name = "Olivia Williams",
                    email,
                    role = "Administrator"
                }
            };
        }
    }
    public bool Authenticate(string token)
    {
        lock (gate)
        {
            using var cmd = db.CreateCommand();
            cmd.CommandText = "SELECT expires FROM sessions WHERE hash=$a";
            cmd.Parameters.AddWithValue("$a", Hash(token));
            return cmd.ExecuteScalar() is string s && DateTimeOffset.Parse(s) > DateTimeOffset.UtcNow;
        }
    }
    public void Logout(string token)
    {
        lock (gate)
            Exec("DELETE FROM sessions WHERE hash=$a", Hash(token));
    }
    static void Check(string c, bool write = true)
    {
        if (!Collections.Contains(c) && !(c == "activity" && !write))
            throw new ApiException("Collection not found.", 404);
    }
    public List<JsonObject> List(string c)
    {
        lock (gate)
        {
            Check(c, false);
            return c == "activity" ? Rows(c).OrderByDescending(x => S(x, "date")).ToList() : Rows(c);
        }
    }
    public JsonObject Bootstrap()
    {
        lock (gate)
        {
            var b = new JsonObject();
            foreach (var c in Collections)
                b[c] = JsonSerializer.SerializeToNode(Rows(c));
            b["settings"] = Read("settings", "company");
            b["activity"] = JsonSerializer.SerializeToNode(Rows("activity").OrderByDescending(x => S(x, "date")).Take(40));
            return b;
        }
    }
    void Audit(string message) => Put("activity", new JsonObject { ["id"] = Guid.NewGuid().ToString("N"), ["message"] = message, ["date"] = DateTimeOffset.UtcNow.ToString("O") });
    public JsonObject Save(string c, string? id, JsonObject body)
    {
        lock (gate)
        {
            Check(c);
            return Transaction(() =>
            {
                var old = id is null ? null : Read(c, id) ?? throw new ApiException("Record not found.", 404);
                var row = (JsonObject)body.DeepClone();
                row["id"] = id ?? Guid.NewGuid().ToString("N");
                if (c == "leaves")
                {
                    if (old is not null && S(old, "status") != "Pending")
                        throw new ApiException("Reviewed leave cannot be edited. Create a new request instead.");
                    row["status"] = old is null ? "Pending" : S(old, "status");
                }
                if (c == "payroll")
                {
                    if (old is not null && S(old, "status") == "Paid")
                        throw new ApiException("Paid payroll cannot be changed.");
                    row["status"] = "Draft";
                }
                Validate(c, row);
                if (c == "designations" && old is not null && S(old, "departmentId") != S(row, "departmentId") && Rows("employees").Any(x => S(x, "designationId") == id))
                    throw new ApiException("Cannot move a designation while employees use it.");
                Put(c, row);
                Audit($"{(old is null ? "Created" : "Updated")} {c}: {Label(row)}");
                return row;
            });
        }
    }
    public void Delete(string c, string id)
    {
        lock (gate)
        {
            Check(c);
            Transaction(() =>
            {
                var row = Read(c, id) ?? throw new ApiException("Record not found.", 404);
                if (c == "payroll" && S(row, "status") == "Paid")
                    throw new ApiException("Paid payroll cannot be deleted.");
                var field = c switch
                {
                    "employees" => "employeeId",
                    "departments" => "departmentId",
                    "designations" => "designationId",
                    "jobs" => "jobId",
                    _ => ""
                };
                if (field != "" && Collections.Any(coll => Rows(coll).Any(x => S(x, field) == id)))
                    throw new ApiException("This record is in use. Remove or reassign linked records first.", 409);
                Exec("DELETE FROM records WHERE collection=$a AND id=$b", c, id);
                Audit($"Deleted {c}: {Label(row)}");
                return true;
            });
        }
    }
    public JsonObject Status(string c, string id, JsonObject body)
    {
        lock (gate)
        {
            if (c != "leaves" && c != "payroll")
                throw new ApiException("Workflow not found.", 404);
            return Transaction(() => { var row = Read(c, id) ?? throw new ApiException("Record not found.", 404); var status = S(body, "status"); if (c == "leaves") { if (S(row, "status") != "Pending") throw new ApiException("Only pending leave can be reviewed."); Enum(status, "status", "Approved", "Rejected"); } else { if (S(row, "status") != "Draft") throw new ApiException("Payroll is already paid."); Enum(status, "status", "Paid"); } row["status"] = status; Validate(c, row); Put(c, row); Audit($"{c} {status.ToLowerInvariant()}: {Label(row)}"); return row; });
        }
    }
    public List<JsonObject> RunPayroll(JsonObject b)
    {
        lock (gate)
        {
            var month = S(b, "month");
            Month(month);
            return Transaction(() => { var result = new List<JsonObject>(); foreach (var e in Rows("employees").Where(x => S(x, "status") == "Active")) { if (Rows("payroll").Any(x => S(x, "employeeId") == S(e, "id") && S(x, "month") == month)) continue; var row = new JsonObject { ["id"] = Guid.NewGuid().ToString("N"), ["employeeId"] = S(e, "id"), ["month"] = month, ["basic"] = N(e, "salary"), ["allowances"] = 0, ["deductions"] = 0, ["net"] = N(e, "salary"), ["status"] = "Draft" }; Put("payroll", row); result.Add(row); } Audit($"Generated {result.Count} payroll records for {month}"); return result; });
        }
    }
    public JsonObject Settings(JsonObject b)
    {
        lock (gate)
        {
            var row = (JsonObject)b.DeepClone();
            foreach (var p in row)
                if (!new[] { "id", "companyName", "currency", "workStart", "workEnd", "annualLeaveDays" }.Contains(p.Key))
                    throw new ApiException($"Unknown setting: {p.Key}.");
            Required(row, "companyName", "currency", "workStart", "workEnd");
            Enum(S(row, "currency"), "currency", "NGN", "USD", "GBP", "EUR");
            Time(S(row, "workStart"));
            Time(S(row, "workEnd"));
            if (string.CompareOrdinal(S(row, "workStart"), S(row, "workEnd")) >= 0)
                throw new ApiException("Work end must be after work start.");
            Number(row, "annualLeaveDays", 0, 365);
            if (N(row, "annualLeaveDays") % 1 != 0)
                throw new ApiException("Annual leave days must be a whole number.");
            row["id"] = "company";
            return Transaction(() => { Put("settings", row); Audit("Updated company settings"); return row; });
        }
    }
    public static string S(JsonObject b, string k) => b[k] is JsonValue v && v.TryGetValue<string>(out var s) ? s : "";
    static decimal N(JsonObject b, string k)
    {
        if (b[k] is JsonValue v && v.TryGetValue<decimal>(out var n))
            return n;
        throw new ApiException($"{k} must be a number.");
    }
    static string Label(JsonObject b) => S(b, "name") is { Length: > 0 } n ? n : S(b, "firstName") is { Length: > 0 } f ? f + " " + S(b, "lastName") : S(b, "title") is { Length: > 0 } t ? t : S(b, "id")[..8];
    public void Dispose() => db.Dispose();
}
