import React from 'react';
import { BookOpen, CheckCircle2, FileText, HelpCircle, MessageSquare, Sparkles } from 'lucide-react';

export default function DashboardPreview() {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-slate-900/5 overflow-hidden">
      {/* Window Chrome */}
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
        </div>
        <span className="text-xs font-medium text-slate-500 font-mono">
          app.lecturelens.ai/dashboard
        </span>
        <span className="text-xs font-semibold text-[#5145CD]">Student Workspace</span>
      </div>

      {/* Preview Body */}
      <div className="grid grid-cols-12 bg-[#F8F9FC]">
        {/* Mini Sidebar */}
        <div className="hidden sm:flex sm:col-span-4 flex-col gap-1 border-r border-slate-200/80 bg-white p-3.5">
          <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#5145CD]/10 text-[#5145CD] text-xs font-semibold">
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span>Dashboard</span>
          </div>
          <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-600 text-xs font-medium">
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span>AI Notes</span>
          </div>
          <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-600 text-xs font-medium">
            <HelpCircle className="h-3.5 w-3.5 shrink-0" />
            <span>Quiz Center</span>
          </div>
          <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-600 text-xs font-medium">
            <MessageSquare className="h-3.5 w-3.5 shrink-0" />
            <span>Ask Lecture AI</span>
          </div>

          <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200/70 p-3">
            <p className="text-[11px] font-semibold text-[#172033]">Exam Readiness</p>
            <p className="text-[11px] text-slate-500 mt-0.5">3 modules revised today</p>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div className="h-full w-4/5 rounded-full bg-[#5145CD]" />
            </div>
          </div>
        </div>

        {/* Main Workspace Preview */}
        <div className="col-span-12 sm:col-span-8 p-4 space-y-3.5">
          {/* Mini KPI Row */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-white border border-slate-200/80 p-3">
              <p className="text-[11px] text-slate-500 font-medium">Lectures</p>
              <p className="text-lg font-bold text-[#172033] tabular-nums mt-0.5">14</p>
            </div>
            <div className="rounded-xl bg-white border border-slate-200/80 p-3">
              <p className="text-[11px] text-slate-500 font-medium">Notes Ready</p>
              <p className="text-lg font-bold text-[#172033] tabular-nums mt-0.5">12</p>
            </div>
            <div className="rounded-xl bg-white border border-slate-200/80 p-3">
              <p className="text-[11px] text-slate-500 font-medium">Quiz Avg</p>
              <p className="text-lg font-bold text-[#2563EB] tabular-nums mt-0.5">89%</p>
            </div>
          </div>

          {/* Structured Notes Snippet */}
          <div className="rounded-xl bg-white border border-slate-200/80 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#5145CD] shrink-0" />
                <span className="text-xs font-bold text-[#172033]">
                  Neural Networks &amp; Backpropagation
                </span>
              </div>
              <span className="text-[11px] font-medium text-emerald-700 inline-flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" />
                Structured
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-2 leading-relaxed">
              <strong className="text-[#172033]">Key Takeaway:</strong> Gradient descent updates layer
              weights iteratively using partial derivatives computed via the chain rule.
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-[#F8F9FC] border border-slate-200/70 px-2.5 py-1.5">
                <p className="text-[10px] font-semibold text-[#5145CD]">Definition</p>
                <p className="text-[11px] text-slate-600 truncate">Activation Function</p>
              </div>
              <div className="rounded-lg bg-[#F8F9FC] border border-slate-200/70 px-2.5 py-1.5">
                <p className="text-[10px] font-semibold text-[#2563EB]">Quiz Ready</p>
                <p className="text-[11px] text-slate-600 truncate">10 MCQs generated</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
