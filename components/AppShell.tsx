'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  Bell,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Command,
  EllipsisVertical,
  FileText,
  GraduationCap,
  HeartPulse,
  HelpCircle,
  Image as ImageIcon,
  Kanban,
  Keyboard,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Plus,
  Repeat,
  Search,
  ShieldCheck,
  Star,
  Sun,
  Timer,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ModalFrame } from '@/components/DialogModal';
import { KeyboardShortcutsModal } from '@/components/KeyboardShortcutsModal';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import {
  buildLocalDueDate,
  formatPomodoroClock,
  formatPomodoroTabTitle,
  getPomodoroRemainingSeconds,
  searchWorkspace,
} from '@/lib/pure-logic';
import type { PanelId } from '@/lib/types';

interface NavGroup {
  label: string;
  items: Array<{
    id: PanelId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    shortcut?: string;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, shortcut: 'Alt+1' },
      { id: 'planner', label: 'Daily & Weekly Planner', icon: Calendar, shortcut: 'Alt+P' },
      { id: 'calendar', label: 'Calendar', icon: Calendar, shortcut: 'Alt+7' },
    ],
  },
  {
    label: 'Daily Work',
    items: [
      { id: 'notes', label: 'Notes', icon: FileText, shortcut: 'Alt+2' },
      { id: 'tasks', label: 'Tasks', icon: CheckSquare, shortcut: 'Alt+3' },
      { id: 'todolist', label: 'To-Do Board', icon: Kanban, shortcut: 'Alt+4' },
      { id: 'collaborative', label: 'Collaborative Notes', icon: Users, shortcut: 'Alt+C' },
    ],
  },
  {
    label: 'Growth',
    items: [
      { id: 'habits', label: 'Habit Tracker', icon: Repeat, shortcut: 'Alt+H' },
      { id: 'learning', label: 'Learning Paths', icon: GraduationCap, shortcut: 'Alt+L' },
    ],
  },
  {
    label: 'Resources',
    items: [
      { id: 'favorites', label: 'Favorites', icon: Star, shortcut: 'Alt+5' },
      { id: 'screenshots', label: 'Screenshots', icon: ImageIcon, shortcut: 'Alt+6' },
      { id: 'alarms', label: 'Alarms', icon: AlarmClock, shortcut: 'Alt+8' },
      { id: 'notifications', label: 'Notifications', icon: Bell, shortcut: 'Alt+9' },
    ],
  },
  {
    label: 'System',
    items: [
      { id: 'recyclebin', label: 'Recycle Bin', icon: Trash2, shortcut: 'Alt+0' },
      { id: 'wellness', label: 'Digital Wellness', icon: HeartPulse, shortcut: 'Alt+W' },
      { id: 'shortcuts', label: 'Shortcuts', icon: Keyboard, shortcut: '?' },
    ],
  },
];

const PANEL_TITLES: Record<PanelId, string> = {
  dashboard: 'Dashboard',
  planner: 'Daily & Weekly Focus Planner',
  notes: 'Notes',
  tasks: 'Tasks',
  todolist: 'To-Do Board',
  habits: 'Habit Tracker',
  learning: 'Learning Paths',
  collaborative: 'Collaborative Notes',
  favorites: 'Favorites',
  screenshots: 'Screenshots',
  calendar: 'Calendar',
  alarms: 'Alarms',
  notifications: 'Notifications Center',
  wellness: 'Digital Wellness',
  shortcuts: 'Keyboard Shortcuts',
  recyclebin: 'Recycle Bin',
  search: 'Global Search',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    state,
    nowMs,
    pomodoroNowMs,
    activePanel,
    setActivePanel,
    jumpToRecord,
    searchQuery,
    setSearchQuery,
    isCommandPaletteOpen,
    setIsCommandPaletteOpen,
    setIsShortcutsOverlayOpen,
    setIsDataProtectionOpen,
    saveStatus,
    folderName,
    folderPermissionGranted,
    toggleDarkMode,
    startPomodoro,
    pausePomodoro,
    ambientPlaying,
    toggleAmbientPlay,
    ringingAlarm,
    stopRingingAlarm,
    toasts,
    dismissToast,
    pendingDialog,
    resolvePendingDialog,
  } = useWorkspace();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const mobileMoreRef = useRef<HTMLDivElement | null>(null),
    mobileMoreButtonRef = useRef<HTMLButtonElement | null>(null);

  const pomodoroRuntime = state.pomodoroRuntime;
  const isPomodoroActive =
    pomodoroRuntime.status === 'running' || pomodoroRuntime.status === 'paused';
  const pomodoroRemainingSeconds = isPomodoroActive
    ? getPomodoroRemainingSeconds(pomodoroRuntime, pomodoroNowMs)
    : 0;
  const pomodoroClock = formatPomodoroClock(pomodoroRemainingSeconds);
  const isPomodoroRunning = pomodoroRuntime.status === 'running';
  const isPomodoroFocus = pomodoroRuntime.mode === 'focus';

  // Synchronize browser tab title with active Pomodoro focus session
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = formatPomodoroTabTitle({
      status: pomodoroRuntime.status,
      mode: pomodoroRuntime.mode,
      remainingSeconds: pomodoroRemainingSeconds,
      label: pomodoroRuntime.label,
      defaultTitle: 'Digital Workspace — Your Browser Office Desk',
    });

    return () => {
      document.title = 'Digital Workspace — Your Browser Office Desk';
    };
  }, [
    pomodoroRemainingSeconds,
    pomodoroRuntime.label,
    pomodoroRuntime.mode,
    pomodoroRuntime.status,
  ]);

  useEffect(() => {
    if (!mobileMoreOpen) return;
    mobileMoreRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onPointerDown = (e: MouseEvent) => {
      if (!mobileMoreRef.current?.contains(e.target as Node)) {
        setMobileMoreOpen(false);
        mobileMoreButtonRef.current?.focus();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMoreOpen(false);
        mobileMoreButtonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMoreOpen]);

  const handleJumpToPomodoro = () => {
    if (activePanel !== 'planner' && activePanel !== 'dashboard') {
      setActivePanel('planner');
    }
  };

  const urgentCount = useMemo(() => {
    const soon = nowMs + 24 * 60 * 60 * 1000;
    return state.tasks.filter((t) => {
      if (t.completed || !t.dueDate) return false;
      const due = buildLocalDueDate(t.dueDate, t.dueTime);
      return due ? due.getTime() <= soon : false;
    }).length;
  }, [nowMs, state.tasks]);

  const badgeCountForPanel = (id: PanelId): number => {
    switch (id) {
      case 'notes':
        return state.notes.length;
      case 'tasks':
        return state.tasks.filter((t) => !t.completed).length;
      case 'todolist':
        return state.todolist.filter((t) => t.status !== 'completed').length;
      case 'habits':
        return state.habits.filter((h) => h.active !== false).length;
      case 'learning':
        return state.learningPaths.filter((p) => p.status === 'active').length;
      case 'alarms':
        return state.alarms.filter((a) => a.active).length;
      case 'notifications':
        return urgentCount;
      case 'recyclebin':
        return state.recycleBin.length;
      default:
        return 0;
    }
  };

  const paletteMatches = useMemo(() => {
    if (!paletteQuery.trim()) return [];
    return searchWorkspace(state, paletteQuery, 'all').slice(0, 6);
  }, [paletteQuery, state]);

  const palettePanels = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    const all = NAV_GROUPS.flatMap((g) => g.items);
    if (!q) return all.slice(0, 8);
    return all.filter((item) => item.label.toLowerCase().includes(q));
  }, [paletteQuery]);

  const handleSelectNav = (id: PanelId) => {
    setActivePanel(id);
    setMobileNavOpen(false);
  };

  const renderNavList = (compact: boolean) => (
    <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5" aria-label="Workspace navigation">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          {!compact ? (
            <div className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {group.label}
            </div>
          ) : null}
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activePanel === item.id;
              const count = badgeCountForPanel(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  title={compact ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                    active
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-medium'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-600 dark:text-blue-400' : ''}`} />
                    {!compact ? <span className="truncate">{item.label}</span> : null}
                  </span>
                  {!compact && count > 0 ? (
                    <span
                      className={`text-xs tabular-nums ${
                        active
                          ? 'text-blue-700 dark:text-blue-300 font-semibold'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          {!sidebarCollapsed ? (
            <button
              type="button"
              onClick={() => handleSelectNav('dashboard')}
              className="flex items-center gap-2.5 min-w-0 text-left"
            >
              <span className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-display font-bold text-sm shrink-0">
                D
              </span>
              <span className="min-w-0">
                <span className="block font-display font-bold text-sm text-slate-900 dark:text-slate-100 leading-tight truncate">
                  Digital Workspace
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Office Workspace
                </span>
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSelectNav('dashboard')}
              aria-label="Digital Workspace Home"
              className="mx-auto w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-display font-bold text-sm"
            >
              D
            </button>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {renderNavList(sidebarCollapsed)}

        {!sidebarCollapsed ? (
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>
              {saveStatus === 'saving'
                ? 'Saving...'
                : saveStatus === 'error'
                ? 'Save issue'
                : folderName && folderPermissionGranted
                ? `Synced · ${folderName}`
                : 'Saved locally'}
            </span>
            <button
              type="button"
              onClick={() => setIsDataProtectionOpen(true)}
              className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
            >
              Backups
            </button>
          </div>
        ) : null}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileNavOpen ? (
          <motion.div
            className="fixed inset-0 z-40 lg:hidden flex"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
              onClick={() => setMobileNavOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.18 }}
              className="relative z-10 w-68 max-w-[85vw] h-full flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-2xl [&_nav_button]:py-3.5"
            >
              <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-display font-bold text-sm">
                    D
                  </span>
                  <span className="font-display font-bold text-sm text-slate-900 dark:text-slate-100">
                    Digital Workspace
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation"
                  className="p-3 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderNavList(false)}
            </motion.aside>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display font-semibold text-base sm:text-lg text-slate-900 dark:text-slate-100 truncate">
              {PANEL_TITLES[activePanel]}
            </h1>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Search Input */}
            <div className="relative hidden lg:flex items-center">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  if (val.trim() && activePanel !== 'search') {
                    setActivePanel('search');
                  }
                }}
                placeholder="Search workspace..."
                aria-label="Search workspace"
                className="w-56 xl:w-72 pl-8 pr-12 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
              <button
                type="button"
                onClick={() => setIsCommandPaletteOpen(true)}
                title="Open Command Palette (Ctrl/Cmd+K)"
                className="absolute right-2 px-1.5 py-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:text-slate-800 dark:hover:text-slate-200"
              >
                ⌘K
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              aria-label="Open command palette"
              className="lg:hidden p-2.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Command className="w-5 h-5 lg:w-4 lg:h-4" />
            </button>

            {isPomodoroActive ? (
              <button
                type="button"
                onClick={handleJumpToPomodoro}
                title={`Pomodoro ${pomodoroClock} — jump to Focus Planner`}
                aria-label={`Pomodoro ${pomodoroClock} remaining, ${isPomodoroRunning ? 'running' : 'paused'}. Jump to Focus Planner`}
                className="lg:hidden inline-flex items-center gap-1 px-2.5 py-2.5 rounded-lg text-xs font-medium border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200 whitespace-nowrap shrink-0"
              >
                <Timer className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono font-semibold tabular-nums">{pomodoroClock}</span>
              </button>
            ) : null}

            {isPomodoroActive ? (
              <div
                role="button"
                tabIndex={0}
                onClick={handleJumpToPomodoro}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleJumpToPomodoro();
                  }
                }}
                title={`Pomodoro ${isPomodoroFocus ? 'Focus' : 'Break'}: ${pomodoroClock} (${
                  isPomodoroRunning ? 'Running' : 'Paused'
                }) — Click to jump to Focus Planner`}
                aria-label={`Pomodoro ${isPomodoroFocus ? 'focus session' : 'break'}: ${pomodoroClock} remaining, ${
                  isPomodoroRunning ? 'running' : 'paused'
                }. Click to jump to Focus Planner`}
                className={`group cursor-pointer hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  isPomodoroRunning
                    ? isPomodoroFocus
                      ? 'border-blue-300 dark:border-blue-700 bg-blue-50/90 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200'
                      : 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/90 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-100/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Timer
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isPomodoroRunning
                      ? isPomodoroFocus
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                />
                <span className="font-mono font-semibold tabular-nums text-xs">
                  {pomodoroClock}
                </span>
                <span className="hidden sm:inline text-[11px] opacity-85">
                  {isPomodoroFocus ? 'Focus' : 'Break'}
                </span>
                {!isPomodoroRunning ? (
                  <span className="px-1 py-0.2 rounded text-[10px] uppercase font-semibold tracking-wide bg-slate-200/80 dark:bg-slate-700/80 text-slate-600 dark:text-slate-300">
                    Paused
                  </span>
                ) : null}
                {pomodoroRuntime.label ? (
                  <span className="hidden xl:inline max-w-28 truncate text-[11px] opacity-75 border-l border-current/25 pl-1.5">
                    {pomodoroRuntime.label}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isPomodoroRunning) {
                      pausePomodoro();
                    } else {
                      startPomodoro();
                    }
                  }}
                  title={isPomodoroRunning ? 'Pause Pomodoro' : 'Resume Pomodoro'}
                  aria-label={
                    isPomodoroRunning ? 'Pause Pomodoro timer' : 'Resume Pomodoro timer'
                  }
                  className="p-0.5 rounded text-inherit hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
                >
                  {isPomodoroRunning ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            ) : null}

            {ambientPlaying ? (
              <button
                type="button"
                onClick={toggleAmbientPlay}
                title="Pause ambient focus soundscapes"
                aria-label="Pause ambient audio"
                className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Pause Audio</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setIsDataProtectionOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-2.5 lg:py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-5 h-5 lg:w-3.5 lg:h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">
                {folderName && folderPermissionGranted ? folderName : 'Data & Backups'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectNav('notifications')}
              aria-label="Notifications"
              className="relative p-2.5 lg:p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Bell className="w-5 h-5 lg:w-4 lg:h-4" />
              {urgentCount > 0 ? (
                <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {urgentCount}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => setIsShortcutsOverlayOpen(true)}
              title="Keyboard shortcuts (?)"
              aria-label="Keyboard shortcuts"
              className="hidden lg:inline-flex p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Keyboard className="w-4 h-4" />
            </button>

            <a
              href="https://tools.linklinkgo.com/p/digitaldesk-user-guide-learn-how-to-use.html"
              target="_blank"
              rel="noopener noreferrer"
              title="Digital Workspace User Guide"
              aria-label="Digital Workspace User Guide"
              className="hidden lg:inline-flex p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <HelpCircle className="w-4 h-4" />
            </a>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={state.darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="hidden lg:inline-flex p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              {state.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div ref={mobileMoreRef} className="relative lg:hidden">
              <button
                ref={mobileMoreButtonRef}
                type="button"
                onClick={() => setMobileMoreOpen((open) => !open)}
                aria-label="More actions"
                aria-haspopup="menu"
                aria-expanded={mobileMoreOpen}
                className="p-2.5 lg:p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <EllipsisVertical className="w-5 h-5" />
              </button>
              {mobileMoreOpen ? (
                <div
                  role="menu"
                  aria-label="More actions"
                  className="absolute right-0 top-full mt-1.5 w-56 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl py-1.5 z-40"
                >
                  {isPomodoroActive ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => (setMobileMoreOpen(false), handleJumpToPomodoro())}
                        className="w-full flex items-center gap-2.5 px-4 py-3 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Timer className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        Focus Planner · {pomodoroClock}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() =>
                          (setMobileMoreOpen(false), isPomodoroRunning ? pausePomodoro() : startPomodoro())
                        }
                        className="w-full flex items-center gap-2.5 px-4 py-3 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {isPomodoroRunning ? (
                          <Pause className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        ) : (
                          <Play className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        )}
                        {isPomodoroRunning ? 'Pause Pomodoro' : 'Resume Pomodoro'}
                      </button>
                    </>
                  ) : null}
                  {ambientPlaying ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => (setMobileMoreOpen(false), toggleAmbientPlay())}
                      className="w-full flex items-center gap-2.5 px-4 py-3 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      Pause Audio
                    </button>
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => (setMobileMoreOpen(false), toggleDarkMode())}
                    className="w-full flex items-center gap-2.5 px-4 py-3 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {state.darkMode ? (
                      <Sun className="w-4 h-4 text-amber-500" />
                    ) : (
                      <Moon className="w-4 h-4 text-slate-500" />
                    )}
                    {state.darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => (setMobileMoreOpen(false), setIsShortcutsOverlayOpen(true))}
                    className="w-full flex items-center gap-2.5 px-4 py-3 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Keyboard className="w-4 h-4 text-slate-500" />
                    Keyboard shortcuts
                  </button>
                  <a
                    role="menuitem"
                    href="https://tools.linklinkgo.com/p/digitaldesk-user-guide-learn-how-to-use.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMobileMoreOpen(false)}
                    className="w-full flex items-center gap-2.5 px-4 py-3 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <HelpCircle className="w-4 h-4 text-slate-500" />
                    Digital Workspace User Guide
                  </a>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        {/* Active Ringing Alarm Banner */}
        <AnimatePresence>
          {ringingAlarm ? (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-rose-600 text-white px-4 sm:px-6 py-3 flex items-center justify-between gap-4 border-b border-rose-700"
            >
              <div className="flex items-center gap-3 min-w-0">
                <AlarmClock className="w-5 h-5 shrink-0" />
                <div className="min-w-0">
                  <p className="font-display font-semibold text-sm truncate">
                    Alarm Ringing · {ringingAlarm.time}
                  </p>
                  <p className="text-xs text-rose-100 truncate">
                    {ringingAlarm.taskName || 'Scheduled Digital Workspace Alarm'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={stopRingingAlarm}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-rose-700 font-semibold text-xs hover:bg-rose-50 shrink-0"
              >
                <VolumeX className="w-4 h-4" />
                Stop Alarm
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Command Palette (Ctrl/Cmd + K) */}
      <ModalFrame
        open={isCommandPaletteOpen}
        onClose={() => {
          setIsCommandPaletteOpen(false);
          setPaletteQuery('');
        }}
        title="Command Palette"
        subtitle="Jump to any section, run a quick action, or search records"
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={paletteQuery}
              onChange={(e) => setPaletteQuery(e.target.value)}
              placeholder="Type a module name, note, task, or command..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Quick Actions
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsCommandPaletteOpen(false);
                    setActivePanel('notes');
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-left bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200"
                >
                  <Plus className="w-4 h-4 text-blue-600" />
                  Open Notes Editor
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsCommandPaletteOpen(false);
                    setActivePanel('tasks');
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-left bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200"
                >
                  <Plus className="w-4 h-4 text-blue-600" />
                  Add a New Task
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleDarkMode();
                    setIsCommandPaletteOpen(false);
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-left bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200"
                >
                  {state.darkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-slate-600" />}
                  Toggle {state.darkMode ? 'Light' : 'Dark'} Mode
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsCommandPaletteOpen(false);
                    setIsDataProtectionOpen(true);
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-left bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Data & Backup Center
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsCommandPaletteOpen(false);
                    setPaletteQuery('');
                    setIsShortcutsOverlayOpen(true);
                  }}
                  className="sm:col-span-2 flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm text-left bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200"
                >
                  <span className="flex items-center gap-2">
                    <Keyboard className="w-4 h-4 text-blue-600" />
                    Quick-Access Panel Shortcuts
                  </span>
                  <kbd className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px] text-slate-500">
                    ?
                  </kbd>
                </button>
              </div>
            </div>

            {palettePanels.length > 0 ? (
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Sections
                </div>
                <div className="space-y-1">
                  {palettePanels.map((p) => {
                    const Icon = p.icon;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setActivePanel(p.id);
                          setIsCommandPaletteOpen(false);
                          setPaletteQuery('');
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4 text-slate-400" />
                          {p.label}
                        </span>
                        {p.shortcut ? (
                          <span className="text-xs font-mono text-slate-400">{p.shortcut}</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {paletteMatches.length > 0 ? (
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Matching Records
                </div>
                <div className="space-y-1">
                  {paletteMatches.map((group) =>
                    group.items.slice(0, 3).map((item) => (
                      <button
                        key={`${group.key}-${item.id}`}
                        type="button"
                        onClick={() => {
                          jumpToRecord(item.targetPanel as PanelId, item.id);
                          setIsCommandPaletteOpen(false);
                          setPaletteQuery('');
                        }}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {item.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {group.label} · {item.meta}
                          </p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </ModalFrame>

      {/* Quick-Access Keyboard Shortcuts Overlay (?) */}
      <KeyboardShortcutsModal />

      {/* Global Confirmation / Info Dialog */}
      <ModalFrame
        open={Boolean(pendingDialog)}
        onClose={() => resolvePendingDialog(false)}
        title={pendingDialog?.title || ''}
        maxWidthClass="max-w-md"
      >
        {pendingDialog ? (
          <div className="space-y-5">
            <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
              {pendingDialog.message}
            </p>
            <div className="flex items-center justify-end gap-2.5">
              {pendingDialog.mode === 'confirm' ? (
                <button
                  type="button"
                  onClick={() => resolvePendingDialog(false)}
                  className="px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {pendingDialog.cancelLabel}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => resolvePendingDialog(true)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold text-white ${
                  pendingDialog.danger
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {pendingDialog.confirmLabel}
              </button>
            </div>
          </div>
        ) : null}
      </ModalFrame>

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg text-sm"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    toast.tone === 'error'
                      ? 'text-rose-500'
                      : toast.tone === 'warning'
                      ? 'text-amber-500'
                      : toast.tone === 'success'
                      ? 'text-emerald-500'
                      : 'text-blue-500'
                  }`}
                />
                <span className="text-slate-800 dark:text-slate-100 truncate">{toast.title}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {toast.action ? (
                  <button
                    type="button"
                    onClick={() => {
                      toast.action?.onClick();
                      dismissToast(toast.id);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                  >
                    {toast.action.label}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
