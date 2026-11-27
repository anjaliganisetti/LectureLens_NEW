import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Download,
  Edit3,
  FileText,
  HelpCircle,
  Loader2,
  MessageSquare,
  Play,
  Save,
  Sparkles,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { api } from '../services/api';

const PIPELINE_STAGES = [
  { stage: 1, title: 'File Uploaded', detail: 'Recording saved securely to the server' },
  { stage: 2, title: 'Audio Extraction', detail: 'Preparing clean audio stream from media' },
  { stage: 3, title: 'Speech-to-Text Transcription', detail: 'Converting lecture speech into timestamped text' },
  { stage: 4, title: 'AI Content Analysis', detail: 'Identifying topics, definitions, and examples' },
  { stage: 5, title: 'Notes Generation', detail: 'Structuring headings, summary, and study guide' },
  { stage: 6, title: 'Processing Completed', detail: 'Transcript and notes ready for study' },
];

export default function ProcessingPage() {
  const { id } = useParams();
  const location = useLocation();
  const shouldAutoStart = Boolean(location.state?.autoStart);

  const [lecture, setLecture] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [activeStage, setActiveStage] = useState(1);
  const [error, setError] = useState('');

  const [showTranscript, setShowTranscript] = useState(true);
  const [editingTranscript, setEditingTranscript] = useState(false);
  const [transcriptDraft, setTranscriptDraft] = useState('');
  const [savingTranscript, setSavingTranscript] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  const [summaryLoading, setSummaryLoading] = useState(false);
  const [quickSummary, setQuickSummary] = useState('');

  const loadLecture = useCallback(async () => {
    try {
      const data = await api.getLecture(id);
      setLecture(data.lecture);
      setActiveStage(data.lecture.processing_stage || 1);
      if (data.lecture.transcript?.full_text) {
        setTranscriptDraft(data.lecture.transcript.full_text);
      }
      if (data.lecture.note?.short_summary) {
        setQuickSummary(data.lecture.note.short_summary);
      }
      return data.lecture;
    } catch (err) {
      setError(err.message || 'Unable to load lecture.');
      return null;
    } finally {
      setLoading(false);
    }
  }, [id]);

  const runProcessing = useCallback(async () => {
    setError('');
    setProcessing(true);
    setActiveStage(2);

    const progressTimer = setInterval(() => {
      setActiveStage((prev) => (prev < 5 ? prev + 1 : prev));
    }, 1800);

    try {
      const res = await api.processLecture(id);
      clearInterval(progressTimer);
      setLecture(res.lecture);
      setActiveStage(6);
      if (res.lecture.transcript?.full_text) {
        setTranscriptDraft(res.lecture.transcript.full_text);
      }
      if (res.lecture.note?.short_summary) {
        setQuickSummary(res.lecture.note.short_summary);
      }
    } catch (err) {
      clearInterval(progressTimer);
      setError(err.message || 'AI processing failed.');
      await loadLecture();
    } finally {
      setProcessing(false);
    }
  }, [id, loadLecture]);

  useEffect(() => {
    let mounted = true;
    loadLecture().then((lec) => {
      if (mounted && lec && shouldAutoStart && lec.status === 'uploaded') {
        runProcessing();
      }
    });
    return () => {
      mounted = false;
    };
  }, [loadLecture, runProcessing, shouldAutoStart]);

  const handleSaveTranscript = async () => {
    if (!transcriptDraft.trim()) return;
    setSavingTranscript(true);
    setSaveMessage('');
    try {
      const res = await api.updateTranscript(id, { full_text: transcriptDraft });
      setLecture((prev) => ({ ...prev, transcript: res.transcript }));
      setEditingTranscript(false);
      setSaveMessage('Transcript saved.');
    } catch (err) {
      setError(err.message || 'Failed to save transcript.');
    } finally {
      setSavingTranscript(false);
    }
  };

  const handleDownloadTranscript = () => {
    if (!lecture?.transcript?.full_text) return;
    const content = `${lecture.title}\nSubject: ${lecture.subject}\nLanguage: ${lecture.transcript.language}\n\n${lecture.transcript.full_text}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${lecture.title.replace(/[^a-z0-9]/gi, '_')}_transcript.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGenerateSummary = async () => {
    setSummaryLoading(true);
    setError('');
    try {
      const res = await api.summarizeLecture(id);
      setQuickSummary(res.summary);
    } catch (err) {
      setError(err.message || 'Unable to generate summary.');
    } finally {
      setSummaryLoading(false);
    }
  };

  const isCompleted = lecture?.status === 'completed';

  return (
    <DashboardLayout
      title={lecture?.title || 'AI Lecture Processing'}
      subtitle={lecture ? `${lecture.subject} · ${lecture.file_name}` : 'Pipeline status & study tools'}
    >
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-[#5145CD]" />
        </div>
      ) : (
        <div className="space-y-6">
          {error && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold">Processing Issue</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {/* Pipeline Status Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-[#172033]">AI Processing Pipeline</h2>
                <p className="text-xs text-slate-500">
                  Real-time progress from upload to structured study notes
                </p>
              </div>
              <div className="flex items-center gap-3">
                {lecture && <StatusBadge status={processing ? 'processing' : lecture.status} />}
                {!processing && !isCompleted && (
                  <button
                    type="button"
                    onClick={runProcessing}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#5145CD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA]"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{lecture?.status === 'failed' ? 'Retry Processing' : 'Start Processing'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {PIPELINE_STAGES.map((step) => {
                const done = isCompleted || activeStage > step.stage;
                const current = processing && activeStage === step.stage;

                return (
                  <div
                    key={step.stage}
                    className={`rounded-xl border p-4 transition-colors ${
                      done
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : current
                          ? 'border-[#5145CD] bg-[#5145CD]/5'
                          : 'border-slate-200 bg-[#F8F9FC]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      ) : current ? (
                        <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[#5145CD]" />
                      ) : (
                        <Circle className="h-5 w-5 shrink-0 text-slate-300" />
                      )}
                      <span className="text-sm font-bold text-[#172033]">
                        {step.stage}. {step.title}
                      </span>
                    </div>
                    <p className="mt-1.5 pl-7 text-xs text-slate-600">{step.detail}</p>
                  </div>
                );
              })}
            </div>

            {/* Post-completion Action Buttons */}
            {isCompleted && (
              <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => setShowTranscript((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#172033] hover:bg-slate-50"
                >
                  <FileText className="h-4 w-4 text-[#5145CD]" />
                  <span>{showTranscript ? 'Hide Transcript' : 'View Transcript'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleGenerateSummary}
                  disabled={summaryLoading}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#172033] hover:bg-slate-50"
                >
                  <Sparkles className="h-4 w-4 text-[#2563EB]" />
                  <span>{summaryLoading ? 'Summarizing…' : 'View Summary'}</span>
                </button>
                <Link
                  to={`/notes/${lecture.id}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#5145CD] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4338CA]"
                >
                  <FileText className="h-4 w-4" />
                  <span>View Detailed Notes</span>
                </Link>
                <Link
                  to={`/quiz/${lecture.id}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <HelpCircle className="h-4 w-4" />
                  <span>Generate Quiz</span>
                </Link>
                <Link
                  to={`/ask?lecture=${lecture.id}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#5145CD]/30 bg-[#5145CD]/10 px-4 py-2 text-sm font-semibold text-[#5145CD] hover:bg-[#5145CD]/20"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span>Ask Lecture AI</span>
                </Link>
              </div>
            )}
          </div>

          {/* Summary Panel */}
          {quickSummary && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
              <h3 className="text-base font-bold text-[#172033]">Lecture Summary</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                {quickSummary}
              </p>
            </div>
          )}

          {/* Transcript Panel */}
          {lecture?.transcript && showTranscript && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-bold text-[#172033]">
                    AI Lecture Transcript
                  </h3>
                  <p className="text-xs text-slate-500">
                    Detected Language: {lecture.transcript.language || 'English'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {saveMessage && (
                    <span className="text-xs font-semibold text-emerald-700">{saveMessage}</span>
                  )}
                  {!editingTranscript ? (
                    <button
                      type="button"
                      onClick={() => setEditingTranscript(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#172033] hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit Transcript</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSaveTranscript}
                      disabled={savingTranscript}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4338CA]"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>{savingTranscript ? 'Saving…' : 'Save Transcript'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDownloadTranscript}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#172033] hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download TXT</span>
                  </button>
                </div>
              </div>

              {editingTranscript ? (
                <textarea
                  rows={12}
                  value={transcriptDraft}
                  onChange={(e) => setTranscriptDraft(e.target.value)}
                  className="mt-4 w-full rounded-xl border border-slate-200 bg-[#F8F9FC] p-4 text-sm leading-relaxed text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
                />
              ) : (
                <div className="mt-4 space-y-5">
                  <div className="space-y-3 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                    {lecture.transcript.full_text}
                  </div>

                  {lecture.transcript.segments?.length > 0 && (
                    <div className="border-t border-slate-100 pt-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                        Timestamped Segments
                      </h4>
                      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                        {lecture.transcript.segments.map((seg, i) => (
                          <div
                            key={`${seg.timestamp}-${i}`}
                            className="flex items-start gap-3 rounded-xl bg-[#F8F9FC] p-3 text-sm"
                          >
                            <span className="shrink-0 font-mono text-xs font-semibold text-[#5145CD] mt-0.5">
                              [{seg.timestamp}]
                            </span>
                            <p className="text-slate-700 leading-relaxed">{seg.text}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
