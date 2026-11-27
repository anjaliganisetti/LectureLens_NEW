import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Menu, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'About Us', href: '#about-us' },
  { label: 'Contact', href: '#contact' },
];

export default function Navbar() {
  const { isAuthenticated } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Logo */}
        <Link
          to="/"
          className="flex items-center gap-2.5 shrink-0 whitespace-nowrap focus:outline-none"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5145CD] text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span className="font-['Plus_Jakarta_Sans'] text-lg font-bold tracking-tight text-[#172033]">
            LectureLens <span className="text-[#5145CD]">AI</span>
          </span>
        </Link>

        {/* Center: Navigation links */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap shrink-0 text-sm font-medium text-slate-600 transition-colors hover:text-[#5145CD]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right: Auth CTAs */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className="whitespace-nowrap shrink-0 rounded-xl bg-[#5145CD] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA]"
            >
              Go to Dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="whitespace-nowrap shrink-0 rounded-xl px-4 py-2 text-sm font-semibold text-[#172033] transition-colors hover:bg-slate-100"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="whitespace-nowrap shrink-0 rounded-xl bg-[#5145CD] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA]"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        {/* Mobile / Tablet Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="inline-flex lg:hidden items-center justify-center rounded-xl p-2 text-slate-700 hover:bg-slate-100"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
          <nav className="flex flex-col space-y-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-[#5145CD]"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="w-full text-center rounded-xl bg-[#5145CD] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#172033]"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center rounded-xl bg-[#5145CD] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
