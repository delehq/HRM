using System.Globalization;
using System.Net.Mail;
using System.Text.Json.Nodes;

public sealed partial class Store
{
    static void Required(JsonObject b, params string[] keys)
    {
        foreach (var k in keys)
            if (string.IsNullOrWhiteSpace(S(b, k)))
                throw new ApiException($"{k} is required.");
            else if (S(b, k).Length > 2000)
                throw new ApiException($"{k} is too long.");
    }
    static void Enum(string v, string field, params string[] allowed)
    {
        if (!allowed.Contains(v))
            throw new ApiException($"{field} must be one of: {string.Join(", ", allowed)}.");
    }
    static void Number(JsonObject b, string k, decimal min = 0, decimal max = 1000000000)
    {
        var n = N(b, k);
        if (n < min || n > max)
            throw new ApiException($"{k} must be between {min} and {max}.");
    }
    static void Date(string s)
    {
        if (!DateOnly.TryParseExact(s, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
            throw new ApiException("Dates must use yyyy-MM-dd.");
    }
    static void Month(string s)
    {
        Date(s + "-01");
    }
    static void Time(string s)
    {
        if (!TimeOnly.TryParseExact(s, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
            throw new ApiException("Times must use HH:mm.");
    }
    void Link(JsonObject b, string field, string c, bool optional = false)
    {
        if (optional && string.IsNullOrWhiteSpace(S(b, field)))
            return;
        if (Read(c, S(b, field)) is null)
            throw new ApiException($"Choose a valid {field}.");
    }
    void Unique(string c, JsonObject b, params string[] keys)
    {
        if (Rows(c).Any(x => S(x, "id") != S(b, "id") && keys.All(k => string.Equals(S(x, k).Trim(), S(b, k).Trim(), StringComparison.OrdinalIgnoreCase))))
            throw new ApiException($"A {c} record already exists with the same {string.Join(" / ", keys)}.", 409);
    }
    static void Email(JsonObject b)
    {
        if (!MailAddress.TryCreate(S(b, "email"), out var m) || m.Address != S(b, "email") || !m.Host.Contains('.'))
            throw new ApiException("Enter a valid email address.");
    }
    static void Employment(JsonObject b, string k) => Enum(S(b, k), k, "Full-time", "Part-time", "Contract");
    static readonly Dictionary<string, string[]> Fields = new()
    {
        ["employees"] = ["firstName", "lastName", "email", "phone", "departmentId", "designationId", "joinDate", "salary", "status", "employmentType"],
        ["departments"] = ["name", "manager", "description"],
        ["designations"] = ["name", "departmentId", "description"],
        ["attendance"] = ["employeeId", "date", "checkIn", "checkOut", "status"],
        ["leaves"] = ["employeeId", "type", "startDate", "endDate", "reason", "status"],
        ["holidays"] = ["name", "date", "type"],
        ["payroll"] = ["employeeId", "month", "basic", "allowances", "deductions", "net", "status"],
        ["jobs"] = ["title", "departmentId", "location", "type", "openings", "status", "closingDate"],
        ["candidates"] = ["name", "email", "jobId", "appliedDate", "stage"],
        ["performance"] = ["employeeId", "period", "score", "reviewer", "notes"],
        ["training"] = ["title", "trainer", "date", "duration", "status", "description"],
        ["assets"] = ["name", "category", "serialNumber", "employeeId", "assignedDate", "status"]
    };
    void Validate(string c, JsonObject b)
    {
        foreach (var p in b)
        {
            if (p.Key != "id" && !Fields[c].Contains(p.Key))
                throw new ApiException($"Unknown field: {p.Key}.");
            if (p.Value is JsonArray or JsonObject)
                throw new ApiException($"Invalid value for {p.Key}.");
            if (p.Value is JsonValue v)
            {
                if (!new[] { "salary", "basic", "allowances", "deductions", "net", "openings", "score", "duration" }.Contains(p.Key) && !v.TryGetValue<string>(out _))
                    throw new ApiException($"{p.Key} must be text.");
                if (v.TryGetValue<string>(out var s) && s.Length > 2000)
                    throw new ApiException($"{p.Key} is too long.");
            }
        }
        switch (c)
        {
            case "employees":
                Required(b, "firstName", "lastName", "email", "phone", "joinDate", "departmentId", "designationId", "status", "employmentType");
                Email(b);
                Date(S(b, "joinDate"));
                Number(b, "salary");
                Link(b, "departmentId", "departments");
                Link(b, "designationId", "designations");
                if (S(Read("designations", S(b, "designationId"))!, "departmentId") != S(b, "departmentId"))
                    throw new ApiException("Designation must belong to the selected department.");
                Enum(S(b, "status"), "status", "Active", "Inactive");
                Employment(b, "employmentType");
                Unique(c, b, "email");
                break;
            case "departments":
                Required(b, "name", "manager");
                Unique(c, b, "name");
                break;
            case "designations":
                Required(b, "name", "departmentId");
                Link(b, "departmentId", "departments");
                Unique(c, b, "name", "departmentId");
                break;
            case "attendance":
                Required(b, "employeeId", "date", "status");
                Link(b, "employeeId", "employees");
                Date(S(b, "date"));
                Enum(S(b, "status"), "status", "Present", "Late", "Absent", "Remote");
                if (S(b, "status") != "Absent" && S(b, "checkIn") == "")
                    throw new ApiException("checkIn is required for non-absent attendance.");
                if (S(b, "checkIn") != "")
                    Time(S(b, "checkIn"));
                if (S(b, "checkOut") != "")
                {
                    Time(S(b, "checkOut"));
                    if (S(b, "checkIn") == "" || string.CompareOrdinal(S(b, "checkOut"), S(b, "checkIn")) <= 0)
                        throw new ApiException("Check out must be after check in.");
                }
                Unique(c, b, "employeeId", "date");
                break;
            case "leaves":
                Required(b, "employeeId", "type", "startDate", "endDate", "reason", "status");
                Link(b, "employeeId", "employees");
                Date(S(b, "startDate"));
                Date(S(b, "endDate"));
                if (string.CompareOrdinal(S(b, "endDate"), S(b, "startDate")) < 0)
                    throw new ApiException("End date must be on or after start date.");
                Enum(S(b, "type"), "type", "Annual", "Sick", "Personal");
                Enum(S(b, "status"), "status", "Pending", "Approved", "Rejected");
                if (S(b, "status") != "Rejected")
                    ValidateLeave(b);
                break;
            case "holidays":
                Required(b, "name", "date", "type");
                Date(S(b, "date"));
                Enum(S(b, "type"), "type", "Public", "Company");
                Unique(c, b, "name", "date");
                break;
            case "payroll":
                Required(b, "employeeId", "month", "status");
                Link(b, "employeeId", "employees");
                Month(S(b, "month"));
                foreach (var k in new[] { "basic", "allowances", "deductions", "net" })
                    Number(b, k);
                if (N(b, "net") != N(b, "basic") + N(b, "allowances") - N(b, "deductions"))
                    throw new ApiException("Net must equal basic + allowances - deductions.");
                Enum(S(b, "status"), "status", "Draft", "Paid");
                Unique(c, b, "employeeId", "month");
                break;
            case "jobs":
                Required(b, "title", "departmentId", "location", "type", "status", "closingDate");
                Link(b, "departmentId", "departments");
                Date(S(b, "closingDate"));
                Employment(b, "type");
                Enum(S(b, "status"), "status", "Open", "Closed");
                Number(b, "openings", 1, 1000);
                if (N(b, "openings") % 1 != 0)
                    throw new ApiException("Openings must be a whole number.");
                break;
            case "candidates":
                Required(b, "name", "email", "jobId", "appliedDate", "stage");
                Email(b);
                Link(b, "jobId", "jobs");
                Date(S(b, "appliedDate"));
                Enum(S(b, "stage"), "stage", "Applied", "Screening", "Interview", "Offer", "Hired", "Rejected");
                Unique(c, b, "email", "jobId");
                break;
            case "performance":
                Required(b, "employeeId", "period", "reviewer");
                Link(b, "employeeId", "employees");
                Number(b, "score", 0, 100);
                Unique(c, b, "employeeId", "period");
                break;
            case "training":
                Required(b, "title", "trainer", "date", "status");
                Date(S(b, "date"));
                Number(b, "duration", 0.25m, 1000);
                Enum(S(b, "status"), "status", "Scheduled", "Completed", "Cancelled");
                break;
            case "assets":
                Required(b, "name", "category", "serialNumber", "status");
                Enum(S(b, "status"), "status", "Available", "Assigned", "Repair");
                Link(b, "employeeId", "employees", true);
                if (S(b, "status") == "Assigned" && S(b, "employeeId") == "")
                    throw new ApiException("Assigned assets require an employee.");
                if (S(b, "employeeId") != "")
                {
                    Required(b, "assignedDate");
                    Date(S(b, "assignedDate"));
                    if (S(b, "status") == "Available")
                        throw new ApiException("Available assets cannot have an assignee.");
                }
                else if (S(b, "assignedDate") != "")
                    throw new ApiException("Assignment date requires an assignee.");
                Unique(c, b, "serialNumber");
                break;
        }
    }
    void ValidateLeave(JsonObject b)
    {
        var existing = Rows("leaves").Where(x => S(x, "id") != S(b, "id") && S(x, "employeeId") == S(b, "employeeId") && S(x, "status") != "Rejected").ToList();
        if (existing.Any(x => string.CompareOrdinal(S(x, "startDate"), S(b, "endDate")) <= 0 && string.CompareOrdinal(S(x, "endDate"), S(b, "startDate")) >= 0))
            throw new ApiException("This employee already has leave during these dates.", 409);
        if (S(b, "type") != "Annual")
            return;
        var start = DateOnly.Parse(S(b, "startDate"));
        var end = DateOnly.Parse(S(b, "endDate"));
        if (end.DayNumber - start.DayNumber > 366)
            throw new ApiException("Leave requests cannot span more than one year.");
        for (var year = start.Year; year <= end.Year; year++)
        {
            int Days(JsonObject x)
            {
                var a = DateOnly.Parse(S(x, "startDate"));
                var z = DateOnly.Parse(S(x, "endDate"));
                a = a < new DateOnly(year, 1, 1) ? new DateOnly(year, 1, 1) : a;
                z = z > new DateOnly(year, 12, 31) ? new DateOnly(year, 12, 31) : z;
                var count = 0;
                for (var day = a; day <= z; day = day.AddDays(1))
                    if (day.DayOfWeek != DayOfWeek.Saturday && day.DayOfWeek != DayOfWeek.Sunday && !Rows("holidays").Any(h => S(h, "date") == day.ToString("yyyy-MM-dd")))
                        count++;
                return count;
            }
            var used = existing.Where(x => S(x, "type") == "Annual").Sum(Days) + Days(b);
            if (used > N(Read("settings", "company")!, "annualLeaveDays"))
                throw new ApiException($"Annual leave exceeds the allowance for {year}.");
        }
    }
}
