import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  Download,
  Edit3,
  FileText,
  Loader2,
  Printer,
  RefreshCw,
  Save,
  Search,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { api } from '../services/api';

function noteToPlainText(note, title, subject) {
  const lines = [
    title || note.lecture_title || 'Lecture Notes',
    `Subject: ${subject || note.lecture_subject || ''}`,
    `Generated: ${note.created_at ? new Date(note.created_at).toLocaleDateString() : ''}`,
    '',
    '=== SHORT SUMMARY ===',
    note.short_summary || '',
    '',
    '=== INTRODUCTION ===',
    note.introduction || '',
    '',
    '=== MAIN TOPICS ===',
    ...(note.main_topics || []).flatMap((t) => [
      `\n# ${t.title}`,
      t.subheadings?.length ? `Subtopics: ${t.subheadings.join(', ')}` : '',
      t.content || '',
    ]),
    '',
    '=== DETAILED EXPLANATION ===',
    note.detailed_explanation || '',
    '',
    '=== IMPORTANT DEFINITIONS ===',
    ...(note.important_definitions || []).map((d) => `- ${d.term}: ${d.definition}`),
    '',
    '=== KEY POINTS ===',
    ...(note.key_points || []).map((kp) => `- ${kp}`),
    '',
    '=== EXAMPLES ===',
    ...(note.examples || []).map((ex) => `- ${ex}`),
    '',
    '=== CONCLUSION ===',
    note.conclusion || '',
  ];
  return lines.join('\n');
}

export default function NotesPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [lectures, setLectures] = useState([]);
  const [selectedLectureId, setSelectedLectureId] = useState(id || '');
  const [note, setNote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    let active = true;
    async function loadLectures() {
      try {
        const res = await api.listLectures();
        if (!active) return;
        setLectures(res.lectures || []);
        if (!id && res.lectures?.length > 0) {
          const withNotes = res.lectures.find((l) => l.has_notes) || res.lectures[0];
          setSelectedLectureId(String(withNotes.id));
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load lectures.');
      } finally {
        if (active && !id) setLoading(false);
      }
    }
    loadLectures();
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (id) setSelectedLectureId(id);
  }, [id]);

  const loadNoteForLecture = useCallback(async (lectureId) => {
    if (!lectureId) {
      setNote(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    setStatusMessage('');
    setIsEditing(false);
    try {
      const res = await api.getLectureNotes(lectureId);
      setNote(res.note);
      setDraft(res.note);
    } catch (err) {
      if (err.status === 404) {
        setNote(null);
        setDraft(null);
      } else {
        setError(err.message || 'Failed to load study notes.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedLectureId) {
      loadNoteForLecture(selectedLectureId);
    }
  }, [selectedLectureId, loadNoteForLecture]);

  const activeLecture = useMemo(
    () => lectures.find((l) => String(l.id) === String(selectedLectureId)),
    [lectures, selectedLectureId]
  );

  const handleGenerateNotes = async () => {
    if (!selectedLectureId) return;
    setGenerating(true);
    setError('');
    setStatusMessage('');
    try {
      const res = await api.generateNotes(selectedLectureId);
      setNote(res.note);
      setDraft(res.note);
      setStatusMessage('AI study notes generated.');
    } catch (err) {
      setError(err.message || 'Failed to generate notes.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!note || !draft) return;
    setSaving(true);
    setError('');
    try {
      const res = await api.updateNote(note.id, {
        short_summary: draft.short_summary,
        introduction: draft.introduction,
        main_topics: draft.main_topics,
        detailed_explanation: draft.detailed_explanation,
        important_definitions: draft.important_definitions,
        key_points: draft.key_points,
        examples: draft.examples,
        conclusion: draft.conclusion,
      });
      setNote(res.note);
      setDraft(res.note);
      setIsEditing(false);
      setStatusMessage('Notes saved to database.');
    } catch (err) {
      setError(err.message || 'Failed to save edited notes.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    if (!note) return;
    const text = noteToPlainText(note, activeLecture?.title, activeLecture?.subject);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    if (!note) return;
    const text = noteToPlainText(note, activeLecture?.title, activeLecture?.subject);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(note.lecture_title || 'lecture_notes').replace(/[^a-z0-9]/gi, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = () => {
    window.print();
  };

  const query = searchTerm.trim().toLowerCase();
  const filteredTopics = useMemo(() => {
    if (!note?.main_topics) return [];
    if (!query) return note.main_topics;
    return note.main_topics.filter(
      (t) =>
        t.title?.toLowerCase().includes(query) ||
        t.content?.toLowerCase().includes(query) ||
        t.subheadings?.some((s) => s.toLowerCase().includes(query))
    );
  }, [note, query]);

  const filteredDefinitions = useMemo(() => {
    if (!note?.important_definitions) return [];
    if (!query) return note.important_definitions;
    return note.important_definitions.filter(
      (d) =>
        d.term?.toLowerCase().includes(query) ||
        d.definition?.toLowerCase().includes(query)
    );
  }, [note, query]);

  const filteredKeyPoints = useMemo(() => {
    if (!note?.key_points) return [];
    if (!query) return note.key_points;
    return note.key_points.filter((kp) => kp.toLowerCase().includes(query));
  }, [note, query]);

  return (
    <DashboardLayout
      title="AI Notes"
      subtitle="Structured academic study notes, definitions, and downloadable guides."
    >
      {/* Controls Bar */}
      <div className="no-print mb-6 flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center flex-1">
          <select
            value={selectedLectureId}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedLectureId(nextId);
              navigate(nextId ? `/notes/${nextId}` : '/notes');
            }}
            aria-label="Select lecture"
            className="w-full sm:w-72 rounded-xl border border-slate-200 bg-[#F8F9FC] px-3.5 py-2 text-sm font-medium text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
          >
            {lectures.length === 0 ? (
              <option value="">No lectures uploaded yet</option>
            ) : (
              lectures.map((lec) => (
                <option key={lec.id} value={lec.id}>
                  {lec.title} ({lec.subject})
                </option>
              ))
            )}
          </select>

          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search topics or definitions…"
              className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] py-2 pl-9 pr-3 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {note && (
          <div className="flex flex-wrap items-center gap-2">
            {!isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#172033] hover:bg-slate-50"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Notes</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    setDraft(note);
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-3 py-2 text-xs font-semibold text-white hover:bg-[#4338CA]"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? 'Saving…' : 'Save Notes'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#172033] hover:bg-slate-50"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Notes'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadTxt}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#172033] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>TXT</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Download PDF</span>
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="no-print mb-6 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {statusMessage && (
        <div className="no-print mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {statusMessage}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-[#5145CD]" />
        </div>
      ) : lectures.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 text-base font-bold text-[#172033]">No lectures available</p>
          <p className="mt-1 text-sm text-slate-500">
            Upload and process a lecture first to view structured AI study notes.
          </p>
          <Link
            to="/upload"
            className="mt-4 inline-flex rounded-xl bg-[#5145CD] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA]"
          >
            Upload Lecture
          </Link>
        </div>
      ) : !note ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center shadow-sm">
          <FileText className="mx-auto h-10 w-10 text-[#5145CD]" />
          <h2 className="mt-3 text-lg font-bold text-[#172033]">
            Notes not generated yet for &ldquo;{activeLecture?.title}&rdquo;
          </h2>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            {activeLecture?.has_transcript
              ? 'Your lecture transcript is ready. Generate structured study notes now.'
              : 'First process this lecture to transcribe the audio before generating notes.'}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            {activeLecture?.has_transcript ? (
              <button
                type="button"
                onClick={handleGenerateNotes}
                disabled={generating}
                className="inline-flex items-center gap-2 rounded-xl bg-[#5145CD] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-60"
              >
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                <span>{generating ? 'Generating Notes…' : 'Generate AI Notes'}</span>
              </button>
            ) : (
              <Link
                to={`/processing/${selectedLectureId}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#5145CD] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA]"
              >
                <span>Open Processing Page</span>
              </Link>
            )}
          </div>
        </div>
      ) : (
        /* Document-style Structured Notes Sheet */
        <article className="print-document mx-auto max-w-4xl rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-10 shadow-sm space-y-8">
          {/* Document Header */}
          <header className="border-b border-slate-200 pb-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-[#5145CD]">
              <span>{note.lecture_subject || activeLecture?.subject}</span>
              <span className="font-mono text-slate-500">
                Generated {note.created_at ? new Date(note.created_at).toLocaleDateString() : ''}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-extrabold text-[#172033] sm:text-3xl">
              {note.lecture_title || activeLecture?.title}
            </h1>
          </header>

          {/* Short Summary */}
          <section className="rounded-xl bg-[#F8F9FC] border border-slate-200/80 p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#5145CD]">
              Short Summary
            </h2>
            {isEditing ? (
              <textarea
                rows={4}
                value={draft.short_summary}
                onChange={(e) => setDraft({ ...draft, short_summary: e.target.value })}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-[#172033] focus:border-[#5145CD] focus:outline-none"
              />
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-[#172033] sm:text-base">
                {note.short_summary}
              </p>
            )}
          </section>

          {/* Introduction */}
          <section>
            <h2 className="text-lg font-bold text-[#172033]">Introduction</h2>
            {isEditing ? (
              <textarea
                rows={4}
                value={draft.introduction}
                onChange={(e) => setDraft({ ...draft, introduction: e.target.value })}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-[#F8F9FC] p-3 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
              />
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-slate-700 sm:text-base whitespace-pre-line">
                {note.introduction}
              </p>
            )}
          </section>

          {/* Main Topics */}
          {filteredTopics.length > 0 && (
            <section className="space-y-5">
              <h2 className="text-lg font-bold text-[#172033]">Main Topics</h2>
              <div className="space-y-4">
                {filteredTopics.map((topic, idx) => (
                  <div
                    key={`${topic.title}-${idx}`}
                    className="rounded-xl border border-slate-200/80 p-5"
                  >
                    <h3 className="text-base font-bold text-[#5145CD]">
                      {idx + 1}. {topic.title}
                    </h3>
                    {topic.subheadings?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {topic.subheadings.map((sub) => (
                          <span
                            key={sub}
                            className="text-xs font-semibold text-slate-600 bg-slate-100 rounded-md px-2.5 py-1"
                          >
                            {sub}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="mt-3 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                      {topic.content}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Detailed Explanation */}
          <section>
            <h2 className="text-lg font-bold text-[#172033]">Detailed Explanation</h2>
            {isEditing ? (
              <textarea
                rows={7}
                value={draft.detailed_explanation}
                onChange={(e) => setDraft({ ...draft, detailed_explanation: e.target.value })}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-[#F8F9FC] p-3 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
              />
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-slate-700 sm:text-base whitespace-pre-line">
                {note.detailed_explanation}
              </p>
            )}
          </section>

          {/* Important Definitions */}
          {filteredDefinitions.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-[#172033]">Important Definitions</h2>
              <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filteredDefinitions.map((item, idx) => (
                  <div
                    key={`${item.term}-${idx}`}
                    className="rounded-xl border border-slate-200/80 bg-[#F8F9FC] p-4"
                  >
                    <dt className="text-sm font-bold text-[#172033]">{item.term}</dt>
                    <dd className="mt-1 text-sm leading-relaxed text-slate-600">
                      {item.definition}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* Key Points */}
          {filteredKeyPoints.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-[#172033]">Key Points</h2>
              {isEditing ? (
                <textarea
                  rows={5}
                  value={(draft.key_points || []).join('\n')}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      key_points: e.target.value.split('\n').filter((line) => line.trim() !== ''),
                    })
                  }
                  placeholder="One key point per line"
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-[#F8F9FC] p-3 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
                />
              ) : (
                <ul className="mt-3 space-y-2 list-disc pl-5 text-sm leading-relaxed text-slate-700 sm:text-base">
                  {filteredKeyPoints.map((kp, idx) => (
                    <li key={idx}>{kp}</li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Examples */}
          {note.examples?.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-[#172033]">Examples</h2>
              <ul className="mt-3 space-y-2">
                {note.examples.map((ex, idx) => (
                  <li
                    key={idx}
                    className="rounded-xl border border-slate-200/80 bg-[#F8F9FC] px-4 py-3 text-sm text-slate-700"
                  >
                    {ex}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Conclusion */}
          <section className="border-t border-slate-200 pt-6">
            <h2 className="text-lg font-bold text-[#172033]">Conclusion</h2>
            {isEditing ? (
              <textarea
                rows={4}
                value={draft.conclusion}
                onChange={(e) => setDraft({ ...draft, conclusion: e.target.value })}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-[#F8F9FC] p-3 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
              />
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-slate-700 sm:text-base whitespace-pre-line">
                {note.conclusion}
              </p>
            )}
          </section>
        </article>
      )}
    </DashboardLayout>
  );
}
