import { useEffect, useState, type FormEvent } from "react";
import {
  LayoutDashboard,
  Users,
  Building2,
  BriefcaseBusiness,
  Clock3,
  CalendarDays,
  Palmtree,
  Wallet,
  UserRoundSearch,
  ContactRound,
  ChartNoAxesCombined,
  GraduationCap,
  Laptop,
  FileChartColumn,
  Settings,
  Search,
  Bell,
  ChevronDown,
  ChevronRight,
  ArrowUpRight,
  Plus,
  Pencil,
  Trash2,
  X,
  LogOut,
  Menu,
  Download,
  RefreshCw,
  Check,
  Ban,
  Printer,
  ArrowRight,
  CircleHelp,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import DashboardInsights from "./DashboardInsights";
import {
  modules,
  label,
  columnLabel,
  collectionRows,
  type Row,
} from "./schema";
type Data = Record<string, any>;
const navigation = [
  ["dashboard", "Dashboard", LayoutDashboard],
  ["employees", "Employees", Users],
  ["departments", "Departments", Building2],
  ["designations", "Designations", BriefcaseBusiness],
  ["attendance", "Attendance", Clock3],
  ["leaves", "Leave management", CalendarDays],
  ["holidays", "Holidays", Palmtree],
  ["payroll", "Payroll", Wallet],
  ["jobs", "Job openings", UserRoundSearch],
  ["candidates", "Candidates", ContactRound],
  ["performance", "Performance", ChartNoAxesCombined],
  ["training", "Training", GraduationCap],
  ["assets", "Assets", Laptop],
  ["reports", "Reports", FileChartColumn],
  ["settings", "Settings", Settings],
] as const;
const today = () => new Date().toLocaleDateString("en-CA");
const month = () => today().slice(0, 7);
const readSession = () => {
  try {
    return JSON.parse(sessionStorage.getItem("peopleflow-session") || "null");
  } catch {
    return null;
  }
};
const initials = (name: string) =>
  name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
const safeCsv = (value: any) =>
  `"${String(value ?? "")
    .replace(/"/g, '""')
    .replace(/^[=+@-]/, "'$&")}"`;
export default function App() {
  const [session, setSession] = useState(readSession),
    [data, setData] = useState<Data | null>(null),
    [page, setPage] = useState("dashboard"),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [mobile, setMobile] = useState(false),
    [modal, setModal] = useState<Row | true | null>(null),
    [deleting, setDeleting] = useState<Row | null>(null),
    [busy, setBusy] = useState(false),
    [runMonth, setRunMonth] = useState(month()),
    [paySlip, setPaySlip] = useState<Row | null>(null),
    [activityOpen, setActivityOpen] = useState(false);
  async function api(path: string, method = "GET", body?: any) {
    const response = await fetch(`/api${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(session ? { Authorization: `Bearer ${session.token}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    if (response.status === 401 && session) {
      sessionStorage.removeItem("peopleflow-session");
      setSession(null);
      setData(null);
    }
    if (!response.ok) {
      let message = "The request could not be completed.";
      try {
        const e = await response.json();
        message = e.message || e.title || message;
      } catch {}
      throw new Error(message);
    }
    return response.status === 204 ? null : response.json();
  }
  async function refresh() {
    setLoading(true);
    setError("");
    try {
      setData(await api("/bootstrap"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (session) void refresh();
  }, [session]);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(""), 4500);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  useEffect(() => {
    if (!modal && !deleting && !paySlip) return;
    const previous = document.activeElement as HTMLElement;
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
    const focusable = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]",
        ) || [],
      );
    focusable()[0]?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        setModal(null);
        setDeleting(null);
        setPaySlip(null);
        setError("");
      }
      if (event.key === "Tab") {
        const controls = focusable();
        if (!controls.length) return;
        const first = controls[0],
          last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, [modal, deleting, paySlip, busy]);
  function navigate(key: string) {
    setPage(key);
    setQuery("");
    setFilter("");
    setError("");
    setMobile(false);
    setModal(null);
  }
  async function mutate(action: () => Promise<any>, message: string) {
    setBusy(true);
    setError("");
    try {
      await action();
      await refresh();
      setNotice(message);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  function display(key: string, value: any) {
    if (key.endsWith("Id")) {
      const collection = (
        {
          employeeId: "employees",
          departmentId: "departments",
          designationId: "designations",
          jobId: "jobs",
        } as Data
      )[key];
      return label(
        data?.[collection]?.find((r: Row) => r.id === value) || {
          id: "Unassigned",
        },
      );
    }
    if (["basic", "net", "salary", "allowances", "deductions"].includes(key))
      return money(value);
    return value === undefined || value === "" ? "—" : String(value);
  }
  function money(value: number) {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency: data?.settings?.currency || "NGN",
      maximumFractionDigits: 0,
    }).format(Number(value) || 0);
  }
  function csv(key: string) {
    const rows = collectionRows(data, key);
    const keys =
      key === "employees"
        ? [
            "firstName",
            "lastName",
            "email",
            "departmentId",
            "designationId",
            "salary",
            "status",
          ]
        : Array.from(
            new Set(
              rows.flatMap((r) => Object.keys(r).filter((k) => k !== "id")),
            ),
          );
    const content = [
      keys.map(columnLabel).map(safeCsv).join(","),
      ...rows.map((r) =>
        keys
          .map((k) => safeCsv(k.endsWith("Id") ? display(k, r[k]) : r[k]))
          .join(","),
      ),
    ].join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8;" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `peopleflow-${key}-${today()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  if (!session)
    return (
      <Login
        onLogin={async (email, password) => {
          const result = await api("/auth/login", "POST", { email, password });
          sessionStorage.setItem("peopleflow-session", JSON.stringify(result));
          setSession(result);
        }}
      />
    );
  const module = modules[page];
  const rows = collectionRows(data, page);
  const activeEmployees = (data?.employees || []).filter(
    (e: Row) => e.status === "Active",
  );
  const pending = (data?.leaves || []).filter(
    (l: Row) => l.status === "Pending",
  );
  const attendance = (data?.attendance || []).filter(
    (a: Row) => a.date === today(),
  );
  const present = attendance.filter((a: Row) => a.status !== "Absent").length;
  const latestMonth = (data?.payroll || [])
    .map((p: Row) => p.month)
    .sort()
    .reverse()[0];
  const latestPayroll = (data?.payroll || []).filter(
    (p: Row) => p.month === latestMonth,
  );
  const statusField = page === "candidates" ? "stage" : "status";
  const filtered = rows.filter(
    (r) =>
      (!filter || r[statusField] === filter) &&
      (!query ||
        Object.entries(r).some(([k, v]) =>
          display(k, v).toLowerCase().includes(query.toLowerCase()),
        )),
  );
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobile ? "visible" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("dashboard");
          }}
        >
          <span className="brand-mark">
            <Users size={24} />
          </span>
          <span>
            People<span className="brand-light">Flow</span>
            <small>HR WORKSPACE</small>
          </span>
        </a>
        <div className="workspace">
          <span className="workspace-icon">P</span>
          <div>
            <strong>{data?.settings?.companyName || "PeopleFlow"}</strong>
            <small>Organization workspace</small>
          </div>
          <ChevronDown size={14} />
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav>
          {navigation.map(([key, name, Icon], i) => (
            <div key={key}>
              {i === 7 && (
                <div className="nav-caption divider-caption">
                  TALENT & OPERATIONS
                </div>
              )}
              {i === 13 && (
                <div className="nav-caption divider-caption">
                  WORKSPACE TOOLS
                </div>
              )}
              <button
                className={`nav-item ${page === key ? "active" : ""}`}
                onClick={() => navigate(key)}
              >
                <Icon size={18} />
                <span>{name}</span>
                {key === "leaves" && pending.length > 0 ? (
                  <span className="nav-count">{pending.length}</span>
                ) : (
                  page === key && <ChevronRight size={15} />
                )}
              </button>
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-icon">
            <CircleHelp size={20} />
          </div>
          <strong>Your people, in one place.</strong>
          <p>Make room for better work.</p>
          <button onClick={() => navigate("reports")}>
            Explore your insights <ArrowUpRight size={14} />
          </button>
        </div>
        <button
          className="logout"
          onClick={async () => {
            try {
              await api("/auth/logout", "POST");
              sessionStorage.removeItem("peopleflow-session");
              setSession(null);
              setData(null);
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <LogOut size={17} /> Sign out
        </button>
      </aside>
      {mobile && (
        <div className="sidebar-scrim" onClick={() => setMobile(false)} />
      )}
      <div className="main-shell">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            aria-label="Open navigation"
            onClick={() => setMobile(true)}
          >
            <Menu size={20} />
          </button>
          <div className="top-crumb">
            Workspace <ChevronRight size={13} />
            <strong>{navigation.find((n) => n[0] === page)?.[1]}</strong>
          </div>
          <div className="top-right">
            <span className="live-dot" />{" "}
            <span className="workspace-live">Workspace live</span>
            <div className="header-divider" />
            <button
              className="icon-button notification"
              aria-label="View recent activity"
              onClick={() => setActivityOpen(!activityOpen)}
            >
              <Bell size={19} />
              {data?.activity?.length > 0 && <i />}
            </button>
            <div className="avatar admin">{initials(session.user.name)}</div>
            <div className="user-info">
              <strong>{session.user.name}</strong>
              <small>{session.user.role}</small>
            </div>
          </div>
        </header>
        {activityOpen && (
          <div className="notification-panel card">
            <div className="card-heading">
              <h3>Recent activity</h3>
              <button
                className="icon-button"
                aria-label="Close activity"
                onClick={() => setActivityOpen(false)}
              >
                <X size={17} />
              </button>
            </div>
            {(data?.activity || []).slice(0, 5).map((a: Row) => (
              <p key={a.id}>
                {a.message}
                <small>{new Date(a.date).toLocaleString()}</small>
              </p>
            ))}
            {!data?.activity?.length && <p>No recent activity.</p>}
          </div>
        )}
        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">YOUR PEOPLE. YOUR PROGRESS.</div>
              <h1>
                {page === "dashboard"
                  ? "HR dashboard"
                  : module?.title || columnLabel(page)}
              </h1>
              <p>
                {page === "dashboard"
                  ? `Welcome back, ${session.user.name.split(" ")[0]}. Here’s what’s happening with your team.`
                  : module?.description ||
                    (page === "reports"
                      ? "Turn your workforce data into clear, useful insights."
                      : "Keep your organization working the way you do.")}
              </p>
            </div>
            <div className="heading-actions">
              {page === "dashboard" ? (
                <>
                  <span className="date-chip">
                    <CalendarDays size={16} />
                    {new Date().toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                  <button
                    className="primary"
                    onClick={() => {
                      navigate("employees");
                      setModal(true);
                    }}
                  >
                    <Plus size={17} /> Add employee
                  </button>
                </>
              ) : (
                module && (
                  <>
                    <button className="secondary" onClick={() => csv(page)}>
                      <Download size={16} /> Export
                    </button>
                    <button className="primary" onClick={() => setModal(true)}>
                      <Plus size={17} /> Add {module.singular}
                    </button>
                  </>
                )
              )}
            </div>
          </div>
          {error && (
            <div className="alert error" role="alert">
              {error}
              <button onClick={() => setError("")} aria-label="Dismiss error">
                <X size={16} />
              </button>
            </div>
          )}
          {notice && (
            <div className="toast" role="status">
              <CheckCircle2 size={18} />
              {notice}
            </div>
          )}
          {loading && !data ? (
            <div className="loading-state">
              <RefreshCw className="spin" /> Loading your workspace…
            </div>
          ) : !data ? (
            <div className="empty-state">
              <h3>Workspace could not load</h3>
              <p>Check that the server is running, then try again.</p>
              <button className="primary" onClick={refresh}>
                Try again
              </button>
            </div>
          ) : (
            <>
              {page === "dashboard" && (
                <>
                  <div className="welcome-banner">
                    <div>
                      <span className="banner-tag">
                        <Sparkles size={13} /> PEOPLE FIRST, ALWAYS
                      </span>
                      <h2>
                        A great team starts with
                        <br />a connected workplace.
                      </h2>
                      <p>Everything you need to help your people thrive.</p>
                      <button onClick={() => navigate("employees")}>
                        Meet your team <ArrowRight size={15} />
                      </button>
                    </div>
                    <div className="banner-art">
                      <div className="orbit orbit-one" />
                      <div className="orbit orbit-two" />
                      <div className="floating-card float-a">
                        <span className="avatar green">✓</span>
                        <div>
                          <strong>Great work happens here</strong>
                          <small>One connected team</small>
                        </div>
                      </div>
                      <div className="big-people">
                        <div>JD</div>
                        <div>AM</div>
                        <div>SO</div>
                      </div>
                      <div className="floating-card float-b">
                        <span className="orange-dot" />
                        <strong>
                          {activeEmployees.length} people. Endless potential.
                        </strong>
                      </div>
                    </div>
                  </div>
                  <section className="kpi-grid">
                    {[
                      {
                        title: "Total employees",
                        value: data.employees.length,
                        sub: `${activeEmployees.length} active team members`,
                        Icon: Users,
                        color: "orange",
                        to: "employees",
                      },
                      {
                        title: "Present today",
                        value: present,
                        sub: `${attendance.length} attendance records today`,
                        Icon: Clock3,
                        color: "green",
                        to: "attendance",
                      },
                      {
                        title: "Pending leave",
                        value: pending.length,
                        sub: "Requests awaiting your review",
                        Icon: CalendarDays,
                        color: "purple",
                        to: "leaves",
                      },
                      {
                        title: "Monthly payroll",
                        value: money(
                          latestPayroll.reduce(
                            (s: number, p: Row) => s + p.net,
                            0,
                          ),
                        ),
                        sub: latestMonth
                          ? `Payroll for ${latestMonth}`
                          : "No payroll has been run",
                        Icon: Wallet,
                        color: "blue",
                        to: "payroll",
                      },
                    ].map((k) => (
                      <button
                        className="card kpi"
                        key={k.title}
                        onClick={() => navigate(k.to)}
                      >
                        <div className="kpi-top">
                          <span className={`metric-icon ${k.color}`}>
                            <k.Icon size={20} />
                          </span>
                          <ArrowUpRight size={17} />
                        </div>
                        <p>{k.title}</p>
                        <strong>{k.value}</strong>
                        <small>{k.sub}</small>
                      </button>
                    ))}
                  </section>
                  <section className="dashboard-middle">
                    <div className="card department-card">
                      <div className="card-heading">
                        <div>
                          <h3>Team overview</h3>
                          <p>People across your departments</p>
                        </div>
                        <button
                          className="text-button"
                          onClick={() => navigate("departments")}
                        >
                          View all <ArrowUpRight size={14} />
                        </button>
                      </div>
                      <div className="department-content">
                        <div
                          className="donut"
                          style={{ background: donutBackground(data) }}
                        >
                          <div>
                            <strong>{data.employees.length}</strong>
                            <small>Employees</small>
                          </div>
                        </div>
                        <div className="department-legend">
                          {data.departments
                            .slice(0, 5)
                            .map((d: Row, i: number) => {
                              const n = data.employees.filter(
                                (e: Row) => e.departmentId === d.id,
                              ).length;
                              return (
                                <div key={d.id}>
                                  <i
                                    style={{
                                      background: colors[i % colors.length],
                                    }}
                                  />
                                  <span>{d.name}</span>
                                  <strong>{n}</strong>
                                  <small>
                                    {data.employees.length
                                      ? Math.round(
                                          (n / data.employees.length) * 100,
                                        )
                                      : 0}
                                    %
                                  </small>
                                </div>
                              );
                            })}
                          {data.departments.length === 0 && (
                            <p>Add departments to organize your team.</p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="card attendance-card">
                      <div className="card-heading">
                        <div>
                          <h3>Today’s attendance</h3>
                          <p>
                            {new Date().toLocaleDateString("en-GB", {
                              weekday: "long",
                              day: "numeric",
                              month: "short",
                            })}
                          </p>
                        </div>
                        <span className="badge green">Today</span>
                      </div>
                      <div className="attendance-total">
                        <strong>
                          {present}
                          <span> / {activeEmployees.length}</span>
                        </strong>
                        <small>employees checked in</small>
                      </div>
                      <div className="attendance-track">
                        {["Present", "Remote", "Late", "Absent"].map((s, i) => (
                          <div
                            key={s}
                            style={{
                              width: `${attendance.length ? (attendance.filter((a: Row) => a.status === s).length / attendance.length) * 100 : 0}%`,
                              background: [
                                "#22b286",
                                "#5a8dee",
                                "#ffac4c",
                                "#f46a6a",
                              ][i],
                            }}
                          />
                        ))}
                      </div>
                      <div className="attendance-stats">
                        {["Present", "Remote", "Late", "Absent"].map((s, i) => (
                          <div key={s}>
                            <span>
                              <i
                                style={{
                                  background: [
                                    "#22b286",
                                    "#5a8dee",
                                    "#ffac4c",
                                    "#f46a6a",
                                  ][i],
                                }}
                              />
                              {s}
                            </span>
                            <strong>
                              {
                                attendance.filter((a: Row) => a.status === s)
                                  .length
                              }
                            </strong>
                          </div>
                        ))}
                      </div>
                      <button
                        className="full-link"
                        onClick={() => navigate("attendance")}
                      >
                        Manage attendance <ArrowRight size={15} />
                      </button>
                    </div>
                  </section>
                  <section className="dashboard-bottom">
                    <div className="card">
                      <div className="card-heading">
                        <div>
                          <h3>Recently joined</h3>
                          <p>Your team’s newest faces</p>
                        </div>
                        <button
                          className="text-button"
                          onClick={() => navigate("employees")}
                        >
                          All employees <ArrowUpRight size={14} />
                        </button>
                      </div>
                      <div className="mini-table">
                        <div className="mini-head">
                          <span>EMPLOYEE</span>
                          <span>DEPARTMENT</span>
                          <span>JOINED</span>
                        </div>
                        {[...data.employees]
                          .sort((a, b) => b.joinDate.localeCompare(a.joinDate))
                          .slice(0, 4)
                          .map((e: Row, i: number) => (
                            <div className="mini-row" key={e.id}>
                              <div className="person">
                                <span className={`avatar tone-${i % 4}`}>
                                  {initials(label(e))}
                                </span>
                                <div>
                                  <strong>{label(e)}</strong>
                                  <small>
                                    {display("designationId", e.designationId)}
                                  </small>
                                </div>
                              </div>
                              <span>
                                {display("departmentId", e.departmentId)}
                              </span>
                              <span>{e.joinDate}</span>
                            </div>
                          ))}
                        {!data.employees.length && (
                          <div className="empty-state">
                            Add your first employee to get started.
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="card activity-card">
                      <div className="card-heading">
                        <div>
                          <h3>Activity feed</h3>
                          <p>The latest in your workspace</p>
                        </div>
                        <span className="activity-live">Live</span>
                      </div>
                      <div className="timeline">
                        {data.activity.slice(0, 4).map((a: Row) => (
                          <div className="timeline-item" key={a.id}>
                            <span>
                              <Check size={12} />
                            </span>
                            <div>
                              <p>{a.message}</p>
                              <small>
                                {new Date(a.date).toLocaleString("en-GB", {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </small>
                            </div>
                          </div>
                        ))}
                        {!data.activity.length && (
                          <p>Your workspace activity will appear here.</p>
                        )}
                      </div>
                    </div>
                  </section>
                  <DashboardInsights data={data} navigate={navigate} />
                  <div className="quick-links">
                    <span>
                      <Sparkles size={18} /> Make your next move
                    </span>
                    <button onClick={() => navigate("jobs")}>
                      Explore open roles <ArrowRight size={14} />
                    </button>
                    <button onClick={() => navigate("training")}>
                      Plan team learning <ArrowRight size={14} />
                    </button>
                    <button onClick={() => navigate("reports")}>
                      Download reports <ArrowRight size={14} />
                    </button>
                  </div>
                </>
              )}
              {module && (
                <>
                  <div className="module-summary">
                    <span>
                      <strong>{rows.length}</strong>{" "}
                      {module.title.toLowerCase()} in your workspace
                    </span>
                    {page === "leaves" && (
                      <span className="badge orange">
                        {pending.length} awaiting approval
                      </span>
                    )}
                    {page === "payroll" && (
                      <form
                        className="payroll-run"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void mutate(
                            () =>
                              api("/payroll/run", "POST", { month: runMonth }),
                            "Payroll generated for active employees.",
                          );
                        }}
                      >
                        <label htmlFor="run-month">Payroll month</label>
                        <input
                          id="run-month"
                          aria-label="Payroll month"
                          type="month"
                          required
                          value={runMonth}
                          onChange={(e) => setRunMonth(e.target.value)}
                        />
                        <button className="primary" disabled={busy}>
                          <Wallet size={15} /> Run payroll
                        </button>
                      </form>
                    )}
                  </div>
                  <section className="card table-card">
                    <div className="table-toolbar">
                      <div className="search-field">
                        <Search size={17} />
                        <input
                          aria-label={`Search ${module.title.toLowerCase()}`}
                          placeholder={`Search ${module.title.toLowerCase()}…`}
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                        />
                      </div>
                      <div className="toolbar-right">
                        {module.fields.find((f) => f.key === statusField)
                          ?.options && (
                          <select
                            aria-label="Filter by status"
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                          >
                            <option value="">
                              All{" "}
                              {statusField === "stage" ? "stages" : "statuses"}
                            </option>
                            {module.fields
                              .find((f) => f.key === statusField)
                              ?.options?.map((o) => (
                                <option key={o}>{o}</option>
                              ))}
                          </select>
                        )}
                        {["leaves", "payroll"].includes(page) && (
                          <select
                            aria-label="Filter by status"
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                          >
                            <option value="">All statuses</option>
                            {(page === "leaves"
                              ? ["Pending", "Approved", "Rejected"]
                              : ["Draft", "Paid"]
                            ).map((o) => (
                              <option key={o}>{o}</option>
                            ))}
                          </select>
                        )}
                        <button
                          className="icon-button"
                          onClick={refresh}
                          aria-label="Refresh records"
                        >
                          <RefreshCw
                            size={17}
                            className={loading ? "spin" : ""}
                          />
                        </button>
                      </div>
                    </div>
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            {module.columns.map((c) => (
                              <th key={c}>{columnLabel(c)}</th>
                            ))}
                            <th className="actions-heading">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filtered.map((r, i) => (
                            <tr key={r.id}>
                              {module.columns.map((c, j) => (
                                <td key={c}>
                                  {["status", "stage", "type"].includes(c) ? (
                                    <Badge value={r[c]} />
                                  ) : c === "name" ||
                                    (c === "employeeId" && j === 0) ? (
                                    <div className="person">
                                      <span className={`avatar tone-${i % 4}`}>
                                        {initials(
                                          c === "name"
                                            ? label(r)
                                            : display(c, r[c]),
                                        )}
                                      </span>
                                      <div>
                                        <strong>
                                          {c === "name"
                                            ? label(r)
                                            : display(c, r[c])}
                                        </strong>
                                        {page === "employees" && (
                                          <small>{r.email}</small>
                                        )}
                                      </div>
                                    </div>
                                  ) : c === "score" ? (
                                    <div className="score">
                                      <span style={{ width: `${r.score}%` }} />
                                      <b>{r.score}/100</b>
                                    </div>
                                  ) : (
                                    display(c, r[c])
                                  )}
                                </td>
                              ))}
                              <td>
                                <div className="row-actions">
                                  {page === "leaves" &&
                                    r.status === "Pending" && (
                                      <>
                                        <button
                                          className="action-button approve"
                                          title="Approve leave"
                                          aria-label="Approve leave"
                                          disabled={busy}
                                          onClick={() =>
                                            void mutate(
                                              () =>
                                                api(
                                                  `/leaves/${r.id}/status`,
                                                  "PATCH",
                                                  { status: "Approved" },
                                                ),
                                              "Leave request approved.",
                                            )
                                          }
                                        >
                                          <Check size={16} />
                                        </button>
                                        <button
                                          className="action-button danger"
                                          title="Reject leave"
                                          aria-label="Reject leave"
                                          disabled={busy}
                                          onClick={() =>
                                            void mutate(
                                              () =>
                                                api(
                                                  `/leaves/${r.id}/status`,
                                                  "PATCH",
                                                  { status: "Rejected" },
                                                ),
                                              "Leave request rejected.",
                                            )
                                          }
                                        >
                                          <Ban size={16} />
                                        </button>
                                      </>
                                    )}
                                  {page === "payroll" && (
                                    <>
                                      <button
                                        className="action-button"
                                        title="View payslip"
                                        aria-label="View payslip"
                                        onClick={() => setPaySlip(r)}
                                      >
                                        <Printer size={16} />
                                      </button>
                                      {r.status === "Draft" && (
                                        <button
                                          className="action-button approve"
                                          title="Mark paid"
                                          aria-label="Mark paid"
                                          disabled={busy}
                                          onClick={() =>
                                            void mutate(
                                              () =>
                                                api(
                                                  `/payroll/${r.id}/status`,
                                                  "PATCH",
                                                  { status: "Paid" },
                                                ),
                                              "Payroll marked as paid.",
                                            )
                                          }
                                        >
                                          <Check size={16} />
                                        </button>
                                      )}
                                    </>
                                  )}
                                  <button
                                    disabled={
                                      (page === "payroll" &&
                                        r.status === "Paid") ||
                                      (page === "leaves" &&
                                        r.status !== "Pending")
                                    }
                                    className="action-button"
                                    aria-label={`Edit ${module.singular}`}
                                    title="Edit"
                                    onClick={() => setModal(r)}
                                  >
                                    <Pencil size={15} />
                                  </button>
                                  <button
                                    disabled={
                                      page === "payroll" && r.status === "Paid"
                                    }
                                    className="action-button danger"
                                    aria-label={`Delete ${module.singular}`}
                                    title="Delete"
                                    onClick={() => setDeleting(r)}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {!filtered.length && (
                      <div className="empty-state">
                        <div className="empty-icon">
                          <Search size={25} />
                        </div>
                        <h3>
                          {query || filter
                            ? "No matching records"
                            : `No ${module.title.toLowerCase()} yet`}
                        </h3>
                        <p>
                          {query || filter
                            ? "Try changing your search or filter."
                            : `Add your first ${module.singular} to get started.`}
                        </p>
                        {!query && !filter && (
                          <button
                            className="primary"
                            onClick={() => setModal(true)}
                          >
                            <Plus size={16} /> Add {module.singular}
                          </button>
                        )}
                      </div>
                    )}
                    <div className="table-footer">
                      Showing {filtered.length} of {rows.length} records{" "}
                      <span>PeopleFlow · {module.title}</span>
                    </div>
                  </section>
                </>
              )}
              {page === "reports" && (
                <>
                  <div className="report-intro card">
                    <FileChartColumn size={32} />
                    <div>
                      <h3>Your workforce, in perspective.</h3>
                      <p>
                        Download current records as CSV files, ready for
                        spreadsheets and presentations.
                      </p>
                    </div>
                  </div>
                  <div className="reports-grid">
                    {Object.entries(modules).map(([key, m]) => (
                      <div className="card report-card" key={key}>
                        <span className="metric-icon blue">
                          <FileChartColumn size={22} />
                        </span>
                        <h3>{m.title} report</h3>
                        <p>
                          {data[key].length} records · Current workspace data
                        </p>
                        <button className="secondary" onClick={() => csv(key)}>
                          <Download size={16} /> Download CSV
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {page === "settings" && (
                <SettingsForm
                  settings={data.settings}
                  busy={busy}
                  onSave={(values) =>
                    mutate(
                      () => api("/settings", "PUT", values),
                      "Organization settings saved.",
                    )
                  }
                />
              )}
            </>
          )}
          <footer>
            <span>
              © {new Date().getFullYear()} PeopleFlow. Built for your people.
            </span>
            <span>
              <span className="live-dot" /> All your HR, connected.
            </span>
          </footer>
        </main>
      </div>
      {modal && module && (
        <RecordForm
          key={`${page}-${modal === true ? "new" : modal.id}`}
          moduleKey={page}
          record={modal === true ? undefined : modal}
          data={data!}
          busy={busy}
          error={error}
          close={() => {
            setModal(null);
            setError("");
          }}
          save={async (values) => {
            const isEdit = modal !== true;
            const ok = await mutate(
              () =>
                api(
                  `/${page}${isEdit ? `/${modal.id}` : ""}`,
                  isEdit ? "PUT" : "POST",
                  values,
                ),
              `${columnLabel(module.singular)} ${isEdit ? "updated" : "created"}.`,
            );
            if (ok) setModal(null);
          }}
        />
      )}
      {deleting && (
        <div className="modal-overlay">
          <div
            className="modal small"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-title"
          >
            <div className="delete-icon">
              <Trash2 size={24} />
            </div>
            <h2 id="delete-title">Delete {module?.singular}?</h2>
            <p>
              This will permanently remove this record. Linked records may need
              to be removed first.
            </p>
            {error && <div className="alert error">{error}</div>}
            <div className="modal-actions">
              <button
                className="secondary"
                disabled={busy}
                onClick={() => {
                  setDeleting(null);
                  setError("");
                }}
              >
                Cancel
              </button>
              <button
                className="danger-primary"
                disabled={busy}
                onClick={async () => {
                  if (
                    await mutate(
                      () => api(`/${page}/${deleting.id}`, "DELETE"),
                      "Record deleted.",
                    )
                  )
                    setDeleting(null);
                }}
              >
                {busy ? "Deleting…" : "Delete record"}
              </button>
            </div>
          </div>
        </div>
      )}
      {paySlip && (
        <div className="modal-overlay payslip-overlay">
          <div
            className="modal payslip"
            role="dialog"
            aria-modal="true"
            aria-label="Employee payslip"
          >
            <div className="payslip-brand">
              <span className="brand-mark">
                <Users size={25} />
              </span>
              <div>
                <h2>{data?.settings.companyName}</h2>
                <p>EMPLOYEE PAYSLIP</p>
              </div>
              <button
                className="icon-button no-print"
                aria-label="Close payslip"
                onClick={() => setPaySlip(null)}
              >
                <X />
              </button>
            </div>
            <div className="payslip-details">
              <div>
                <small>EMPLOYEE</small>
                <h3>{display("employeeId", paySlip.employeeId)}</h3>
              </div>
              <div>
                <small>PAY PERIOD</small>
                <h3>{paySlip.month}</h3>
              </div>
              <Badge value={paySlip.status} />
            </div>
            {["basic", "allowances", "deductions"].map((k) => (
              <div className="payslip-line" key={k}>
                <span>{columnLabel(k)}</span>
                <strong>{money(paySlip[k])}</strong>
              </div>
            ))}
            <div className="payslip-net">
              <span>Net pay</span>
              <strong>{money(paySlip.net)}</strong>
            </div>
            <p className="muted">
              Generated from your organization’s payroll records.
            </p>
            <button className="primary no-print" onClick={() => window.print()}>
              <Printer size={17} /> Print payslip
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
const colors = [
  "#fd7348",
  "#4b87d6",
  "#39b69e",
  "#9c7bd8",
  "#f4bf58",
  "#7d91a7",
];
function donutBackground(data: Data) {
  let current = 0;
  const total = data.employees.length;
  if (!total) return "#edf0f4";
  const stops = data.departments.map((d: Row, i: number) => {
    const count = data.employees.filter(
      (e: Row) => e.departmentId === d.id,
    ).length;
    const start = current;
    current += (count / total) * 100;
    return `${colors[i % colors.length]} ${start}% ${current}%`;
  });
  return `conic-gradient(${stops.join(",")}${current < 100 ? `, #d7dde6 ${current}% 100%` : ""})`;
}
function Badge({ value }: { value: string }) {
  const cls = [
    "Active",
    "Present",
    "Approved",
    "Paid",
    "Completed",
    "Hired",
    "Available",
    "Open",
  ].includes(value)
    ? "green"
    : [
          "Pending",
          "Late",
          "Draft",
          "Applied",
          "Screening",
          "Scheduled",
          "Assigned",
        ].includes(value)
      ? "orange"
      : [
            "Rejected",
            "Absent",
            "Inactive",
            "Cancelled",
            "Repair",
            "Closed",
          ].includes(value)
        ? "red"
        : "blue";
  return (
    <span className={`badge ${cls}`}>
      <i />
      {value}
    </span>
  );
}
function Login({
  onLogin,
}: {
  onLogin: (email: string, password: string) => Promise<void>;
}) {
  const [email, setEmail] = useState("admin@peopleflow.local"),
    [password, setPassword] = useState("Demo@12345"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <div className="login-page">
      <section className="login-visual">
        <div className="brand">
          <span className="brand-mark">
            <Users />
          </span>
          <span>
            PeopleFlow<small>HR WORKSPACE</small>
          </span>
        </div>
        <div>
          <span className="banner-tag">BETTER TOGETHER</span>
          <h1>
            Great people.
            <br />
            Extraordinary
            <br />
            <em>possibilities.</em>
          </h1>
          <p>
            A connected workspace for the people
            <br />
            who make your business happen.
          </p>
          <div className="login-metrics">
            <div>
              <strong>15</strong>
              <span>connected modules</span>
            </div>
            <div>
              <strong>One</strong>
              <span>people-first workspace</span>
            </div>
          </div>
        </div>
        <small>PeopleFlow · Your people. Your progress.</small>
      </section>
      <section className="login-form-wrap">
        <form
          className="login-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              await onLogin(email, password);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <span className="metric-icon orange">
            <Users size={26} />
          </span>
          <h2>Welcome to PeopleFlow</h2>
          <p>Sign in to your HR workspace.</p>
          {error && (
            <div className="alert error" role="alert">
              {error}
            </div>
          )}
          <label>
            Email address
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>
          <button className="primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in to workspace"}
            <ArrowRight size={18} />
          </button>
          <div className="demo-note">
            <Sparkles size={18} />
            <div>
              <strong>Presentation workspace</strong>
              <p>
                Demo credentials are filled in. Your changes are saved to the
                local database.
              </p>
            </div>
          </div>
        </form>
        <small className="login-footer">
          A little less admin. A lot more human.
        </small>
      </section>
    </div>
  );
}
function RecordForm({
  moduleKey,
  record,
  data,
  busy,
  error,
  close,
  save,
}: {
  moduleKey: string;
  record?: Row;
  data: Data;
  busy: boolean;
  error: string;
  close: () => void;
  save: (values: Data) => Promise<void>;
}) {
  const module = modules[moduleKey];
  const [values, setValues] = useState<Data>(() =>
    Object.fromEntries(
      module.fields.map((f) => [
        f.key,
        record?.[f.key] ??
          f.options?.[0] ??
          (f.type === "date"
            ? today()
            : f.type === "month"
              ? month()
              : f.type === "number"
                ? 0
                : ""),
      ]),
    ),
  );
  const [localError, setLocalError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setLocalError("");
    const body = { ...record, ...values };
    module.fields
      .filter((f) => f.type === "number")
      .forEach((f) => (body[f.key] = Number(body[f.key])));
    if (moduleKey === "leaves") {
      if (values.endDate < values.startDate) {
        setLocalError("End date must be on or after start date.");
        return;
      }
      body.status = record?.status || "Pending";
    }
    if (moduleKey === "payroll") {
      body.net = body.basic + body.allowances - body.deductions;
      body.status = record?.status || "Draft";
      if (body.net < 0) {
        setLocalError("Deductions cannot exceed basic salary and allowances.");
        return;
      }
    }
    if (moduleKey === "assets" && !body.employeeId) {
      body.employeeId = "";
      body.assignedDate = "";
    }
    await save(body);
  }
  return (
    <div className="modal-overlay">
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="form-title"
        onSubmit={submit}
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">PEOPLEFLOW WORKSPACE</span>
            <h2 id="form-title">
              {record ? "Edit" : "Add"} {module.singular}
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Close form"
            onClick={close}
          >
            <X size={21} />
          </button>
        </div>
        <p className="form-intro">
          Keep your workspace records accurate and up to date.
        </p>
        {(error || localError) && (
          <div className="alert error" role="alert">
            {localError || error}
          </div>
        )}
        <div className="form-grid">
          {module.fields.map((f) => (
            <label key={f.key} className={f.type === "textarea" ? "full" : ""}>
              {f.label}
              {!f.optional && <span className="required"> *</span>}
              {f.type === "select" ? (
                <select
                  required={!f.optional}
                  value={values[f.key]}
                  onChange={(e) => {
                    const next = { ...values, [f.key]: e.target.value };
                    if (moduleKey === "employees" && f.key === "departmentId")
                      next.designationId = "";
                    setValues(next);
                  }}
                >
                  <option value="">
                    {f.optional
                      ? "Unassigned"
                      : `Select ${f.label.toLowerCase()}`}
                  </option>
                  {f.relation
                    ? (data[f.relation] || [])
                        .filter(
                          (r: Row) =>
                            !(
                              moduleKey === "employees" &&
                              f.key === "designationId" &&
                              values.departmentId
                            ) || r.departmentId === values.departmentId,
                        )
                        .map((r: Row) => (
                          <option key={r.id} value={r.id}>
                            {label(r)}
                          </option>
                        ))
                    : f.options?.map((o) => <option key={o}>{o}</option>)}
                </select>
              ) : f.type === "textarea" ? (
                <textarea
                  required={!f.optional}
                  value={values[f.key]}
                  onChange={(e) =>
                    setValues({ ...values, [f.key]: e.target.value })
                  }
                  rows={3}
                />
              ) : (
                <input
                  type={f.type}
                  required={!f.optional}
                  min={f.min}
                  max={f.max}
                  step={f.type === "number" ? "any" : undefined}
                  value={values[f.key]}
                  onChange={(e) =>
                    setValues({ ...values, [f.key]: e.target.value })
                  }
                />
              )}
            </label>
          ))}
        </div>
        {moduleKey === "payroll" && (
          <div className="calculated-pay">
            Calculated net pay{" "}
            <strong>
              {Number(values.basic) +
                Number(values.allowances) -
                Number(values.deductions)}
            </strong>
          </div>
        )}
        <div className="modal-actions">
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={close}
          >
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy
              ? "Saving…"
              : record
                ? "Save changes"
                : `Create ${module.singular}`}
          </button>
        </div>
      </form>
    </div>
  );
}
function SettingsForm({
  settings,
  busy,
  onSave,
}: {
  settings: Data;
  busy: boolean;
  onSave: (v: Data) => Promise<boolean>;
}) {
  const [values, setValues] = useState({ ...settings });
  return (
    <form
      className="card settings-card"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave({
          ...values,
          annualLeaveDays: Number(values.annualLeaveDays),
        });
      }}
    >
      <div className="card-heading">
        <div>
          <h3>Organization details</h3>
          <p>Set the basics for your PeopleFlow workspace.</p>
        </div>
        <span className="metric-icon orange">
          <Building2 size={22} />
        </span>
      </div>
      <div className="form-grid">
        <label className="full">
          Organization name
          <input
            required
            value={values.companyName}
            onChange={(e) =>
              setValues({ ...values, companyName: e.target.value })
            }
          />
        </label>
        <label>
          Currency
          <select
            value={values.currency}
            onChange={(e) => setValues({ ...values, currency: e.target.value })}
          >
            {["NGN", "USD", "GBP", "EUR"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Annual leave allowance (days)
          <input
            type="number"
            required
            min="0"
            max="365"
            value={values.annualLeaveDays}
            onChange={(e) =>
              setValues({ ...values, annualLeaveDays: e.target.value })
            }
          />
        </label>
        <label>
          Workday starts
          <input
            type="time"
            required
            value={values.workStart}
            onChange={(e) =>
              setValues({ ...values, workStart: e.target.value })
            }
          />
        </label>
        <label>
          Workday ends
          <input
            type="time"
            required
            value={values.workEnd}
            onChange={(e) => setValues({ ...values, workEnd: e.target.value })}
          />
        </label>
      </div>
      <div className="modal-actions">
        <button className="primary" disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
          <Check size={17} />
        </button>
      </div>
    </form>
  );
}
