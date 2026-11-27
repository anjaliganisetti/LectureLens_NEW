import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5145CD] text-white">
                <GraduationCap className="h-5 w-5" />
              </span>
              <span className="font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#172033]">
                LectureLens <span className="text-[#5145CD]">AI</span>
              </span>
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">
              AI-powered educational platform that turns classroom lectures, audio, and video
              recordings into organized transcripts, structured study notes, interactive quizzes,
              and grounded Q&amp;A.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#172033]">Platform</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <a href="#features" className="hover:text-[#5145CD]">
                  Features
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[#5145CD]">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#about-us" className="hover:text-[#5145CD]">
                  About Us
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-[#5145CD]">
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#172033]">Account</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link to="/login" className="hover:text-[#5145CD]">
                  Student Login
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-[#5145CD]">
                  Create Free Account
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-[#5145CD]">
                  Student Dashboard
                </Link>
              </li>
              <li>
                <a href="#contact" className="hover:text-[#5145CD]">
                  Contact Support
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} LectureLens AI. Built for focused student learning.</p>
          <p>React + Vite + Python Flask + SQLite + Gemini AI</p>
        </div>
      </div>
    </footer>
  );
}
