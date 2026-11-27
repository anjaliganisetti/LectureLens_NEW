import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Check,
  ChevronDown,
  FileAudio,
  FileText,
  GraduationCap,
  HelpCircle,
  Mail,
  MessageSquare,
  Mic,
  Send,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import DashboardPreview from '../components/DashboardPreview';

const FEATURES = [
  {
    icon: Mic,
    title: 'AI Lecture Transcription',
    description:
      'Convert recorded classroom audio and video into accurate, paragraph-structured transcripts with clear timestamps and multi-language support.',
    accent: 'text-[#5145CD] bg-[#5145CD]/10',
  },
  {
    icon: FileText,
    title: 'Smart Notes Generation',
    description:
      'Turn raw spoken lectures into structured academic notes featuring headings, subheadings, definitions, key points, and concrete examples.',
    accent: 'text-[#2563EB] bg-[#2563EB]/10',
  },
  {
    icon: Sparkles,
    title: 'Intelligent Summaries',
    description:
      'Capture the big picture in seconds with concise summaries that distill hour-long classes into essential exam-ready takeaways.',
    accent: 'text-[#5145CD] bg-[#5145CD]/10',
  },
  {
    icon: HelpCircle,
    title: 'Automatic Quiz Generation',
    description:
      'Practice active recall with auto-generated MCQs, True/False questions, and short-answer prompts complete with explanations and scoring.',
    accent: 'text-[#2563EB] bg-[#2563EB]/10',
  },
  {
    icon: MessageSquare,
    title: 'Ask Your Lecture AI',
    description:
      'Ask questions in plain English and get clear explanations strictly grounded in your uploaded lecture transcript without hallucinated facts.',
    accent: 'text-[#5145CD] bg-[#5145CD]/10',
  },
  {
    icon: BarChart3,
    title: 'Learning Analytics',
    description:
      'Monitor uploaded lectures, completed quizzes, score trends, and weekly study consistency from one organized student dashboard.',
    accent: 'text-[#2563EB] bg-[#2563EB]/10',
  },
];

const STEPS = [
  {
    number: '01',
    icon: UploadCloud,
    title: 'Upload your lecture recording',
    description:
      'Drag and drop MP3, WAV, M4A, or supported video files—or record directly with your microphone.',
  },
  {
    number: '02',
    icon: FileAudio,
    title: 'AI converts speech into text',
    description:
      'Our transcription pipeline extracts audio, detects language, and organizes speech with timestamps.',
  },
  {
    number: '03',
    icon: BookOpenCheck,
    title: 'Generate notes and summaries',
    description:
      'Receive structured headings, definitions, examples, and short summaries ready for review or export.',
  },
  {
    number: '04',
    icon: HelpCircle,
    title: 'Practice using AI-generated quizzes',
    description:
      'Test your comprehension with customized quizzes, instant grading, and detailed explanations.',
  },
];

const BENEFITS = [
  'Save hours of manual note-taking during fast-paced university lectures.',
  'Understand complex technical topics with plain-English AI explanations.',
  'Revise key definitions, core formulas, and summaries quickly before exams.',
  'Practice actively with personalized quizzes tailored to your exact class.',
  'Access organized transcripts, notes, and quiz history anytime on any device.',
];

const FAQS = [
  {
    question: 'How do I upload a lecture recording?',
    answer:
      'After signing in, open Upload Lecture from the sidebar, enter your lecture title and subject, and either drag and drop your audio/video file or record live using your microphone. Click Start AI Processing once the upload finishes.',
  },
  {
    question: 'Which audio and video file formats are supported?',
    answer:
      'LectureLens AI supports MP3, WAV, M4A, OGG, AAC, FLAC, and common video containers including MP4, MOV, MKV, AVI, and WEBM (audio tracks are automatically extracted on the backend).',
  },
  {
    question: 'How does the AI generate structured notes?',
    answer:
      'Once your lecture is transcribed, our Gemini-powered backend analyzes the full transcript to organize an introduction, main topics, subheadings, detailed explanations, important definitions, key points, examples, and a conclusion.',
  },
  {
    question: 'How are interactive quizzes created?',
    answer:
      'In Quiz Center, pick any processed lecture, choose the number of questions, difficulty (Easy, Medium, or Hard), and question type (MCQ, True/False, or Short Answer). The system generates questions grounded in that lecture with full explanations.',
  },
  {
    question: 'Can I edit and download my generated notes and transcripts?',
    answer:
      'Yes. Both transcripts and AI notes can be edited directly inside your workspace and saved back to the database. You can also copy notes, download plain-text (.txt) files, or export clean printable PDFs.',
  },
];

export default function HomePage() {
  const [openFaq, setOpenFaq] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });
  const [contactSent, setContactSent] = useState(false);

  const handleContactSubmit = (e) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) {
      return;
    }
    setContactSent(true);
    setContactForm({ name: '', email: '', message: '' });
  };

  return (
    <div id="home" className="min-h-screen bg-[#F8F9FC] text-[#172033]">
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-lg bg-[#5145CD]/10 px-3 py-1.5 text-xs font-semibold text-[#5145CD]">
                <GraduationCap className="h-4 w-4" />
                <span>AI-Powered Study Companion for Students</span>
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight text-[#172033] sm:text-5xl lg:leading-[1.1]">
                Transform Your Lectures Into Smart Study Materials.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Turn classroom recordings into organized notes, intelligent summaries and
                interactive quizzes with the power of AI.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5145CD] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#4338CA]"
                >
                  <span>Get Started Free</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#features"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-[#172033] transition-colors hover:bg-slate-50"
                >
                  <span>Explore Features</span>
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 max-w-md">
                <div>
                  <p className="text-lg font-bold text-[#172033] tabular-nums">MP3 / MP4</p>
                  <p className="text-xs text-slate-500">Audio &amp; Video</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-[#5145CD] tabular-nums">6 Stages</p>
                  <p className="text-xs text-slate-500">AI Processing</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-[#2563EB] tabular-nums">3 Modes</p>
                  <p className="text-xs text-slate-500">Interactive Quizzes</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <DashboardPreview />
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5145CD]">
              Platform Capabilities
            </p>
            <h2 className="mt-2 text-3xl font-bold text-[#172033] sm:text-4xl">
              Everything you need to master every lecture
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Built around the complete student workflow—from classroom recording to exam review.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${feature.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-[#172033]">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="border-y border-slate-200/70 bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
              Simple 4-Step Workflow
            </p>
            <h2 className="mt-2 text-3xl font-bold text-[#172033] sm:text-4xl">
              How LectureLens AI works
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Go from a raw classroom recording to interactive exam prep in minutes.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <div key={step.number} className="relative flex flex-col">
                  <div className="flex-1 rounded-2xl border border-slate-200/80 bg-[#F8F9FC] p-6">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#5145CD] text-white">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="font-mono text-sm font-bold text-slate-400">
                        {step.number}
                      </span>
                    </div>
                    <h3 className="mt-5 text-base font-bold text-[#172033]">{step.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {step.description}
                    </p>
                  </div>
                  {index < STEPS.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="hidden lg:flex absolute -right-4 top-1/2 -translate-y-1/2 z-10 h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-[#5145CD] shadow-xs"
                    >
                      <ArrowRight className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Benefits & About Us Section */}
      <section id="about-us" className="py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-20">
          {/* Benefits */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#5145CD]">
                Why Students Choose LectureLens AI
              </p>
              <h2 className="text-3xl font-bold text-[#172033] sm:text-4xl">
                Focus on understanding in class, not frantic typing.
              </h2>
              <p className="text-base leading-relaxed text-slate-600">
                Manual note-taking often forces students to choose between listening carefully and
                copying everything down. LectureLens AI captures every detail and turns it into
                clear revision material.
              </p>
              <ul className="space-y-3 pt-2">
                {BENEFITS.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-sm font-medium text-[#172033] sm:text-base">
                      {benefit}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-3 shadow-md">
                {!imgFailed ? (
                  <img
                    src="/src/assets/images/about_lecture_study_1795778343156.jpg"
                    alt="Student reviewing structured digital lecture notes and study analytics"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="h-72 sm:h-88 w-full rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-72 sm:h-88 w-full flex-col items-center justify-center rounded-xl bg-gradient-to-br from-[#5145CD]/10 via-white to-[#2563EB]/10 p-8 text-center">
                    <GraduationCap className="h-12 w-12 text-[#5145CD]" />
                    <p className="mt-3 text-base font-bold text-[#172033]">
                      Built for Focused Academic Study
                    </p>
                    <p className="mt-1 max-w-sm text-sm text-slate-600">
                      Organize transcripts, detailed notes, and practice quizzes in one workspace.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* About Us Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-8 sm:p-10 shadow-sm">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  About Us
                </p>
                <h2 className="text-2xl font-bold text-[#172033] sm:text-3xl">
                  Built to reduce manual note-taking and make exam prep effortless
                </h2>
                <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                  LectureLens AI was created to support university and college students who want a
                  smarter way to revisit recorded classes. Instead of scrubbing through hours of
                  audio or video before midterms, students can upload a recording once and receive
                  verified transcripts, structured notes, targeted quizzes, and an AI study tutor
                  that answers strictly from the lecture itself.
                </p>
              </div>
              <div className="lg:col-span-4 flex lg:justify-end">
                <Link
                  to="/register"
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#5145CD] px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[#4338CA]"
                >
                  <span>Create Student Account</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="border-t border-slate-200/70 bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5145CD]">FAQ</p>
            <h2 className="mt-2 text-3xl font-bold text-[#172033]">Frequently asked questions</h2>
            <p className="mt-2 text-base text-slate-600">
              Answers on uploading lectures, AI note formatting, and quiz generation.
            </p>
          </div>

          <div className="mt-10 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.question}
                  className="rounded-2xl border border-slate-200/90 bg-[#F8F9FC] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <span className="text-sm font-bold text-[#172033] sm:text-base">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${
                        isOpen ? 'rotate-180 text-[#5145CD]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm leading-relaxed text-slate-600">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-10 shadow-sm">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
              <div className="md:col-span-5 space-y-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#5145CD]/10 text-[#5145CD]">
                  <Mail className="h-5 w-5" />
                </div>
                <h2 className="text-2xl font-bold text-[#172033]">Contact Us</h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  Have questions about setting up LectureLens AI for your classes or study group?
                  Send us a note and we will get back to you.
                </p>
                <p className="text-xs font-medium text-slate-500 pt-2">
                  support@lecturelens.ai
                </p>
              </div>

              <div className="md:col-span-7">
                {contactSent ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800">
                    <p className="font-semibold">Message received!</p>
                    <p className="mt-1">
                      Thank you for reaching out. Our team will respond shortly.
                    </p>
                    <button
                      type="button"
                      onClick={() => setContactSent(false)}
                      className="mt-3 text-xs font-semibold text-[#5145CD] underline"
                    >
                      Send another message
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleContactSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Name
                        </label>
                        <input
                          type="text"
                          required
                          value={contactForm.name}
                          onChange={(e) =>
                            setContactForm((p) => ({ ...p, name: e.target.value }))
                          }
                          placeholder="Your name"
                          className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Email
                        </label>
                        <input
                          type="email"
                          required
                          value={contactForm.email}
                          onChange={(e) =>
                            setContactForm((p) => ({ ...p, email: e.target.value }))
                          }
                          placeholder="you@university.edu"
                          className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Message
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={contactForm.message}
                        onChange={(e) =>
                          setContactForm((p) => ({ ...p, message: e.target.value }))
                        }
                        placeholder="How can we help you?"
                        className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#5145CD] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA]"
                    >
                      <Send className="h-4 w-4" />
                      <span>Send Message</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
