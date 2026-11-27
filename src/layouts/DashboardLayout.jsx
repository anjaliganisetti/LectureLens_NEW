import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/upload', label: 'Upload Lecture', icon: Upload },
  { to: '/lectures', label: 'My Lectures', icon: BookOpen },
  { to: '/notes', label: 'AI Notes', icon: FileText },
  { to: '/quiz', label: 'Quiz Center', icon: HelpCircle },
  { to: '/ask', label: 'Ask AI', icon: MessageSquare },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
];

const BOTTOM_ITEMS = [
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function DashboardLayout({ title, subtitle, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = (user?.full_name || 'Student')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const renderSidebarLinks = (isCollapsed = false, onNavigate = undefined) => (
    <div className="flex h-full flex-col justify-between py-4">
      <div className="space-y-1 px-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              title={isCollapsed ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#5145CD]/10 text-[#5145CD] font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#172033]'
                } ${isCollapsed ? 'justify-center px-2' : ''}`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </div>

      <div className="space-y-1 border-t border-slate-100 px-3 pt-4">
        {BOTTOM_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              title={isCollapsed ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#5145CD]/10 text-[#5145CD] font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#172033]'
                } ${isCollapsed ? 'justify-center px-2' : ''}`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}

        <button
          type="button"
          onClick={handleLogout}
          title={isCollapsed ? 'Logout' : undefined}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 ${
            isCollapsed ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="h-4.5 w-4.5 shrink-0" />
          {!isCollapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-[#172033] flex">
      {/* Desktop / Tablet Sidebar */}
      <aside
        className={`no-print hidden md:flex flex-col shrink-0 border-r border-slate-200/80 bg-white transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#5145CD] text-white">
              <GraduationCap className="h-5 w-5" />
            </span>
            {!collapsed && (
              <span className="font-['Plus_Jakarta_Sans'] text-base font-bold text-[#172033] truncate">
                LectureLens <span className="text-[#5145CD]">AI</span>
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">{renderSidebarLinks(collapsed)}</div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5145CD] text-white">
                  <GraduationCap className="h-5 w-5" />
                </span>
                <span className="font-['Plus_Jakarta_Sans'] text-base font-bold text-[#172033]">
                  LectureLens <span className="text-[#5145CD]">AI</span>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close sidebar"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderSidebarLinks(false, () => setMobileOpen(false))}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="inline-flex md:hidden items-center justify-center rounded-xl p-2 text-slate-700 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold text-[#172033] sm:text-xl">{title}</h1>
              {subtitle && (
                <p className="hidden sm:block truncate text-xs text-slate-500">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/upload"
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[#5145CD] px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA]"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Upload Lecture</span>
              <span className="sm:hidden">Upload</span>
            </Link>

            <Link
              to="/profile"
              title={user?.full_name || 'Student Profile'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#5145CD]/10 text-xs font-bold text-[#5145CD] border border-[#5145CD]/20 hover:bg-[#5145CD]/20"
            >
              {initials || 'ST'}
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
