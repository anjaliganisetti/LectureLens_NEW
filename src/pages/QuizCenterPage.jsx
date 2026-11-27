import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Loader2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { api } from '../services/api';

export default function QuizCenterPage() {
  const { lectureId: routeLectureId } = useParams();

  const [lectures, setLectures] = useState([]);
  const [selectedLectureId, setSelectedLectureId] = useState(routeLectureId || '');
  const [numQuestions, setNumQuestions] = useState(5);
  const [difficulty, setDifficulty] = useState('Medium');
  const [questionType, setQuestionType] = useState('MCQ');

  const [pastQuizzes, setPastQuizzes] = useState([]);
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [lecRes, quizRes] = await Promise.all([
          api.listLectures(),
          api.listQuizzes(),
        ]);
        if (!active) return;
        const lecs = lecRes.lectures || [];
        setLectures(lecs);
        setPastQuizzes(quizRes.quizzes || []);
        if (!routeLectureId && lecs.length > 0) {
          const ready = lecs.find((l) => l.has_transcript) || lecs[0];
          setSelectedLectureId(String(ready.id));
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load Quiz Center.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [routeLectureId]);

  const handleGenerateQuiz = async (e) => {
    e.preventDefault();
    if (!selectedLectureId) return;
    setGenerating(true);
    setError('');
    setResult(null);
    try {
      const res = await api.generateQuiz(selectedLectureId, {
        num_questions: numQuestions,
        difficulty,
        question_type: questionType,
      });
      setActiveQuiz(res.quiz);
      setPastQuizzes((prev) => [res.quiz, ...prev]);
      setCurrentIndex(0);
      setAnswers({});
    } catch (err) {
      setError(err.message || 'Quiz generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSelectAnswer = (questionId, value) => {
    setAnswers((prev) => ({ ...prev, [String(questionId)]: value }));
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await api.submitQuiz(activeQuiz.id, answers);
      setResult(res.result);
    } catch (err) {
      setError(err.message || 'Failed to submit quiz.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetake = () => {
    setResult(null);
    setAnswers({});
    setCurrentIndex(0);
  };

  const questions = activeQuiz?.questions || [];
  const currentQuestion = questions[currentIndex];

  return (
    <DashboardLayout
      title="Quiz Center"
      subtitle="Generate personalized MCQs, True/False, and Short Answer quizzes from your lectures."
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
      ) : result ? (
        /* Quiz Results Summary */
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#5145CD]">
                  Quiz Results
                </p>
                <h2 className="mt-1 text-xl font-bold text-[#172033]">
                  {result.quiz_title || activeQuiz?.title}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5145CD]/10 text-[#5145CD]">
                  <Award className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-2xl font-extrabold text-[#172033] tabular-nums">
                    {result.percentage}%
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Score: {result.score} / {result.total_questions}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-[#F8F9FC] p-3.5 text-center">
                <p className="text-xs text-slate-500">Total Questions</p>
                <p className="mt-1 text-lg font-bold text-[#172033] tabular-nums">
                  {result.total_questions}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3.5 text-center">
                <p className="text-xs text-emerald-700">Correct</p>
                <p className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">
                  {result.score}
                </p>
              </div>
              <div className="rounded-xl bg-rose-50 p-3.5 text-center">
                <p className="text-xs text-rose-700">Incorrect</p>
                <p className="mt-1 text-lg font-bold text-rose-700 tabular-nums">
                  {result.total_questions - result.score}
                </p>
              </div>
              <div className="rounded-xl bg-[#5145CD]/10 p-3.5 text-center">
                <p className="text-xs text-[#5145CD]">Percentage</p>
                <p className="mt-1 text-lg font-bold text-[#5145CD] tabular-nums">
                  {result.percentage}%
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex items-center gap-2 rounded-xl bg-[#5145CD] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Retake Quiz</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveQuiz(null);
                  setResult(null);
                }}
                className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-[#172033] hover:bg-slate-50"
              >
                Create Another Quiz
              </button>
            </div>
          </div>

          {/* Question-by-Question Explanations */}
          <div className="space-y-3">
            {(result.answers || []).map((item, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-bold text-[#172033]">
                    {idx + 1}. {item.question}
                  </p>
                  {item.is_correct ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
                  )}
                </div>
                <div className="mt-3 space-y-1 text-xs sm:text-sm">
                  <p className="text-slate-600">
                    Your Answer:{' '}
                    <span
                      className={`font-semibold ${
                        item.is_correct ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {item.user_answer || 'No answer provided'}
                    </span>
                  </p>
                  {!item.is_correct && (
                    <p className="text-slate-600">
                      Correct Answer:{' '}
                      <span className="font-semibold text-emerald-700">
                        {item.correct_answer}
                      </span>
                    </p>
                  )}
                  {item.explanation && (
                    <p className="mt-2 rounded-xl bg-[#F8F9FC] p-3 text-slate-700">
                      <strong className="text-[#172033]">Explanation: </strong>
                      {item.explanation}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : activeQuiz && currentQuestion ? (
        /* One-Question-at-a-Time Runner */
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-[#172033]">{activeQuiz.title}</h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  Question {currentIndex + 1} of {questions.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveQuiz(null)}
                className="self-start text-xs font-semibold text-slate-500 hover:text-[#172033]"
              >
                Exit Quiz
              </button>
            </div>

            {/* Question Number Navigation */}
            <div className="mt-4 flex flex-wrap gap-2">
              {questions.map((q, idx) => {
                const answered = Boolean(answers[String(q.id)]);
                const isCurrent = idx === currentIndex;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`h-8 w-8 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                      isCurrent
                        ? 'bg-[#5145CD] text-white'
                        : answered
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            {/* Active Question */}
            <div className="mt-6">
              <p className="text-base font-bold text-[#172033] sm:text-lg leading-snug">
                {currentQuestion.question}
              </p>

              {currentQuestion.type === 'Short Answer' ? (
                <div className="mt-4">
                  <textarea
                    rows={4}
                    value={answers[String(currentQuestion.id)] || ''}
                    onChange={(e) => handleSelectAnswer(currentQuestion.id, e.target.value)}
                    placeholder="Type your short answer here…"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] p-3.5 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
                  />
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {(currentQuestion.options || []).map((option) => {
                    const selected = answers[String(currentQuestion.id)] === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => handleSelectAnswer(currentQuestion.id, option)}
                        className={`flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left text-sm font-medium transition-colors ${
                          selected
                            ? 'border-[#5145CD] bg-[#5145CD]/10 text-[#5145CD] font-semibold'
                            : 'border-slate-200 bg-[#F8F9FC] text-[#172033] hover:bg-slate-100'
                        }`}
                      >
                        <span>{option}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Prev / Next / Submit */}
            <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-[#172033] hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Previous</span>
              </button>

              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4338CA]"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmitQuiz}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Submit Quiz</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Quiz Generator Configuration + Existing Quizzes */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5145CD]/10 text-[#5145CD]">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-[#172033]">Generate New Quiz</h2>
                <p className="text-xs text-slate-500">
                  Configure your practice session from any transcribed lecture
                </p>
              </div>
            </div>

            {lectures.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-[#F8F9FC] p-6 text-center">
                <p className="text-sm font-semibold text-[#172033]">No lectures uploaded yet</p>
                <Link
                  to="/upload"
                  className="mt-3 inline-flex rounded-xl bg-[#5145CD] px-4 py-2 text-xs font-semibold text-white"
                >
                  Upload Lecture
                </Link>
              </div>
            ) : (
              <form onSubmit={handleGenerateQuiz} className="mt-5 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-[#172033] mb-1.5">
                    Select Lecture
                  </label>
                  <select
                    value={selectedLectureId}
                    onChange={(e) => setSelectedLectureId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
                  >
                    {lectures.map((lec) => (
                      <option key={lec.id} value={lec.id}>
                        {lec.title} ({lec.subject})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-sm font-semibold text-[#172033] mb-1.5">
                      Questions
                    </label>
                    <select
                      value={numQuestions}
                      onChange={(e) => setNumQuestions(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2.5 text-sm text-[#172033]"
                    >
                      {[3, 5, 8, 10, 15].map((n) => (
                        <option key={n} value={n}>
                          {n} Questions
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-[#172033] mb-1.5">
                      Difficulty
                    </label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2.5 text-sm text-[#172033]"
                    >
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-[#172033] mb-1.5">
                      Question Type
                    </label>
                    <select
                      value={questionType}
                      onChange={(e) => setQuestionType(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2.5 text-sm text-[#172033]"
                    >
                      <option value="MCQ">MCQ</option>
                      <option value="True/False">True/False</option>
                      <option value="Short Answer">Short Answer</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={generating}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#5145CD] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#4338CA] disabled:opacity-60"
                >
                  {generating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <HelpCircle className="h-4 w-4" />
                  )}
                  <span>{generating ? 'Generating Quiz…' : 'Generate Quiz'}</span>
                </button>
              </form>
            )}
          </div>

          {/* Saved Quizzes */}
          <div className="lg:col-span-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-[#172033]">Your Generated Quizzes</h2>
            <p className="text-xs text-slate-500">Launch any saved quiz to practice again</p>

            {pastQuizzes.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-[#F8F9FC] p-8 text-center text-sm text-slate-500">
                No quizzes created yet. Generate your first quiz using the form on the left.
              </div>
            ) : (
              <div className="mt-4 space-y-3 max-h-96 overflow-y-auto pr-1">
                {pastQuizzes.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F8F9FC] p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#172033]">{q.title}</p>
                      <p className="text-xs text-slate-500">
                        {q.question_type} &middot; {q.difficulty} &middot;{' '}
                        {q.questions?.length || 0} questions
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveQuiz(q);
                        setCurrentIndex(0);
                        setAnswers({});
                        setResult(null);
                      }}
                      className="shrink-0 rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-xs font-semibold text-[#5145CD] hover:bg-[#5145CD] hover:text-white transition-colors"
                    >
                      Start
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
