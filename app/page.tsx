'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlarmsView, NotificationsView } from '@/components/AlarmsNotificationsView';
import { AppShell } from '@/components/AppShell';
import { CalendarView } from '@/components/CalendarView';
import { DashboardView } from '@/components/DashboardView';
import { HabitsView } from '@/components/HabitsView';
import { LearningView } from '@/components/LearningView';
import {
  FavoritesView,
  RecycleBinView,
  ScreenshotsView,
  ShortcutsView,
  WellnessView,
} from '@/components/LibraryViews';
import { NotesView } from '@/components/NotesView';
import { PlannerView } from '@/components/PlannerView';
import { DataProtectionModal, SearchView } from '@/components/SearchAndBackupViews';
import { TasksView } from '@/components/TasksView';
import { TodoBoardView } from '@/components/TodoBoardView';
import { useWorkspace, WorkspaceProvider } from '@/contexts/WorkspaceContext';

function WorkspaceContent() {
  const { activePanel, isHydrated } = useWorkspace();

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-display font-bold text-lg">
            D
          </div>
          <p className="text-sm font-medium">Loading DigitalDesk workspace...</p>
        </div>
      </div>
    );
  }

  const renderPanel = () => {
    switch (activePanel) {
      case 'dashboard':
        return <DashboardView />;
      case 'planner':
        return <PlannerView />;
      case 'notes':
        return <NotesView mode="notes" />;
      case 'collaborative':
        return <NotesView mode="collaborative" />;
      case 'tasks':
        return <TasksView />;
      case 'todolist':
        return <TodoBoardView />;
      case 'habits':
        return <HabitsView />;
      case 'learning':
        return <LearningView />;
      case 'favorites':
        return <FavoritesView />;
      case 'screenshots':
        return <ScreenshotsView />;
      case 'calendar':
        return <CalendarView />;
      case 'alarms':
        return <AlarmsView />;
      case 'notifications':
        return <NotificationsView />;
      case 'wellness':
        return <WellnessView />;
      case 'shortcuts':
        return <ShortcutsView />;
      case 'recyclebin':
        return <RecycleBinView />;
      case 'search':
        return <SearchView />;
    }
  };

  return (
    <AppShell>
      <AnimatePresence mode="wait">
        <motion.div
          key={activePanel}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.14 }}
        >
          {renderPanel()}
        </motion.div>
      </AnimatePresence>
      <DataProtectionModal />
    </AppShell>
  );
}

export default function HomePage() {
  return (
    <WorkspaceProvider>
      <WorkspaceContent />
    </WorkspaceProvider>
  );
}
