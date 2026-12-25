'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  Edit3,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { localDateKey } from '@/lib/pure-logic';
import type { TodoStatus } from '@/lib/types';

const COLUMNS: Array<{ status: TodoStatus; label: string }> = [
  { status: 'not-started', label: 'Not Started' },
  { status: 'in-progress', label: 'In Progress' },
  { status: 'completed', label: 'Completed' },
];

export function TodoBoardView() {
  const {
    state,
    highlightedRecordId,
    createTodo,
    updateTodo,
    updateTodoStatus,
    toggleTodoPriority,
    deleteTodo,
    addPlannerActivity,
  } = useWorkspace();

  const [text, setText] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState(false);

  const [boardSearch, setBoardSearch] = useState('');
  const [priorityOnly, setPriorityOnly] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPriority, setEditPriority] = useState(false);

  const { todolist } = state;

  const grouped = useMemo(() => {
    const q = boardSearch.trim().toLowerCase();
    const map: Record<TodoStatus, typeof todolist> = {
      'not-started': [],
      'in-progress': [],
      completed: [],
    };
    for (const item of todolist) {
      if (priorityOnly && !item.priority) continue;
      if (q && !`${item.text} ${item.description || ''}`.toLowerCase().includes(q)) continue;
      map[item.status] = map[item.status] || [];
      map[item.status].push(item);
    }
    return map;
  }, [boardSearch, priorityOnly, todolist]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    createTodo(text.trim(), description.trim(), priority);
    setText('');
    setDescription('');
    setPriority(false);
  };

  const startEdit = (item: (typeof todolist)[number]) => {
    setEditingId(item.id);
    setEditText(item.text);
    setEditDescription(item.description || '');
    setEditPriority(Boolean(item.priority));
  };

  const saveEdit = (id: string) => {
    if (!editText.trim()) return;
    updateTodo(id, {
      text: editText.trim(),
      description: editDescription.trim(),
      priority: editPriority,
    });
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 md:grid-cols-12 gap-3"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add a To-Do card title..."
          className="md:col-span-4 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          required
        />
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional description or context..."
          className="md:col-span-5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
        />
        <button
          type="button"
          onClick={() => setPriority((p) => !p)}
          className={`md:col-span-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border text-sm font-medium ${
            priority
              ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
          aria-label="Toggle priority"
        >
          <Star className="w-4 h-4" fill={priority ? 'currentColor' : 'none'} />
        </button>
        <button
          type="submit"
          className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
        >
          <Plus className="w-4 h-4" />
          Add To-Do
        </button>
      </form>

      {/* Search & Priority Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPriorityOnly((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
              priorityOnly
                ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Star className="w-3.5 h-3.5" fill={priorityOnly ? 'currentColor' : 'none'} />
            Priority Only
          </button>
        </div>

        <div className="relative w-full sm:w-60">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={boardSearch}
            onChange={(e) => setBoardSearch(e.target.value)}
            placeholder="Filter To-Do cards..."
            aria-label="Filter To-Do cards"
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {COLUMNS.map((col, colIdx) => {
          const items = grouped[col.status];
          return (
            <section
              key={col.status}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col"
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="font-display font-semibold text-sm">{col.label}</h3>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {items.length}
                </span>
              </div>

              <div className="p-3 space-y-2.5 flex-1">
                {items.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">No items here</p>
                ) : (
                  items.map((item) => {
                    const isHighlighted = highlightedRecordId === item.id;
                    const isEditing = editingId === item.id;

                    if (isEditing) {
                      return (
                        <div
                          key={item.id}
                          data-record-id={item.id}
                          className="p-3.5 rounded-lg border border-blue-400 bg-blue-50/40 dark:bg-blue-950/20 space-y-2.5"
                        >
                          <input
                            type="text"
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            aria-label="Edit card title"
                            className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium"
                          />
                          <textarea
                            rows={2}
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            placeholder="Description..."
                            aria-label="Edit card description"
                            className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs resize-none"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setEditPriority((p) => !p)}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-xs ${
                                editPriority
                                  ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                              }`}
                            >
                              <Star className="w-3 h-3" fill={editPriority ? 'currentColor' : 'none'} />
                              Priority
                            </button>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                              >
                                <X className="w-3 h-3" />
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => saveEdit(item.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-semibold"
                              >
                                <Check className="w-3 h-3" />
                                Save
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={item.id}
                        data-record-id={item.id}
                        className={`p-3.5 rounded-lg border bg-slate-50/70 dark:bg-slate-800/50 space-y-2.5 ${
                          isHighlighted
                            ? 'border-blue-500 ring-1 ring-blue-300 dark:ring-blue-700'
                            : 'border-slate-200 dark:border-slate-700/80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={`text-sm font-semibold ${
                              item.status === 'completed'
                                ? 'line-through text-slate-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {item.text}
                          </p>
                          <button
                            type="button"
                            onClick={() => toggleTodoPriority(item.id)}
                            aria-label="Toggle priority"
                            className={`shrink-0 ${item.priority ? 'text-amber-500' : 'text-slate-400'}`}
                          >
                            <Star className="w-4 h-4" fill={item.priority ? 'currentColor' : 'none'} />
                          </button>
                        </div>

                        {item.description ? (
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {item.description}
                          </p>
                        ) : null}

                        <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60 text-xs">
                          <div className="flex flex-wrap items-center gap-1">
                            {colIdx > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  updateTodoStatus(item.id, COLUMNS[colIdx - 1].status)
                                }
                                title={`Move to ${COLUMNS[colIdx - 1].label}`}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <ArrowLeft className="w-3 h-3" />
                                {COLUMNS[colIdx - 1].label}
                              </button>
                            ) : null}
                            {colIdx < COLUMNS.length - 1 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  updateTodoStatus(item.id, COLUMNS[colIdx + 1].status)
                                }
                                title={`Move to ${COLUMNS[colIdx + 1].label}`}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                {COLUMNS[colIdx + 1].label}
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            ) : null}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {item.status !== 'completed' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  addPlannerActivity({
                                    title: item.text,
                                    project: item.priority ? 'Priority Task' : 'To-Do Board',
                                    date: localDateKey(new Date()),
                                    minutes: 30,
                                  })
                                }
                                title="Schedule 30m focus block in today's Planner"
                                aria-label="Schedule to-do on planner"
                                className="p-1 text-slate-400 hover:text-blue-600"
                              >
                                <CalendarClock className="w-3.5 h-3.5" />
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => startEdit(item)}
                              title="Edit card"
                              aria-label="Edit to-do"
                              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTodo(item.id)}
                              aria-label="Delete to-do"
                              className="p-1 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
