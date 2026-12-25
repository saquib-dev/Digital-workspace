'use client';

import React from 'react';
import {
  AlarmClock,
  Bell,
  Calendar,
  CheckSquare,
  FileText,
  GraduationCap,
  HeartPulse,
  Image as ImageIcon,
  Kanban,
  Keyboard,
  LayoutDashboard,
  Repeat,
  Search,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { ModalFrame } from '@/components/DialogModal';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import {
  GLOBAL_ACTION_SHORTCUTS,
  PANEL_SHORTCUTS,
  type PanelShortcutDef,
  type ShortcutGroupName,
} from '@/lib/pure-logic';
import type { PanelId } from '@/lib/types';

const PANEL_ICONS: Record<PanelId, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  planner: Calendar,
  calendar: Calendar,
  notes: FileText,
  tasks: CheckSquare,
  todolist: Kanban,
  collaborative: Users,
  habits: Repeat,
  learning: GraduationCap,
  favorites: Star,
  screenshots: ImageIcon,
  alarms: AlarmClock,
  notifications: Bell,
  recyclebin: Trash2,
  wellness: HeartPulse,
  shortcuts: Keyboard,
  search: Search,
};

const GROUP_ORDER: ShortcutGroupName[] = [
  'Workspace',
  'Daily Work',
  'Growth',
  'Resources',
  'System',
];

export function KeyboardShortcutsModal() {
  const {
    activePanel,
    setActivePanel,
    isShortcutsOverlayOpen,
    setIsShortcutsOverlayOpen,
  } = useWorkspace();

  const handleJump = (panelId: PanelId) => {
    setActivePanel(panelId);
    setIsShortcutsOverlayOpen(false);
  };

  const grouped = GROUP_ORDER.map((group) => ({
    group,
    items: PANEL_SHORTCUTS.filter((item) => item.group === group),
  }));

  return (
    <ModalFrame
      open={isShortcutsOverlayOpen}
      onClose={() => setIsShortcutsOverlayOpen(false)}
      title="Quick-Access Keyboard Shortcuts"
      subtitle="Press a highlighted key to jump directly to any panel, or use Alt + key anytime"
      maxWidthClass="max-w-5xl"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-4">
          {grouped.map(({ group, items }) => (
            <div key={group} className="space-y-1.5">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-1">
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                  {group}
                </h3>
                <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                  {items.length} panels
                </span>
              </div>

              <div className="space-y-0.5">
                {items.map((item: PanelShortcutDef) => {
                  const Icon = PANEL_ICONS[item.panelId];
                  const isCurrent = activePanel === item.panelId;
                  return (
                    <button
                      key={item.panelId}
                      type="button"
                      onClick={() => handleJump(item.panelId)}
                      className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-left transition-colors border ${
                        isCurrent
                          ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                          : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isCurrent
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        />
                        <span className="text-[13px] font-medium truncate">{item.label}</span>
                        {isCurrent ? (
                          <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 shrink-0">
                            · Current
                          </span>
                        ) : null}
                      </span>

                      <span className="flex items-center gap-1.5 shrink-0">
                        <span className="hidden xl:inline text-[11px] font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                          {item.globalShortcut}
                        </span>
                        <kbd className="min-w-6 h-6 px-1.5 inline-flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                          {item.quickKeyLabel}
                        </kbd>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-1">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                Global &amp; Editor
              </h3>
              <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                {GLOBAL_ACTION_SHORTCUTS.length} actions
              </span>
            </div>

            <div className="space-y-0.5">
              {GLOBAL_ACTION_SHORTCUTS.map((action) => (
                <div
                  key={action.keys}
                  className="flex items-center justify-between gap-2 px-2 py-1.5 text-[13px]"
                >
                  <span className="text-slate-600 dark:text-slate-300 truncate">
                    {action.description}
                  </span>
                  <kbd className="px-1.5 h-6 inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
                    {action.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <span>Shortcuts stay paused while typing inside text fields.</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleJump('shortcuts')}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium whitespace-nowrap"
            >
              View Full Reference
            </button>
            <button
              type="button"
              onClick={() => setIsShortcutsOverlayOpen(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium whitespace-nowrap"
            >
              Done (Esc)
            </button>
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}
