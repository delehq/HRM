export type Row = Record<string, any> & { id: string };
// Bootstrap also contains object-valued settings; only collections can feed tables.
export function collectionRows(
  data: Record<string, any> | null,
  key: string,
): Row[] {
  return Array.isArray(data?.[key]) ? data[key] : [];
}
export type Field = {
  key: string;
  label: string;
  type?: string;
  options?: string[];
  relation?: string;
  optional?: boolean;
  min?: number;
  max?: number;
};
export type Module = {
  title: string;
  singular: string;
  description: string;
  fields: Field[];
  columns: string[];
};
const f = (
  key: string,
  label: string,
  type = "text",
  extra: Partial<Field> = {},
): Field => ({ key, label, type, ...extra });
const rel = (key: string, label: string, relation: string, optional = false) =>
  f(key, label, "select", { relation, optional });
const opt = (key: string, label: string, options: string[]) =>
  f(key, label, "select", { options });
const employee = () => rel("employeeId", "Employee", "employees");
export const modules: Record<string, Module> = {
  employees: {
    title: "Employees",
    singular: "employee",
    description: "The people who make great work happen.",
    columns: [
      "name",
      "departmentId",
      "designationId",
      "employmentType",
      "status",
    ],
    fields: [
      f("firstName", "First name"),
      f("lastName", "Last name"),
      f("email", "Email", "email"),
      f("phone", "Phone", "tel"),
      rel("departmentId", "Department", "departments"),
      rel("designationId", "Designation", "designations"),
      f("joinDate", "Joining date", "date"),
      f("salary", "Monthly salary", "number", { min: 0 }),
      opt("status", "Status", ["Active", "Inactive"]),
      opt("employmentType", "Employment type", [
        "Full-time",
        "Part-time",
        "Contract",
      ]),
    ],
  },
  departments: {
    title: "Departments",
    singular: "department",
    description: "Organize your teams and their responsibilities.",
    columns: ["name", "manager", "description"],
    fields: [
      f("name", "Department name"),
      f("manager", "Manager"),
      f("description", "Description", "textarea", { optional: true }),
    ],
  },
  designations: {
    title: "Designations",
    singular: "designation",
    description: "Clear roles. Connected teams.",
    columns: ["name", "departmentId", "description"],
    fields: [
      f("name", "Designation name"),
      rel("departmentId", "Department", "departments"),
      f("description", "Description", "textarea", { optional: true }),
    ],
  },
  attendance: {
    title: "Attendance",
    singular: "attendance record",
    description: "A clear view of your team’s working day.",
    columns: ["employeeId", "date", "checkIn", "checkOut", "status"],
    fields: [
      employee(),
      f("date", "Date", "date"),
      f("checkIn", "Check in", "time", { optional: true }),
      f("checkOut", "Check out", "time", { optional: true }),
      opt("status", "Status", ["Present", "Late", "Absent", "Remote"]),
    ],
  },
  leaves: {
    title: "Leave management",
    singular: "leave request",
    description: "Support time away, keep work moving.",
    columns: ["employeeId", "type", "startDate", "endDate", "status"],
    fields: [
      employee(),
      opt("type", "Leave type", ["Annual", "Sick", "Personal"]),
      f("startDate", "Start date", "date"),
      f("endDate", "End date", "date"),
      f("reason", "Reason", "textarea"),
    ],
  },
  holidays: {
    title: "Holidays",
    singular: "holiday",
    description: "Plan ahead for the days that matter.",
    columns: ["name", "date", "type"],
    fields: [
      f("name", "Holiday name"),
      f("date", "Date", "date"),
      opt("type", "Holiday type", ["Public", "Company"]),
    ],
  },
  payroll: {
    title: "Payroll",
    singular: "payroll record",
    description: "Accurate payroll, happier people.",
    columns: ["employeeId", "month", "basic", "net", "status"],
    fields: [
      employee(),
      f("month", "Payroll month", "month"),
      f("basic", "Basic salary", "number", { min: 0 }),
      f("allowances", "Allowances", "number", { min: 0 }),
      f("deductions", "Deductions", "number", { min: 0 }),
    ],
  },
  jobs: {
    title: "Job openings",
    singular: "job opening",
    description: "Find the next great addition to your team.",
    columns: ["title", "departmentId", "location", "openings", "status"],
    fields: [
      f("title", "Job title"),
      rel("departmentId", "Department", "departments"),
      f("location", "Location"),
      opt("type", "Employment type", ["Full-time", "Part-time", "Contract"]),
      f("openings", "Open positions", "number", { min: 1 }),
      opt("status", "Status", ["Open", "Closed"]),
      f("closingDate", "Closing date", "date"),
    ],
  },
  candidates: {
    title: "Candidates",
    singular: "candidate",
    description: "Every great hire starts with a conversation.",
    columns: ["name", "email", "jobId", "appliedDate", "stage"],
    fields: [
      f("name", "Full name"),
      f("email", "Email", "email"),
      rel("jobId", "Job opening", "jobs"),
      f("appliedDate", "Application date", "date"),
      opt("stage", "Pipeline stage", [
        "Applied",
        "Screening",
        "Interview",
        "Offer",
        "Hired",
        "Rejected",
      ]),
    ],
  },
  performance: {
    title: "Performance",
    singular: "performance review",
    description: "Recognize achievements and encourage growth.",
    columns: ["employeeId", "period", "score", "reviewer"],
    fields: [
      employee(),
      f("period", "Review period"),
      f("score", "Performance score (0–100)", "number", { min: 0, max: 100 }),
      f("reviewer", "Reviewer"),
      f("notes", "Review notes", "textarea", { optional: true }),
    ],
  },
  training: {
    title: "Training",
    singular: "training session",
    description: "Build skills for what comes next.",
    columns: ["title", "trainer", "date", "duration", "status"],
    fields: [
      f("title", "Session title"),
      f("trainer", "Trainer"),
      f("date", "Training date", "date"),
      f("duration", "Duration (hours)", "number", { min: 0.25 }),
      opt("status", "Status", ["Scheduled", "Completed", "Cancelled"]),
      f("description", "Description", "textarea", { optional: true }),
    ],
  },
  assets: {
    title: "Assets",
    singular: "asset",
    description: "Keep track of the tools your team depends on.",
    columns: ["name", "category", "serialNumber", "employeeId", "status"],
    fields: [
      f("name", "Asset name"),
      f("category", "Category"),
      f("serialNumber", "Serial number"),
      rel("employeeId", "Assigned employee", "employees", true),
      f("assignedDate", "Assignment date", "date", { optional: true }),
      opt("status", "Status", ["Available", "Assigned", "Repair"]),
    ],
  },
};
export const label = (row: Row) =>
  row.firstName
    ? `${row.firstName} ${row.lastName}`
    : row.name || row.title || row.id;
export const columnLabel = (key: string) =>
  ({
    name: "Name",
    employeeId: "Employee",
    departmentId: "Department",
    designationId: "Designation",
    jobId: "Job opening",
    net: "Net pay",
    basic: "Basic salary",
    score: "Score",
    checkIn: "Check in",
    checkOut: "Check out",
    serialNumber: "Serial number",
    appliedDate: "Applied on",
    startDate: "From",
    endDate: "To",
    employmentType: "Employment type",
  })[key] ||
  key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
