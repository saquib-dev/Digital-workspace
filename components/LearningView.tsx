'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  Edit3,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { ModalFrame } from '@/components/DialogModal';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import {
  formatMinutesLabel,
  getLearningPathStats,
  localDateKey,
  parseLearningStepLines,
} from '@/lib/pure-logic';
import { downloadJsonFile } from '@/lib/storage';
import type { LearningPathItem, LearningPathStatus } from '@/lib/types';

export function LearningView() {
  const {
    state,
    highlightedRecordId,
    upsertLearningPath,
    toggleLearningStep,
    reorderLearningStep,
    addLearningSession,
    setLearningPathStatus,
    deleteLearningPath,
    importLearningPaths,
    pushToast,
  } = useWorkspace();

  const [statusFilter, setStatusFilter] = useState<'all' | LearningPathStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPath, setEditingPath] = useState<LearningPathItem | null>(null);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [outcome, setOutcome] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [stepLines, setStepLines] = useState('');

  // Session logger modal
  const [sessionPath, setSessionPath] = useState<LearningPathItem | null>(null);
  const [sessionDate, setSessionDate] = useState(localDateKey(new Date()));
  const [sessionMinutes, setSessionMinutes] = useState(30);
  const [sessionNote, setSessionNote] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openCreate = () => {
    setEditingPath(null);
    setTitle('');
    setSubject('');
    setOutcome('');
    setTargetDate('');
    setStepLines('');
    setModalOpen(true);
  };

  const openEdit = (path: LearningPathItem) => {
    setEditingPath(path);
    setTitle(path.title);
    setSubject(path.subject);
    setOutcome(path.outcome);
    setTargetDate(path.targetDate);
    setStepLines(
      path.steps
        .map((s) => (s.estimatedMinutes ? `${s.title} | ${s.estimatedMinutes}` : s.title))
        .join('\n')
    );
    setModalOpen(true);
  };

  const handleSavePath = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const { steps, error } = parseLearningStepLines(stepLines);
    if (error) {
      pushToast(error, 'warning');
      return;
    }

    // Preserve completion status for matching step titles when editing
    const prevByTitle = new Map(
      (editingPath?.steps || []).map((s) => [s.title.toLowerCase(), s])
    );
    const mergedSteps = steps.map((s) => {
      const prev = prevByTitle.get(s.title.toLowerCase());
      return prev ? { ...s, id: prev.id, completed: prev.completed, completedAt: prev.completedAt } : s;
    });

    upsertLearningPath({
      id: editingPath?.id,
      title: title.trim(),
      subject: subject.trim(),
      outcome: outcome.trim(),
      targetDate,
      steps: mergedSteps,
    });
    setModalOpen(false);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      await importLearningPaths(JSON.parse(text));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Invalid learning-paths.json file.', 'error');
    }
  };

  const filteredPaths = useMemo(() => {
    if (statusFilter === 'all') return state.learningPaths;
    return state.learningPaths.filter((p) => p.status === statusFilter);
  }, [state.learningPaths, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'active', 'paused', 'completed', 'archived'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize ${
                statusFilter === status
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadJsonFile('learning-paths.json', state.learningPaths)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
          >
            <Upload className="w-3.5 h-3.5" />
            Import
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImport}
            className="hidden"
          />
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            New Learning Path
          </button>
        </div>
      </div>

      {filteredPaths.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No learning paths in this view. Create a structured curriculum with timed milestones.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Create Learning Path
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPaths.map((path) => {
            const stats = getLearningPathStats(path);
            const isHighlighted = highlightedRecordId === path.id;
            return (
              <section
                key={path.id}
                data-record-id={path.id}
                className={`rounded-xl border bg-white dark:bg-slate-900 p-5 space-y-4 ${
                  isHighlighted
                    ? 'border-blue-500 ring-1 ring-blue-300 dark:ring-blue-700'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="capitalize font-medium text-blue-600 dark:text-blue-400">
                        {path.status}
                      </span>
                      {path.subject ? <span>· {path.subject}</span> : null}
                      {path.targetDate ? <span className="tabular-nums">· Target {path.targetDate}</span> : null}
                      <span className="tabular-nums">
                        · {formatMinutesLabel(stats.sessionMinutes)} studied
                      </span>
                    </div>
                    <h3 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-100">
                      {path.title}
                    </h3>
                    {path.outcome ? (
                      <p className="text-sm text-slate-600 dark:text-slate-300">{path.outcome}</p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={path.status}
                      onChange={(e) =>
                        setLearningPathStatus(path.id, e.target.value as LearningPathStatus)
                      }
                      aria-label="Learning path status"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
                    >
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="completed">Completed</option>
                      <option value="archived">Archived</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setSessionPath(path);
                        setSessionDate(localDateKey(new Date()));
                        setSessionMinutes(30);
                        setSessionNote('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Clock className="w-3.5 h-3.5 text-blue-600" />
                      Log Study
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(path)}
                      aria-label="Edit learning path"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteLearningPath(path.id)}
                      aria-label="Delete learning path"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>
                      {stats.done} of {stats.total} steps completed
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {stats.percent}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all"
                      style={{ width: `${stats.percent}%` }}
                    />
                  </div>
                </div>

                {/* Steps */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-100 dark:border-slate-800">
                  {path.steps.map((step, idx) => (
                    <div
                      key={step.id}
                      className="px-3 py-2.5 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => toggleLearningStep(path.id, step.id)}
                        className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                      >
                        {step.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span
                          className={`text-sm truncate ${
                            step.completed
                              ? 'line-through text-slate-400'
                              : 'text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {step.title}
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {step.estimatedMinutes > 0 ? (
                          <span className="text-xs text-slate-400 tabular-nums mr-1">
                            {formatMinutesLabel(step.estimatedMinutes)}
                          </span>
                        ) : null}
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => reorderLearningStep(path.id, step.id, -1)}
                          aria-label="Move step up"
                          className="p-1 rounded text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === path.steps.length - 1}
                          onClick={() => reorderLearningStep(path.id, step.id, 1)}
                          aria-label="Move step down"
                          className="p-1 rounded text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Create / Edit Learning Path Modal */}
      <ModalFrame
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPath ? 'Edit Learning Path' : 'New Learning Path'}
        subtitle="Add one step per line, with optional estimate (e.g. Read Chapter 1 | 45)"
      >
        <form onSubmit={handleSavePath} className="space-y-4">
          <label className="block text-xs font-medium space-y-1">
            <span>Path Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. System Design Foundations"
              maxLength={120}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium space-y-1">
              <span>Subject</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Architecture"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>
            <label className="block text-xs font-medium space-y-1">
              <span>Target Date</span>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>
          </div>
          <label className="block text-xs font-medium space-y-1">
            <span>Goal / Outcome</span>
            <input
              type="text"
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              placeholder="What you will be able to build or explain"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </label>
          <label className="block text-xs font-medium space-y-1">
            <span>Steps (one per line, optional | minutes)</span>
            <textarea
              rows={5}
              value={stepLines}
              onChange={(e) => setStepLines(e.target.value)}
              placeholder={'Read guide | 30\nBuild mini prototype | 60\nWrite summary notes'}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
            >
              {editingPath ? 'Save Changes' : 'Create Path'}
            </button>
          </div>
        </form>
      </ModalFrame>

      {/* Log Study Session Modal */}
      <ModalFrame
        open={Boolean(sessionPath)}
        onClose={() => setSessionPath(null)}
        title="Log Study Session"
        subtitle={sessionPath?.title}
        maxWidthClass="max-w-sm"
      >
        {sessionPath ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addLearningSession(sessionPath.id, {
                date: sessionDate,
                minutes: Number(sessionMinutes) || 30,
                note: sessionNote.trim(),
              });
              setSessionPath(null);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-medium space-y-1">
                <span>Date</span>
                <input
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </label>
              <label className="text-xs font-medium space-y-1">
                <span>Minutes</span>
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={sessionMinutes}
                  onChange={(e) => setSessionMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
                />
              </label>
            </div>
            <label className="block text-xs font-medium space-y-1">
              <span>Session Note</span>
              <input
                type="text"
                value={sessionNote}
                onChange={(e) => setSessionNote(e.target.value)}
                placeholder="Key takeaway or milestone completed"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSessionPath(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-sm font-medium"
              >
                Log Session
              </button>
            </div>
          </form>
        ) : null}
      </ModalFrame>
    </div>
  );
}
