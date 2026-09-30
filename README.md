# PeopleFlow HRM

A presentation-ready HR management application with a React + TypeScript frontend, ASP.NET Core 10 API, and persistent SQLite database. Its visual design follows the dashboard structure of the [Dreams ERP reference](https://dreamserp.dreamstechnologies.com/tailwind/index.html).

## Run the presentation

Prerequisites: .NET 10 SDK and Node.js 22 or newer.

On Windows, double-click **start.cmd**. It installs missing frontend dependencies, builds the frontend, and starts the .NET app. Open **http://localhost:5080** and keep the terminal open during the presentation.

Demo administrator:

- Email: `admin@peopleflow.local`
- Password: `Demo@12345`

Or run from the project directory:

```powershell
npm.cmd --prefix frontend ci
npm.cmd run build
npm.cmd start
```

## Included modules

Exactly 15 sidebar menu items:

1. Dashboard — live summaries, charts, pending requests, and activity.
2. Employees — create, edit, search, and manage employee records.
3. Departments — maintain departments and managers.
4. Designations — maintain job roles linked to departments.
5. Attendance — record daily attendance and check-in/check-out times.
6. Leave Requests — request leave and approve or reject requests.
7. Holidays — maintain the company holiday calendar.
8. Payroll — generate monthly payroll, edit allowances/deductions, mark paid, and print payslips.
9. Jobs — manage vacancies and their status.
10. Candidates — track applicants through recruitment stages.
11. Performance — record employee reviews and scores.
12. Training — manage scheduled and completed training.
13. Assets — register equipment and assign it to employees.
14. Reports — export operational data as CSV.
15. Settings — persist company, currency, work hours, and leave allowance.

Changes are stored on the backend and survive browser refreshes and server restarts. Seed data is created only for an empty database. Payroll is a demonstrable gross/net calculation from salary, allowances, and deductions; tax filing and bank transfers are outside this presentation project's scope. The initial implementation has one administrator role; employee self-service and production multi-role authorization are not included.

## Suggested presentation flow

1. Sign in and explain the workforce, attendance, recruitment, and payroll dashboard.
2. Add an employee with a department, designation, and monthly salary.
3. Record attendance for the employee.
4. Create a leave request, then approve it.
5. Run payroll for a new month, adjust allowances/deductions, mark a payslip paid, and print it.
6. Add a vacancy and move a candidate from Applied to Interview.
7. Export a CSV report and refresh to demonstrate persistence.

## Development

Run the API with `npm.cmd start`. In another terminal, run `npm.cmd run dev:frontend` to start Vite at http://localhost:5173 with an API proxy to port 5080. The production frontend build is emitted to `backend/wwwroot`, so the presentation runs from one .NET process.

```powershell
npm.cmd ci
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run verify
```

Verification starts a separate API on port 5081 with a temporary SQLite database, checks API workflows, restarts the process to verify persistence, and runs browser workflows on desktop and mobile. It removes the temporary database afterward. Screenshots and logs are written to `artifacts/`. It never modifies your presentation database. See `CONTRACT.md` for API endpoints and entity fields.

The presentation database is at `backend/App_Data/peopleflow.db`. To store it elsewhere, set `HRM_DATA_DIR` to an absolute directory before starting the app. Back up this directory while the application is stopped.

Demo credentials are intentionally supplied for local presentation use. Before a public deployment, configure real identity/accounts, HTTPS, secret management, deployment backups, and the role model required by your organization.
