import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { api } from '../services/api';

const EXAMPLE_PROMPTS = [
  'Explain the main concepts covered in simple English.',
  'What are the most important definitions in this lecture?',
  'Which topics from this lecture are most likely on an exam?',
  'Summarize the real-world examples discussed in class.',
];

export default function AskAiPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialLecture = searchParams.get('lecture') || '';

  const [lectures, setLectures] = useState([]);
  const [selectedLectureId, setSelectedLectureId] = useState(initialLecture);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    let active = true;
    async function loadLectures() {
      try {
        const res = await api.listLectures();
        if (!active) return;
        const lecs = res.lectures || [];
        setLectures(lecs);
        if (!initialLecture && lecs.length > 0) {
          const ready = lecs.find((l) => l.has_transcript) || lecs[0];
          setSelectedLectureId(String(ready.id));
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load lectures.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadLectures();
    return () => {
      active = false;
    };
  }, [initialLecture]);

  const loadHistory = useCallback(async (lectureId) => {
    if (!lectureId) {
      setMessages([]);
      return;
    }
    setError('');
    try {
      const res = await api.getChatHistory(lectureId);
      setMessages(res.messages || []);
    } catch (err) {
      setError(err.message || 'Failed to load chat history.');
    }
  }, []);

  useEffect(() => {
    if (selectedLectureId) {
      loadHistory(selectedLectureId);
    }
  }, [selectedLectureId, loadHistory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSend = async (customPrompt = null) => {
    const text = (customPrompt ?? question).trim();
    if (!text || !selectedLectureId || sending) return;

    setError('');
    setSending(true);
    if (!customPrompt) setQuestion('');

    try {
      const res = await api.askLectureAi(selectedLectureId, text);
      setMessages((prev) => [...prev, res.message]);
    } catch (err) {
      setError(err.message || 'Failed to get an answer.');
      if (!customPrompt) setQuestion(text);
    } finally {
      setSending(false);
    }
  };

  const handleClearChat = async () => {
    if (!selectedLectureId) return;
    try {
      await api.clearChatHistory(selectedLectureId);
      setMessages([]);
    } catch (err) {
      setError(err.message || 'Unable to clear chat history.');
    }
  };

  const activeLecture = lectures.find((l) => String(l.id) === String(selectedLectureId));

  return (
    <DashboardLayout
      title="Ask Your Lecture AI"
      subtitle="Ask questions grounded strictly in your uploaded lecture transcripts."
    >
      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-[#5145CD]" />
        </div>
      ) : lectures.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 text-base font-bold text-[#172033]">No lectures uploaded yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Upload and transcribe a lecture first to ask questions about its contents.
          </p>
          <Link
            to="/upload"
            className="mt-4 inline-flex rounded-xl bg-[#5145CD] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Upload Lecture
          </Link>
        </div>
      ) : (
        <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden flex flex-col min-h-[560px]">
          {/* Header Bar */}
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <MessageSquare className="h-5 w-5 shrink-0 text-[#5145CD]" />
              <select
                value={selectedLectureId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedLectureId(id);
                  setSearchParams(id ? { lecture: id } : {});
                }}
                aria-label="Select lecture to ask about"
                className="w-full sm:max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#172033] focus:border-[#5145CD] focus:outline-none"
              >
                {lectures.map((lec) => (
                  <option key={lec.id} value={lec.id}>
                    {lec.title} ({lec.subject})
                  </option>
                ))}
              </select>
            </div>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearChat}
                className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear Chat</span>
              </button>
            )}
          </div>

          {/* Chat Feed */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#F8F9FC]/60">
            {!activeLecture?.has_transcript && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                This lecture has not been transcribed yet.{' '}
                <Link
                  to={`/processing/${selectedLectureId}`}
                  className="font-semibold underline"
                >
                  Process this lecture
                </Link>{' '}
                before asking questions.
              </div>
            )}

            {messages.length === 0 ? (
              <div className="py-8 text-center max-w-lg mx-auto">
                <Sparkles className="mx-auto h-9 w-9 text-[#5145CD]" />
                <h2 className="mt-3 text-base font-bold text-[#172033]">
                  Ask anything about &ldquo;{activeLecture?.title}&rdquo;
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Answers are grounded strictly in the lecture transcript. If something wasn&apos;t
                  covered in class, the assistant will let you know honestly.
                </p>

                <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 text-left">
                  {EXAMPLE_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={!activeLecture?.has_transcript || sending}
                      onClick={() => handleSend(prompt)}
                      className="rounded-xl border border-slate-200 bg-white p-3 text-xs font-medium text-[#172033] transition-colors hover:border-[#5145CD] hover:text-[#5145CD] disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className="space-y-3">
                  {/* Student Question */}
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#5145CD] px-4 py-3 text-sm text-white shadow-xs">
                      {msg.question}
                    </div>
                  </div>
                  {/* AI Answer */}
                  <div className="flex justify-start">
                    <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3.5 text-sm leading-relaxed text-[#172033] shadow-xs whitespace-pre-line">
                      {msg.answer}
                    </div>
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-[#5145CD]" />
                  <span>Searching lecture transcript…</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="border-t border-slate-200 bg-white p-3 sm:p-4 flex items-center gap-2.5"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={!activeLecture?.has_transcript || sending}
              placeholder="Ask a question about this lecture…"
              className="flex-1 rounded-xl border border-slate-200 bg-[#F8F9FC] px-4 py-2.5 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!activeLecture?.has_transcript || sending || !question.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#5145CD] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
