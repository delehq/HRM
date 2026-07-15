import { ArrowUpRight, BriefcaseBusiness } from "lucide-react";
import type { Row } from "./schema";
type Props = { data: Record<string, any>; navigate: (page: string) => void };
export default function DashboardInsights({ data, navigate }: Props) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - 6 + i);
    const key = date.toLocaleDateString("en-CA");
    return {
      key,
      label: date.toLocaleDateString("en", { weekday: "short" }),
      count: data.attendance.filter(
        (r: Row) => r.date === key && r.status !== "Absent",
      ).length,
    };
  });
  const max = Math.max(1, ...days.map((d) => d.count));
  const stages = ["Applied", "Screening", "Interview", "Offer", "Hired"];
  const stageColors = ["#6495de", "#a58bd9", "#efb85b", "#f88e68", "#59b89b"];
  const openJobs = data.jobs.filter((r: Row) => r.status === "Open");
  return (
    <section className="insights-grid">
      <div className="card weekly-attendance">
        <div className="card-heading">
          <div>
            <h3>Attendance this week</h3>
            <p>Check-ins across the last seven days</p>
          </div>
          <button
            className="text-button"
            onClick={() => navigate("attendance")}
          >
            View records <ArrowUpRight size={14} />
          </button>
        </div>
        <div
          className="weekly-chart"
          role="img"
          aria-label={days
            .map((d) => `${d.label}: ${d.count} check-ins`)
            .join(", ")}
        >
          {days.map((d) => (
            <div className="chart-column" key={d.key}>
              <strong>{d.count}</strong>
              <div className="bar-track">
                <div style={{ height: `${(d.count / max) * 100}%` }} />
              </div>
              <span>{d.label}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="card recruitment-card">
        <div className="card-heading">
          <div>
            <h3>Recruitment pipeline</h3>
            <p>Your next great teammates</p>
          </div>
          <button
            className="text-button"
            onClick={() => navigate("candidates")}
          >
            View candidates <ArrowUpRight size={14} />
          </button>
        </div>
        <div className="pipeline-total">
          <span className="metric-icon blue">
            <BriefcaseBusiness size={20} />
          </span>
          <div>
            <strong>{openJobs.length} open roles</strong>
            <small>
              {openJobs.reduce((sum: number, r: Row) => sum + r.openings, 0)}{" "}
              positions to fill
            </small>
          </div>
          <button className="text-button" onClick={() => navigate("jobs")}>
            Manage roles <ArrowUpRight size={14} />
          </button>
        </div>
        <div className="pipeline-track">
          {stages.map((s, i) => {
            const count = data.candidates.filter(
              (r: Row) => r.stage === s,
            ).length;
            return (
              <div
                key={s}
                style={{ flex: count || 0.15, background: stageColors[i] }}
                title={`${s}: ${count}`}
              />
            );
          })}
        </div>
        <div className="pipeline-stats">
          {stages.map((s, i) => (
            <div key={s}>
              <span style={{ color: stageColors[i] }}>
                {data.candidates.filter((r: Row) => r.stage === s).length}
              </span>
              <small>{s}</small>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
