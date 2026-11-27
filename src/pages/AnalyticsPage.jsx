import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  FileText,
  Loader2,
} from 'lucide-react';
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
import DashboardLayout from '../layouts/DashboardLayout';
import { api } from '../services/api';

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.getAnalytics();
        if (active) setAnalytics(res);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load analytics.');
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
  const weeklyActivity = analytics?.weekly_activity || [];
  const quizPerformance = analytics?.quiz_performance || [];
  const recentResults = analytics?.recent_quiz_results || [];

  return (
    <DashboardLayout
      title="Learning Analytics"
      subtitle="Monitor your study consistency, note generation, and quiz performance trends."
    >
      {error && (
        <div className="mb-6 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-[#5145CD]" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Metrics Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-sm text-slate-500">
                <span>Uploaded Lectures</span>
                <BookOpen className="h-4.5 w-4.5 text-[#5145CD]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#172033] tabular-nums">
                {summary.total_lectures}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-sm text-slate-500">
                <span>Generated Notes</span>
                <FileText className="h-4.5 w-4.5 text-[#2563EB]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#172033] tabular-nums">
                {summary.total_notes}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-sm text-slate-500">
                <span>Quizzes Completed</span>
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#172033] tabular-nums">
                {summary.quizzes_completed}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-sm text-slate-500">
                <span>Average Score</span>
                <Award className="h-4.5 w-4.5 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#5145CD] tabular-nums">
                {summary.average_quiz_score}%
              </p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-[#172033]">Quiz Score Trend (%)</h2>
              <p className="text-xs text-slate-500">Performance across your recent quiz attempts</p>
              <div className="mt-4 h-64 w-full">
                {quizPerformance.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={quizPerformance} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#5145CD" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#5145CD" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="score"
                        name="Score %"
                        stroke="#5145CD"
                        strokeWidth={2.5}
                        fill="url(#scoreGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-[#F8F9FC] text-sm text-slate-500">
                    Complete a quiz to track your score progression.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-[#172033]">Weekly Study Output</h2>
              <p className="text-xs text-slate-500">Daily lectures, notes, and quizzes</p>
              <div className="mt-4 h-64 w-full">
                {weeklyActivity.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={weeklyActivity} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Bar dataKey="lectures" name="Lectures" fill="#5145CD" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="notes" name="Notes" fill="#2563EB" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="quizzes" name="Quizzes" fill="#10B981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-[#F8F9FC] text-sm text-slate-500">
                    No activity data yet.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Quiz History Table */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[#5145CD]" />
              <h2 className="text-base font-bold text-[#172033]">Quiz Attempt History</h2>
            </div>

            {recentResults.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No quizzes submitted yet.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pr-4">Quiz</th>
                      <th className="py-3 px-4">Lecture</th>
                      <th className="py-3 px-4">Score</th>
                      <th className="py-3 px-4">Percentage</th>
                      <th className="py-3 pl-4">Completed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentResults.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 pr-4 font-semibold text-[#172033]">{r.quiz_title}</td>
                        <td className="py-3 px-4 text-slate-600">{r.lecture_title}</td>
                        <td className="py-3 px-4 tabular-nums">
                          {r.score} / {r.total_questions}
                        </td>
                        <td className="py-3 px-4 font-bold text-[#5145CD] tabular-nums">
                          {r.percentage}%
                        </td>
                        <td className="py-3 pl-4 text-slate-500 tabular-nums">
                          {r.completed_at ? new Date(r.completed_at).toLocaleDateString() : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
