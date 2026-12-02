import { useId, type ReactNode } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  stages,
  stageNames,
  type DashboardSummary,
  type DashboardFunnelItem,
  type DashboardStackDemandItem,
  type DashboardTimelineItem,
} from './domain';
import { useResource } from './data';
import { Loading, Notice } from './ui';
import './dashboard.css';

function ChartPanel({
  title,
  pending,
  error,
  columns,
  rows,
  children,
}: {
  title: string;
  pending: boolean;
  error: unknown;
  columns: string[];
  rows: (string | number)[][];
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="panel chart-panel" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <Notice error={error} />
      {pending ? (
        <Loading />
      ) : rows.length ? (
        <>
          <div className="chart" aria-hidden="true">
            {children}
          </div>
          <details>
            <summary>View data table</summary>
            <div className="table-wrap">
              <table aria-label={title}>
                <thead>
                  <tr>
                    {columns.map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row[0]}>
                      {row.map((cell, i) => (
                        <td key={i}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : (
        !error && <p>No data available.</p>
      )}
    </section>
  );
}

export default function Dashboard() {
  const summary = useResource<DashboardSummary>('/dashboard/summary');
  const funnel = useResource<DashboardFunnelItem[]>('/dashboard/funnel');
  const demand = useResource<DashboardStackDemandItem[]>(
    '/dashboard/stack-demand',
  );
  const timeline = useResource<DashboardTimelineItem[]>(
    '/dashboard/timeline?days=30',
  );
  const metrics =
    summary.data &&
    ([
      ['Open vacancies', summary.data.openVacancies],
      ['Candidates', summary.data.totalCandidates],
      ['Active applications', summary.data.activeApplications],
      ['Offers this month', summary.data.offersThisMonth],
      ['Rejections this month', summary.data.rejectedThisMonth],
      [
        'Average active score',
        summary.data.avgScoreActive.toLocaleString('en-US', {
          maximumFractionDigits: 1,
        }),
      ],
    ] as const);
  const steps = (funnel.data ?? []).map((f) => ({
    ...f,
    name: stageNames[f.stage],
  }));
  const stacks = demand.data ?? [];
  const days = timeline.data ?? [];
  return (
    <>
      <div>
        <h1>Dashboard</h1>
        <p className="muted">
          The API caches summary totals for up to 30 seconds.
        </p>
      </div>
      <Notice error={summary.error} />
      {summary.isPending ? (
        <Loading />
      ) : (
        metrics && (
          <dl className="metrics">
            {metrics.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )
      )}
      {summary.data && (
        <section className="panel">
          <h2>Applications by current stage</h2>
          <dl className="stage-counts">
            {stages.map((stage) => (
              <div key={stage}>
                <dt>{stageNames[stage]}</dt>
                <dd>{summary.data.applicationsByStage[stage] ?? 0}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <div className="charts">
        <ChartPanel
          title="Application funnel"
          pending={funnel.isPending}
          error={funnel.error}
          columns={['Stage', 'Applications', 'Conversion']}
          rows={steps.map((f) => [f.name, f.count, f.conversionPct + '%'])}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              accessibilityLayer={false}
              layout="vertical"
              data={steps}
              margin={{ left: 4, right: 18 }}
            >
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey="name" width={85} />
              <Tooltip />
              <Bar
                dataKey="count"
                name="Applications"
                fill="#298777"
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>
        <ChartPanel
          title="Stack demand"
          pending={demand.isPending}
          error={demand.error}
          columns={['Stack', 'Open vacancies', 'Active applications']}
          rows={stacks.map((s) => [
            s.stack,
            s.openVacancies,
            s.activeApplications,
          ])}
        >
          <p className="legend">
            <span>Open vacancies</span>
            <span>Active applications</span>
          </p>
          <ResponsiveContainer width="100%" height="85%">
            <BarChart accessibilityLayer={false} data={stacks}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="stack" />
              <YAxis allowDecimals={false} width={32} />
              <Tooltip />
              <Bar
                name="Open vacancies"
                dataKey="openVacancies"
                fill="#298777"
              />
              <Bar
                name="Active applications"
                dataKey="activeApplications"
                fill="#6a81c5"
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>
      </div>
      <ChartPanel
        title="Applications and offers · last 30 days"
        pending={timeline.isPending}
        error={timeline.error}
        columns={['Date', 'Applications', 'Offers']}
        rows={days.map((d) => [d.date, d.applications, d.offers])}
      >
        <p className="legend">
          <span>Applications</span>
          <span>Offers</span>
        </p>
        <ResponsiveContainer width="100%" height="85%">
          <AreaChart accessibilityLayer={false} data={days}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              tickFormatter={(value) => String(value).slice(5)}
              minTickGap={22}
            />
            <YAxis allowDecimals={false} width={32} />
            <Tooltip />
            <Area
              dataKey="applications"
              name="Applications"
              stroke="#298777"
              fill="#298777"
              fillOpacity={0.19}
            />
            <Area
              dataKey="offers"
              name="Offers"
              stroke="#6a81c5"
              fill="#6a81c5"
              fillOpacity={0.18}
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartPanel>
    </>
  );
}
