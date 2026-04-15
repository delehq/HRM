using System.Text.Json;
using System.Text.Json.Nodes;
public sealed partial class Store
{
    void Add(string c, object value) => Put(c, JsonSerializer.SerializeToNode(value)!.AsObject());
    void Seed()
    {
        Add("settings", new
        {
            id = "company",
            companyName = "PeopleFlow",
            currency = "USD",
            workStart = "09:00",
            workEnd = "18:00",
            annualLeaveDays = 24
        });
        var departments = new[] { ("Engineering", "Daniel Okafor", "Product engineering and platform operations"), ("Design", "Sophia Chen", "Brand and product experience"), ("Human Resources", "Olivia Williams", "People operations and employee experience"), ("Marketing", "James Wilson", "Growth, communications and demand generation"), ("Finance", "Aisha Bello", "Finance and business planning"), ("Sales", "Michael Brown", "Customer partnerships and revenue") };
        for (var i = 0; i < departments.Length; i++)
        {
            var d = departments[i];
            Add("departments", new
            {
                id = $"dept-{i + 1}",
                name = d.Item1,
                manager = d.Item2,
                description = d.Item3
            });
            Add("designations", new
            {
                id = $"role-{i + 1}",
                name = new[] { "Software Engineer", "Product Designer", "HR Specialist", "Marketing Specialist", "Financial Analyst", "Account Executive" }[i],
                departmentId = $"dept-{i + 1}",
                description = "Full-time team contributor"
            });
        }
        var names = new[] { "Daniel Okafor", "Sophia Chen", "Olivia Williams", "James Wilson", "Aisha Bello", "Michael Brown", "Emma Davis", "Liam Johnson", "Amara Nwosu", "Noah Anderson", "Isabella Garcia", "Ethan Thomas", "Mia Robinson", "Lucas Martin", "Zara Ahmed", "Oliver Lee", "Ava Thompson", "Benjamin Clark", "Chloe Lewis", "Henry Walker", "Grace Taylor", "Samuel Adeyemi", "Charlotte Hall", "David King" };
        for (var i = 0; i < names.Length; i++)
        {
            var parts = names[i].Split(' ');
            var dept = i % 6 + 1;
            var salary = 3200 + i * 175;
            var id = $"emp-{i + 1:000}";
            var joinDate = i >= 20 ? $"2026-09-{7 + (i - 20) * 4:00}" : $"202{3 + i % 3}-{i % 9 + 1:00}-12";
            if (i == 23)
                joinDate = "2026-10-05";
            Add("employees", new
            {
                id,
                firstName = parts[0],
                lastName = parts[1],
                email = $"{parts[0]}.{parts[1]}@peopleflow.local".ToLowerInvariant(),
                phone = $"+1 202 555 {100 + i:0000}",
                departmentId = $"dept-{dept}",
                designationId = $"role-{dept}",
                joinDate,
                salary,
                status = i == 22 ? "Inactive" : "Active",
                employmentType = i % 8 == 0 ? "Contract" : "Full-time"
            });
            if (i != 22)
                Add("attendance", new
                {
                    id = $"att-{i + 1}",
                    employeeId = id,
                    date = "2026-10-15",
                    checkIn = i == 9 ? "" : i % 7 == 0 ? "09:24" : "08:55",
                    checkOut = i == 9 ? "" : "18:00",
                    status = i == 9 ? "Absent" : i % 7 == 0 ? "Late" : i % 5 == 0 ? "Remote" : "Present"
                });
            Add("payroll", new
            {
                id = $"pay-{i + 1}",
                employeeId = id,
                month = "2026-09",
                basic = salary,
                allowances = 250,
                deductions = 100,
                net = salary + 150,
                status = "Paid"
            });
            // Historical records drive the dashboard directly; each employee/date and employee/month remains unique.
            foreach (var date in new[] { "2026-10-07", "2026-10-08", "2026-10-09", "2026-10-12", "2026-10-13", "2026-10-14" })
            {
                if (i == 22 || string.CompareOrdinal(date, joinDate) < 0)
                    continue;
                var day = DateOnly.Parse(date).Day;
                var absent = (i + day) % 19 == 0;
                var late = !absent && (i + day) % 9 == 0;
                var remote = !absent && !late && (i + day) % 6 == 0;
                Add("attendance", new
                {
                    id = $"att-history-{i + 1}-{date}",
                    employeeId = id,
                    date,
                    checkIn = absent ? "" : late ? "09:20" : "08:52",
                    checkOut = absent ? "" : "18:00",
                    status = absent ? "Absent" : late ? "Late" : remote ? "Remote" : "Present"
                });
            }
            foreach (var month in new[] { "2026-04", "2026-05", "2026-06", "2026-07", "2026-08" })
            {
                if (string.CompareOrdinal(month, joinDate[..7]) < 0)
                    continue;
                var bonus = int.Parse(month[5..]) * 20;
                Add("payroll", new
                {
                    id = $"pay-history-{i + 1}-{month}",
                    employeeId = id,
                    month,
                    basic = salary,
                    allowances = 150 + bonus,
                    deductions = 100,
                    net = salary + 50 + bonus,
                    status = "Paid"
                });
            }
            if (i < 8)
                Add("performance", new
                {
                    id = $"review-{i + 1}",
                    employeeId = id,
                    period = "Q3 2026",
                    score = 78 + i * 3,
                    reviewer = departments[dept - 1].Item2,
                    notes = i % 2 == 0 ? "Consistent delivery and strong collaboration. Focus next quarter on mentoring." : "Excellent stakeholder communication and measurable progress against goals."
                });
            if (i < 10)
                Add("assets", new
                {
                    id = $"asset-{i + 1}",
                    name = i % 2 == 0 ? "MacBook Pro 14-inch" : "Dell Latitude 7450",
                    category = "Laptop",
                    serialNumber = $"PF-LP-{202600 + i}",
                    employeeId = id,
                    assignedDate = "2026-07-01",
                    status = "Assigned"
                });
        }
        Add("assets", new
        {
            id = "asset-11",
            name = "Dell UltraSharp 27",
            category = "Monitor",
            serialNumber = "PF-MN-202611",
            employeeId = "",
            assignedDate = "",
            status = "Available"
        });
        for (var i = 0; i < 5; i++)
            Add("leaves", new
            {
                id = $"leave-{i + 1}",
                employeeId = $"emp-{i + 2:000}",
                type = i % 2 == 0 ? "Annual" : "Sick",
                startDate = $"2026-10-{19 + i:00}",
                endDate = $"2026-10-{20 + i:00}",
                reason = new[] { "Family vacation", "Medical appointment", "Personal travel", "Recovery and rest", "Family celebration" }[i],
                status = i < 3 ? "Pending" : i == 3 ? "Approved" : "Rejected"
            });
        Add("holidays", new
        {
            id = "holiday-1",
            name = "Thanksgiving Day",
            date = "2026-11-26",
            type = "Public"
        });
        Add("holidays", new
        {
            id = "holiday-2",
            name = "Christmas Day",
            date = "2026-12-25",
            type = "Public"
        });
        Add("holidays", new
        {
            id = "holiday-3",
            name = "Company anniversary",
            date = "2026-10-30",
            type = "Company"
        });
        var titles = new[] { "Senior Frontend Engineer", "Product Designer", "Growth Marketing Manager", "Financial Analyst" };
        for (var i = 0; i < 4; i++)
            Add("jobs", new
            {
                id = $"job-{i + 1}",
                title = titles[i],
                departmentId = $"dept-{new[] { 1, 2, 4, 5 }[i]}",
                location = i % 2 == 0 ? "New York / Remote" : "San Francisco",
                type = "Full-time",
                openings = i == 0 ? 3 : 1,
                status = "Open",
                closingDate = "2026-11-15"
            });
        var candidates = new[] { "Sarah Mitchell", "Alex Morgan", "Priya Patel", "Ryan Scott", "Fatima Hassan", "Joshua Wright", "Emily Parker", "Nathan Brooks" };
        for (var i = 0; i < 8; i++)
            Add("candidates", new
            {
                id = $"candidate-{i + 1}",
                name = candidates[i],
                email = candidates[i].Replace(' ', '.').ToLowerInvariant() + "@example.com",
                jobId = $"job-{i % 4 + 1}",
                appliedDate = $"2026-10-{i + 5:00}",
                stage = new[] { "Interview", "Screening", "Applied", "Offer", "Applied", "Screening", "Hired", "Rejected" }[i]
            });
        Add("training", new
        {
            id = "training-1",
            title = "Leadership essentials",
            trainer = "Olivia Williams",
            date = "2026-10-22",
            duration = 4,
            status = "Scheduled",
            description = "Practical coaching, feedback and team leadership workshop."
        });
        Add("training", new
        {
            id = "training-2",
            title = "Security awareness",
            trainer = "Daniel Okafor",
            date = "2026-10-08",
            duration = 2,
            status = "Completed",
            description = "Protecting company data and recognising social engineering."
        });
        Add("training", new
        {
            id = "training-3",
            title = "Effective communication",
            trainer = "Emma Davis",
            date = "2026-11-03",
            duration = 3,
            status = "Scheduled",
            description = "Cross-functional collaboration and presentation skills."
        });
        Audit("Welcome to PeopleFlow — your workspace is ready");
        Audit("September payroll completed for 24 team members");
        Audit("October performance reviews are ready for review");
    }
}
