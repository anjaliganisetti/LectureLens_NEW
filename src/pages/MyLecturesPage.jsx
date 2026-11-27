import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  FileText,
  HelpCircle,
  Loader2,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { api } from '../services/api';

export default function MyLecturesPage() {
  const [lectures, setLectures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');
  const [deletingId, setDeletingId] = useState(null);

  const loadLectures = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listLectures({
        search,
        subject: subjectFilter,
        status: statusFilter,
        sort: sortOrder,
      });
      setLectures(res.lectures || []);
    } catch (err) {
      setError(err.message || 'Unable to load lectures.');
    } finally {
      setLoading(false);
    }
  }, [search, subjectFilter, statusFilter, sortOrder]);

  useEffect(() => {
    loadLectures();
  }, [loadLectures]);

  const subjects = useMemo(() => {
    const unique = new Set(lectures.map((l) => l.subject).filter(Boolean));
    return ['All', ...Array.from(unique).sort()];
  }, [lectures]);

  const handleDelete = async (id) => {
    setDeletingId(id);
    setError('');
    try {
      await api.deleteLecture(id);
      setLectures((prev) => prev.filter((l) => l.id !== id));
    } catch (err) {
      setError(err.message || 'Failed to delete lecture.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <DashboardLayout
      title="My Lectures"
      subtitle="Manage uploaded classroom recordings, transcripts, notes, and quizzes."
    >
      {error && (
        <div className="mb-6 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="mb-6 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or filename…"
            className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] py-2 pl-9 pr-3 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          aria-label="Filter by subject"
          className="rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
        >
          {subjects.map((subj) => (
            <option key={subj} value={subj}>
              {subj === 'All' ? 'All Subjects' : subj}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="completed">Completed</option>
          <option value="processing">Processing</option>
          <option value="uploaded">Uploaded</option>
          <option value="failed">Failed</option>
        </select>

        <select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          aria-label="Sort by date"
          className="rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-[#5145CD]" />
        </div>
      ) : lectures.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 text-base font-bold text-[#172033]">No matching lectures</p>
          <p className="mt-1 text-sm text-slate-500">
            Upload a new lecture recording or adjust your search filters.
          </p>
          <Link
            to="/upload"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#5145CD] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA]"
          >
            <Upload className="h-4 w-4" />
            <span>Upload Lecture</span>
          </Link>
        </div>
      ) : (
        <>
          {/* Mobile / Tablet Card Grid */}
          <div className="grid grid-cols-1 gap-4 lg:hidden">
            {lectures.map((lec) => (
              <div
                key={lec.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold text-[#172033]">{lec.title}</h3>
                    <p className="text-xs text-slate-500">
                      {lec.subject} &middot;{' '}
                      {lec.created_at ? new Date(lec.created_at).toLocaleDateString() : ''}
                    </p>
                  </div>
                  <StatusBadge status={lec.status} />
                </div>

                <p className="truncate font-mono text-xs text-slate-500">{lec.file_name}</p>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <Link
                    to={`/processing/${lec.id}`}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#172033]"
                  >
                    Open / Transcript
                  </Link>
                  <Link
                    to={`/notes/${lec.id}`}
                    className="rounded-lg bg-[#5145CD]/10 px-3 py-1.5 text-xs font-semibold text-[#5145CD]"
                  >
                    Notes
                  </Link>
                  <Link
                    to={`/quiz/${lec.id}`}
                    className="rounded-lg bg-[#2563EB]/10 px-3 py-1.5 text-xs font-semibold text-[#2563EB]"
                  >
                    Quiz
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(lec.id)}
                    disabled={deletingId === lec.id}
                    className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden lg:block overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-[#F8F9FC] text-xs font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Title</th>
                  <th className="py-3.5 px-4">Subject</th>
                  <th className="py-3.5 px-4">File</th>
                  <th className="py-3.5 px-4">Uploaded</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {lectures.map((lec) => (
                  <tr key={lec.id} className="hover:bg-[#F8F9FC]/70 transition-colors">
                    <td className="py-4 px-5 font-semibold text-[#172033] max-w-xs truncate">
                      {lec.title}
                    </td>
                    <td className="py-4 px-4 text-slate-600">{lec.subject}</td>
                    <td className="py-4 px-4 font-mono text-xs text-slate-500 max-w-[180px] truncate">
                      {lec.file_name}
                    </td>
                    <td className="py-4 px-4 text-slate-500 tabular-nums">
                      {lec.created_at ? new Date(lec.created_at).toLocaleDateString() : ''}
                    </td>
                    <td className="py-4 px-4">
                      <StatusBadge status={lec.status} />
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/processing/${lec.id}`}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#172033] hover:bg-slate-50"
                        >
                          Open
                        </Link>
                        <Link
                          to={`/notes/${lec.id}`}
                          title="View Notes"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#5145CD]/10 px-2.5 py-1.5 text-xs font-semibold text-[#5145CD] hover:bg-[#5145CD]/20"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>Notes</span>
                        </Link>
                        <Link
                          to={`/quiz/${lec.id}`}
                          title="Generate Quiz"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB]/10 px-2.5 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-[#2563EB]/20"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                          <span>Quiz</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(lec.id)}
                          disabled={deletingId === lec.id}
                          aria-label={`Delete ${lec.title}`}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
