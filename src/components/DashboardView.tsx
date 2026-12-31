import { useEffect, useRef } from 'react';
import {
  Chart,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  DoughnutController,
  ArcElement,
} from 'chart.js';
import { Award, Download, LayoutTemplate, TrendingUp, Users } from 'lucide-react';
import type { CertificateRecord, DashboardStats } from '../types';
import { formatReadableDate } from '../utils/certificateLogic';

Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  DoughnutController,
  ArcElement,
);

interface DashboardViewProps {
  stats: DashboardStats | null;
  loading: boolean;
  onQuickGenerate: () => void;
  onViewAllCertificates: () => void;
  onDownloadPdf: (cert: CertificateRecord) => void;
}

export function DashboardView({
  stats,
  loading,
  onQuickGenerate,
  onViewAllCertificates,
  onDownloadPdf,
}: DashboardViewProps) {
  const barCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const doughnutCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const barChartRef = useRef<Chart | null>(null);
  const doughnutChartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!stats || !barCanvasRef.current) return;
    if (barChartRef.current) {
      barChartRef.current.destroy();
    }
    barChartRef.current = new Chart(barCanvasRef.current, {
      type: 'bar',
      data: {
        labels: stats.monthlySeries.map((m) => m.label),
        datasets: [
          {
            label: 'Certificates Issued',
            data: stats.monthlySeries.map((m) => m.count),
            backgroundColor: 'rgba(99, 102, 241, 0.78)',
            hoverBackgroundColor: 'rgba(124, 58, 237, 0.92)',
            borderRadius: 10,
            maxBarThickness: 42,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1E293B',
            padding: 10,
            cornerRadius: 10,
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#64748B', font: { family: 'Plus Jakarta Sans', size: 12 } },
          },
          y: {
            beginAtZero: true,
            ticks: {
              precision: 0,
              color: '#64748B',
              font: { family: 'JetBrains Mono', size: 11 },
            },
            grid: { color: 'rgba(148, 163, 184, 0.18)' },
          },
        },
      },
    });
    return () => {
      barChartRef.current?.destroy();
      barChartRef.current = null;
    };
  }, [stats]);

  useEffect(() => {
    if (!stats || !doughnutCanvasRef.current) return;
    if (doughnutChartRef.current) {
      doughnutChartRef.current.destroy();
    }
    doughnutChartRef.current = new Chart(doughnutCanvasRef.current, {
      type: 'doughnut',
      data: {
        labels: stats.templateBreakdown.map((t) => t.name.replace(' Certificate', '')),
        datasets: [
          {
            data: stats.templateBreakdown.map((t) => t.count),
            backgroundColor: stats.templateBreakdown.map((t) => t.color),
            borderWidth: 2,
            borderColor: 'rgba(255,255,255,0.9)',
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              boxWidth: 8,
              color: '#475569',
              font: { family: 'Plus Jakarta Sans', size: 11 },
            },
          },
        },
      },
    });
    return () => {
      doughnutChartRef.current?.destroy();
      doughnutChartRef.current = null;
    };
  }, [stats]);

  if (loading || !stats) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="glass-surface h-28 animate-pulse rounded-2xl p-5" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="glass-surface h-80 animate-pulse rounded-3xl lg:col-span-8" />
          <div className="glass-surface h-80 animate-pulse rounded-3xl lg:col-span-4" />
        </div>
      </div>
    );
  }

  const kpis = [
    {
      label: 'Total Certificates',
      value: stats.totalCertificates,
      meta: 'Issued & archived',
      icon: Award,
      iconClass: 'bg-indigo-100 text-indigo-600',
    },
    {
      label: 'Total Students',
      value: stats.totalStudents,
      meta: 'Registered recipients',
      icon: Users,
      iconClass: 'bg-violet-100 text-violet-600',
    },
    {
      label: 'Active Templates',
      value: stats.totalTemplates,
      meta: 'Built-in & custom',
      icon: LayoutTemplate,
      iconClass: 'bg-sky-100 text-sky-600',
    },
    {
      label: 'Issued This Month',
      value: stats.certificatesThisMonth,
      meta: 'Current calendar month',
      icon: TrendingUp,
      iconClass: 'bg-emerald-100 text-emerald-600',
    },
  ];

  return (
    <div className="space-y-5">
      {/* KPI Grid */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <article key={kpi.label} className="glass-surface glass-card-interactive rounded-2xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                  <p className="font-mono-data mt-2 text-3xl font-bold tracking-tight text-slate-900">
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{kpi.meta}</p>
                </div>
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${kpi.iconClass}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="glass-surface rounded-3xl p-6 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Monthly Certificate Generation</h2>
              <p className="text-xs text-slate-500">Live counts grouped from issued certificate dates</p>
            </div>
            <span className="font-mono-data text-xs font-medium text-slate-500">
              Last 6 months
            </span>
          </div>
          <div className="relative h-64 w-full">
            <canvas ref={barCanvasRef} aria-label="Monthly certificate generation bar chart" />
          </div>
        </div>

        <div className="glass-surface rounded-3xl p-6 lg:col-span-4">
          <h2 className="text-base font-bold text-slate-900">Template Usage</h2>
          <p className="mb-4 text-xs text-slate-500">Distribution across designs</p>
          {stats.templateBreakdown.length > 0 ? (
            <div className="relative h-64 w-full">
              <canvas ref={doughnutCanvasRef} aria-label="Template distribution chart" />
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">
              No certificates issued yet.
            </div>
          )}
        </div>
      </section>

      {/* Recent Certificates + Activity Panel */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="glass-surface rounded-3xl p-6 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Recent Certificates</h2>
              <p className="text-xs text-slate-500">Latest credentials saved to the database</p>
            </div>
            <button
              type="button"
              onClick={onViewAllCertificates}
              className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200/70 text-xs font-semibold text-slate-500">
                  <th className="pb-3 pr-4">Recipient</th>
                  <th className="pb-3 pr-4">Certificate ID</th>
                  <th className="pb-3 pr-4">Course</th>
                  <th className="pb-3 pr-4">Issued</th>
                  <th className="pb-3 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50">
                {stats.recentCertificates.map((cert) => (
                  <tr key={cert.id} className="transition-colors hover:bg-white/50">
                    <td className="py-3 pr-4 font-medium text-slate-900">{cert.studentName}</td>
                    <td className="font-mono-data py-3 pr-4 text-xs text-indigo-700">{cert.certificateCode}</td>
                    <td className="py-3 pr-4 text-slate-600">{cert.courseName}</td>
                    <td className="font-mono-data py-3 pr-4 text-xs text-slate-500">
                      {formatReadableDate(cert.issueDate)}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        aria-label={`Download PDF for ${cert.studentName}`}
                        onClick={() => onDownloadPdf(cert)}
                        className="btn-liquid-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        PDF
                      </button>
                    </td>
                  </tr>
                ))}
                {stats.recentCertificates.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                      No certificates generated yet. Click Issue New Certificate to create your first one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-surface rounded-3xl p-6 lg:col-span-4">
          <h2 className="text-base font-bold text-slate-900">Recent Activity</h2>
          <p className="mb-4 text-xs text-slate-500">Latest workspace events</p>
          <ul className="space-y-3">
            {stats.recentActivity.slice(0, 6).map((log) => (
              <li key={log.id} className="border-b border-slate-200/50 pb-3 last:border-b-0 last:pb-0">
                <p className="text-xs font-medium leading-snug text-slate-800">{log.details}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {log.actor} · {log.createdAt.slice(0, 16).replace('T', ' ')}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
