import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  FileText,
  HelpCircle,
  MessageSquare,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { api } from '../services/api';
import { useAuth } from '../hooks/useAuth';

export default function DashboardPage() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await api.getAnalytics();
        if (active) setAnalytics(data);
      } catch (err) {
        if (active) setError(err.message || 'Failed to load dashboard data.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const summary = analytics?.summary || {
    total_lectures: 0,
    total_notes: 0,
    quizzes_completed: 0,
    average_quiz_score: 0,
  };

  const kpis = [
    {
      label: 'Total Lectures',
      value: summary.total_lectures,
      icon: BookOpen,
      accent: 'text-[#5145CD] bg-[#5145CD]/10',
    },
    {
      label: 'Total Notes',
      value: summary.total_notes,
      icon: FileText,
      accent: 'text-[#2563EB] bg-[#2563EB]/10',
    },
    {
      label: 'Quizzes Completed',
      value: summary.quizzes_completed,
      icon: CheckCircle2,
      accent: 'text-emerald-700 bg-emerald-100',
    },
    {
      label: 'Average Quiz Score',
      value: `${summary.average_quiz_score}%`,
      icon: Award,
      accent: 'text-amber-700 bg-amber-100',
    },
  ];

  const weeklyData = analytics?.weekly_activity || [];
  const recentLectures = analytics?.recent_lectures || [];
  const recentActivities = analytics?.recent_activities || [];

  return (
    <DashboardLayout
      title={`Welcome back${user?.full_name ? `, ${user.full_name.split(' ')[0]}` : ''}`}
      subtitle="Track your uploaded lectures, structured study notes, and quiz mastery."
    >
      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Backend Connection Required</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">{kpi.label}</p>
                <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${kpi.accent}`}>
                  <Icon className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold text-[#172033] tabular-nums">
                {loading ? '—' : kpi.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/upload"
          className="flex items-center justify-between rounded-2xl border border-[#5145CD]/25 bg-[#5145CD]/5 p-4 transition-colors hover:bg-[#5145CD]/10"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#5145CD] text-white">
              <Upload className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-sm font-bold text-[#172033]">Upload Lecture</p>
              <p className="text-xs text-slate-500">Audio, video, or mic</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-[#5145CD]" />
        </Link>

        <Link
          to="/notes"
          className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-colors hover:border-[#2563EB]/40"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB]/10 text-[#2563EB]">
              <FileText className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-sm font-bold text-[#172033]">Browse AI Notes</p>
              <p className="text-xs text-slate-500">Structured guides</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
        </Link>

        <Link
          to="/quiz"
          className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-colors hover:border-[#5145CD]/40"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <HelpCircle className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-sm font-bold text-[#172033]">Generate Quiz</p>
              <p className="text-xs text-slate-500">MCQs &amp; practice</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
        </Link>

        <Link
          to="/ask"
          className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-colors hover:border-[#5145CD]/40"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#5145CD]/10 text-[#5145CD]">
              <MessageSquare className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-sm font-bold text-[#172033]">Ask Lecture AI</p>
              <p className="text-xs text-slate-500">Concept Q&amp;A</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
        </Link>
      </div>

      {/* Main Grid: Weekly Chart + Recent Activities */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Weekly Learning Activity */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#172033]">Weekly Learning Activity</h2>
              <p className="text-xs text-slate-500">
                Lectures uploaded, notes generated, and quizzes completed (last 7 days)
              </p>
            </div>
          </div>

          <div className="mt-5 h-64 w-full">
            {weeklyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="lectures" name="Lectures" fill="#5145CD" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="notes" name="Notes" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="quizzes" name="Quizzes" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-[#F8F9FC] text-sm text-slate-500">
                Upload a lecture or complete a quiz to see your weekly activity chart.
              </div>
            )}
          </div>
        </div>

        {/* Recent Activities */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-[#172033]">Recent Activities</h2>
          <p className="text-xs text-slate-500">Your latest study milestones</p>

          <div className="mt-4 space-y-3">
            {recentActivities.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8F9FC] p-6 text-center text-sm text-slate-500">
                No study activity recorded yet. Start by uploading your first lecture!
              </div>
            ) : (
              recentActivities.slice(0, 6).map((act) => (
                <div
                  key={act.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-[#F8F9FC] p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#172033]">{act.title}</p>
                    <p className="text-xs text-slate-500">{act.meta}</p>
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-slate-400">
                    {act.timestamp ? new Date(act.timestamp).toLocaleDateString() : ''}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Lectures */}
      <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#172033]">Recent Lectures</h2>
            <p className="text-xs text-slate-500">Jump back into your latest classroom recordings</p>
          </div>
          <Link
            to="/lectures"
            className="text-sm font-semibold text-[#5145CD] hover:underline whitespace-nowrap"
          >
            View all
          </Link>
        </div>

        {recentLectures.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-[#F8F9FC] p-8 text-center">
            <BookOpen className="mx-auto h-9 w-9 text-slate-400" />
            <p className="mt-3 text-sm font-semibold text-[#172033]">No lectures uploaded yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Upload an MP3, WAV, M4A, or video lecture to generate transcripts, notes, and quizzes.
            </p>
            <Link
              to="/upload"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#5145CD] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4338CA]"
            >
              <Upload className="h-4 w-4" />
              <span>Upload Lecture</span>
            </Link>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {recentLectures.map((lec) => (
              <div
                key={lec.id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#172033]">{lec.title}</p>
                  <p className="text-xs text-slate-500">
                    {lec.subject} &middot; {lec.file_format} &middot;{' '}
                    {lec.created_at ? new Date(lec.created_at).toLocaleDateString() : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <StatusBadge status={lec.status} />
                  <Link
                    to={`/processing/${lec.id}`}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#172033] hover:bg-slate-50"
                  >
                    Open
                  </Link>
                  {lec.has_notes && (
                    <Link
                      to={`/notes/${lec.id}`}
                      className="rounded-lg bg-[#5145CD]/10 px-3 py-1.5 text-xs font-semibold text-[#5145CD] hover:bg-[#5145CD]/20"
                    >
                      Notes
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
