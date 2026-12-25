'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  Check,
  CheckSquare,
  Download,
  Eye,
  Heart,
  Hash,
  Heading2,
  Maximize2,
  Minimize2,
  Plus,
  Redo2,
  Save,
  Search,
  Square,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import {
  isBoldActiveAtSelection,
  parseNotePreviewBlocks,
  stripBoldMarkers,
  toggleBoldMarkdown,
  type InlineMarkdownRun,
} from '@/lib/pure-logic';
import { downloadTextFile } from '@/lib/storage';

const CATEGORIES = ['General', 'Work', 'Personal', 'Ideas', 'Reminders'] as const;

function renderInlineRuns(runs: InlineMarkdownRun[]) {
  return runs.map((run, idx) => {
    if (run.kind === 'bold') {
      return (
        <strong key={idx} className="font-bold text-slate-900 dark:text-white">
          {run.text}
        </strong>
      );
    }
    if (run.kind === 'code') {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[0.9em] text-blue-700 dark:text-blue-300"
        >
          {run.text}
        </code>
      );
    }
    return <span key={idx}>{run.text}</span>;
  });
}

export function NotesView({ mode }: { mode: 'notes' | 'collaborative' }) {
  const {
    state,
    highlightedRecordId,
    clearHighlight,
    confirmAction,
    upsertNote,
    deleteNote,
    upsertCollaborativeNote,
    toggleCollaborativeLike,
    deleteCollaborativeNote,
  } = useWorkspace();

  const [categoryFilter, setCategoryFilter] = useState('All');
  const [filterText, setFilterText] = useState('');

  // Editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('General');
  const [author, setAuthor] = useState('You');
  const [content, setContent] = useState('');
  const [savedSnapshot, setSavedSnapshot] = useState({
    title: '',
    content: '',
    category: 'General',
    author: 'You',
  });
  const [justSaved, setJustSaved] = useState(false);

  const [fontSize, setFontSize] = useState<14 | 16 | 18>(16);
  const [showLines, setShowLines] = useState(false);
  const [previewFormatted, setPreviewFormatted] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [boldActive, setBoldActive] = useState(false);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);

  const historyRef = useRef<Array<{ value: string; selStart: number; selEnd: number }>>([]);
  const historyIdxRef = useRef(-1);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const draftKey = `digitaldesk-note-draft:${mode}:${editingId || 'new'}`;

  const isDirty =
    editorOpen &&
    (title !== savedSnapshot.title ||
      content !== savedSnapshot.content ||
      category !== savedSnapshot.category ||
      (mode === 'collaborative' && author !== savedSnapshot.author));

  const resetHistory = (val: string) => {
    historyRef.current = [{ value: val, selStart: 0, selEnd: 0 }];
    historyIdxRef.current = 0;
  };

  const pushHistory = (val: string, selStart: number, selEnd: number) => {
    const next = historyRef.current.slice(0, historyIdxRef.current + 1);
    next.push({ value: val, selStart, selEnd });
    historyRef.current = next.slice(-60);
    historyIdxRef.current = historyRef.current.length - 1;
  };

  const openEditor = (
    id: string | null,
    initialTitle = '',
    initialContent = '',
    initialCategory = 'General',
    initialAuthor = 'You'
  ) => {
    const resolvedCategory = initialCategory || 'General';
    const resolvedAuthor = initialAuthor || 'You';
    setEditingId(id);
    setTitle(initialTitle);
    setContent(initialContent);
    setCategory(resolvedCategory);
    setAuthor(resolvedAuthor);
    setSavedSnapshot({
      title: initialTitle,
      content: initialContent,
      category: resolvedCategory,
      author: resolvedAuthor,
    });
    setJustSaved(false);
    resetHistory(initialContent);
    setEditorOpen(true);
    setFocusMode(false);
    setPreviewFormatted(false);

    if (typeof localStorage !== 'undefined') {
      try {
        const key = `digitaldesk-note-draft:${mode}:${id || 'new'}`;
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as { title?: string; content?: string };
          if (parsed.content && parsed.content !== initialContent) {
            setDraftNotice(raw);
            return;
          }
        }
      } catch {
        // ignore invalid draft
      }
    }
    setDraftNotice(null);
  };

  // Handle jump-to-record from Search / Dashboard
  useEffect(() => {
    if (!highlightedRecordId) return;
    const rafId = window.requestAnimationFrame(() => {
      if (mode === 'notes') {
        const found = state.notes.find((n) => n.id === highlightedRecordId);
        if (found) {
          openEditor(found.id, found.title, found.content, found.category);
          clearHighlight();
        }
      } else {
        const found = state.collaborative.find((c) => c.id === highlightedRecordId);
        if (found) {
          openEditor(found.id, found.title, found.content, found.category, found.author);
          clearHighlight();
        }
      }
    });
    return () => window.cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightedRecordId, mode]);

  // Autosave draft while editing dirty content
  useEffect(() => {
    if (!editorOpen || !isDirty || typeof localStorage === 'undefined') return;
    const timer = window.setTimeout(() => {
      try {
        if (title.trim() || content.trim()) {
          localStorage.setItem(draftKey, JSON.stringify({ title, content, category, author }));
        }
      } catch {
        // ignore quota
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [author, category, content, draftKey, editorOpen, isDirty, title]);

  const clearDraftKey = () => {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // ignore storage errors
      }
    }
  };

  const updateBoldStatus = () => {
    const el = textareaRef.current;
    if (!el) return;
    setBoldActive(isBoldActiveAtSelection(content, el.selectionStart, el.selectionEnd));
  };

  const handleToggleBold = () => {
    const el = textareaRef.current;
    if (!el) return;
    const edit = toggleBoldMarkdown(content, el.selectionStart, el.selectionEnd);
    if (!edit) return;
    const nextVal = content.slice(0, edit.from) + edit.text + content.slice(edit.to);
    setContent(nextVal);
    pushHistory(nextVal, edit.selStart, edit.selEnd);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(edit.selStart, edit.selEnd);
        setBoldActive(isBoldActiveAtSelection(nextVal, edit.selStart, edit.selEnd));
      }
    });
  };

  const insertLinePrefix = (prefix: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const pos = el.selectionStart;
    const lineStart = content.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
    const nextVal = content.slice(0, lineStart) + prefix + content.slice(lineStart);
    const nextCaret = pos + prefix.length;
    setContent(nextVal);
    pushHistory(nextVal, nextCaret, nextCaret);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCaret, nextCaret);
      }
    });
  };

  const handleUndo = () => {
    if (historyIdxRef.current <= 0) return;
    historyIdxRef.current -= 1;
    const snap = historyRef.current[historyIdxRef.current];
    setContent(snap.value);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(snap.selStart, snap.selEnd);
      }
    });
  };

  const handleRedo = () => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    historyIdxRef.current += 1;
    const snap = historyRef.current[historyIdxRef.current];
    setContent(snap.value);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(snap.selStart, snap.selEnd);
      }
    });
  };

  const handleSave = (closeAfter = true) => {
    const cleanTitle = title.trim() || 'Untitled Note';
    const cleanAuthor = author.trim() || 'You';
    clearDraftKey();

    if (mode === 'notes') {
      const saved = upsertNote({
        id: editingId || undefined,
        title: cleanTitle,
        content,
        category,
      });
      setEditingId(saved.id);
    } else {
      const saved = upsertCollaborativeNote({
        id: editingId || undefined,
        title: cleanTitle,
        content,
        category,
        author: cleanAuthor,
      });
      setEditingId(saved.id);
    }

    setTitle(cleanTitle);
    setAuthor(cleanAuthor);
    setSavedSnapshot({
      title: cleanTitle,
      content,
      category,
      author: cleanAuthor,
    });
    setDraftNotice(null);

    if (closeAfter) {
      setEditorOpen(false);
      setFocusMode(false);
    } else {
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 2000);
    }
  };

  const handleBack = async () => {
    if (isDirty) {
      const discard = await confirmAction({
        title: 'Discard unsaved note changes?',
        message: 'You have unsaved edits in this note. Leave the editor and discard changes?',
        confirmLabel: 'Discard Changes',
        cancelLabel: 'Keep Editing',
        danger: true,
      });
      if (!discard) return;
    }
    clearDraftKey();
    setDraftNotice(null);
    setEditorOpen(false);
    setFocusMode(false);
  };

  const wordCount = useMemo(() => {
    const clean = stripBoldMarkers(content).trim();
    return clean ? clean.split(/\s+/).length : 0;
  }, [content]);

  const previewBlocks = useMemo(
    () => (previewFormatted ? parseNotePreviewBlocks(content) : []),
    [content, previewFormatted]
  );

  const filteredItems = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (mode === 'notes') {
      return state.notes.filter((n) => {
        if (categoryFilter !== 'All' && n.category !== categoryFilter) return false;
        if (!q) return true;
        return `${n.title} ${n.content} ${n.category}`.toLowerCase().includes(q);
      });
    }
    return state.collaborative.filter((c) => {
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (!q) return true;
      return `${c.title} ${c.content} ${c.author} ${c.category}`.toLowerCase().includes(q);
    });
  }, [categoryFilter, filterText, mode, state.collaborative, state.notes]);

  const lineCount = Math.max(1, content.split('\n').length);

  if (editorOpen) {
    return (
      <div
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
            e.preventDefault();
            handleSave(false);
          }
        }}
        className={
          focusMode
            ? 'fixed inset-0 z-50 bg-white dark:bg-slate-950 p-4 sm:p-8 flex flex-col'
            : 'space-y-4'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to {mode === 'notes' ? 'Notes' : 'Collaborative Notes'}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewFormatted((p) => !p)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                previewFormatted
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {previewFormatted ? 'Edit Markdown' : 'Preview Formatted'}
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  `${(title.trim() || 'note').replace(/[^a-z0-9_-]/gi, '_')}.txt`,
                  `${title}\n\n${stripBoldMarkers(content)}`
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              Export .txt
            </button>
            <button
              type="button"
              onClick={() => setFocusMode((f) => !f)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
            >
              {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              {focusMode ? 'Exit Focus' : 'Focus Mode'}
            </button>
            <button
              type="button"
              onClick={() => handleSave(false)}
              title="Save in place (Ctrl/Cmd+S)"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <Save className="w-3.5 h-3.5" />
              {justSaved ? 'Saved' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              <Check className="w-4 h-4" />
              Save &amp; Close
            </button>
          </div>
        </div>

        {draftNotice ? (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs">
            <span>An unsaved draft was found for this note.</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  try {
                    const parsed = JSON.parse(draftNotice) as {
                      title?: string;
                      content?: string;
                      category?: string;
                      author?: string;
                    };
                    if (parsed.title !== undefined) setTitle(parsed.title);
                    if (parsed.content !== undefined) setContent(parsed.content);
                    if (parsed.category) setCategory(parsed.category);
                    if (parsed.author) setAuthor(parsed.author);
                  } catch {
                    // ignore
                  }
                  setDraftNotice(null);
                }}
                className="px-2.5 py-1 rounded bg-amber-600 text-white font-semibold"
              >
                Restore Draft
              </button>
              <button
                type="button"
                onClick={() => {
                  clearDraftKey();
                  setDraftNotice(null);
                }}
                className="px-2.5 py-1 rounded border border-amber-300 dark:border-amber-700"
              >
                Discard
              </button>
            </div>
          </div>
        ) : null}

        <div className="flex-1 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Note title..."
              className="sm:col-span-6 font-display text-lg font-semibold bg-transparent focus:outline-none text-slate-900 dark:text-slate-100"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Note category"
              className="sm:col-span-3 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {mode === 'collaborative' ? (
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Author name"
                className="sm:col-span-3 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            ) : null}
          </div>

          {/* Formatting Toolbar */}
          <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleBold}
                title="Bold (**text** · Ctrl/Cmd+B)"
                aria-label="Toggle bold"
                className={`p-1.5 rounded-lg border text-xs font-semibold ${
                  boldActive
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                }`}
              >
                <Bold className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => insertLinePrefix('## ')}
                title="Insert Heading (## )"
                aria-label="Insert heading"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <Heading2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => insertLinePrefix('- [ ] ')}
                title="Insert Checklist Item (- [ ] )"
                aria-label="Insert checklist item"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <CheckSquare className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleUndo}
                title="Undo"
                aria-label="Undo"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                title="Redo"
                aria-label="Redo"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <Redo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowLines((l) => !l)}
                title="Toggle line numbers"
                aria-label="Toggle line numbers"
                className={`p-1.5 rounded-lg border ${
                  showLines
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                }`}
              >
                <Hash className="w-4 h-4" />
              </button>
              <select
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value) as 14 | 16 | 18)}
                aria-label="Editor font size"
                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value={14}>14px</option>
                <option value={16}>16px</option>
                <option value={18}>18px</option>
              </select>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {isDirty ? (
                <span className="text-amber-600 dark:text-amber-400 font-medium">Unsaved changes</span>
              ) : (
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">Saved</span>
              )}
              <span>
                {wordCount} words · {content.length} chars
              </span>
            </div>
          </div>

          {previewFormatted ? (
            <div
              className="flex-1 p-5 overflow-y-auto space-y-2 leading-relaxed text-slate-800 dark:text-slate-200"
              style={{ fontSize: `${fontSize}px` }}
            >
              {previewBlocks.map((block, idx) => {
                if (block.kind === 'empty') {
                  return <div key={idx} className="h-2" />;
                }
                if (block.kind === 'heading') {
                  const headingClass =
                    block.level === 1
                      ? 'font-display text-2xl font-bold text-slate-900 dark:text-white pt-1'
                      : block.level === 2
                      ? 'font-display text-xl font-bold text-slate-900 dark:text-white pt-1'
                      : 'font-display text-lg font-semibold text-slate-900 dark:text-white pt-0.5';
                  return (
                    <div key={idx} className={headingClass}>
                      {renderInlineRuns(block.runs)}
                    </div>
                  );
                }
                if (block.kind === 'quote') {
                  return (
                    <blockquote
                      key={idx}
                      className="pl-3.5 py-1 border-l-2 border-blue-500 text-slate-600 dark:text-slate-300 italic"
                    >
                      {renderInlineRuns(block.runs)}
                    </blockquote>
                  );
                }
                if (block.kind === 'checklist') {
                  return (
                    <div key={idx} className="flex items-start gap-2.5 pl-1">
                      {block.checked ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-1 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 mt-1 shrink-0" />
                      )}
                      <span
                        className={
                          block.checked ? 'line-through text-slate-400 dark:text-slate-500' : ''
                        }
                      >
                        {renderInlineRuns(block.runs)}
                      </span>
                    </div>
                  );
                }
                if (block.kind === 'bullet') {
                  return (
                    <div key={idx} className="flex items-start gap-2.5 pl-2">
                      <span className="text-blue-600 dark:text-blue-400 font-bold">•</span>
                      <span>{renderInlineRuns(block.runs)}</span>
                    </div>
                  );
                }
                return <p key={idx}>{renderInlineRuns(block.runs)}</p>;
              })}
            </div>
          ) : (
            <div className="flex-1 flex min-h-96">
              {showLines ? (
                <div
                  aria-hidden="true"
                  className="select-none py-4 px-3 text-right font-mono text-slate-400 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 leading-relaxed tabular-nums"
                  style={{ fontSize: `${fontSize}px` }}
                >
                  {Array.from({ length: lineCount }, (_, idx) => (
                    <div key={idx}>{idx + 1}</div>
                  ))}
                </div>
              ) : null}
              <textarea
                ref={textareaRef}
                value={content}
                onChange={(e) => {
                  const val = e.target.value;
                  setContent(val);
                  pushHistory(val, e.target.selectionStart, e.target.selectionEnd);
                }}
                onSelect={updateBoldStatus}
                onKeyUp={updateBoldStatus}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
                    e.preventDefault();
                    handleToggleBold();
                  }
                }}
                placeholder="Write here... Supports # headings, - checklists, **bold** (Ctrl/Cmd+B), and Ctrl/Cmd+S to save in place."
                className="flex-1 w-full p-4 bg-transparent resize-none focus:outline-none leading-relaxed text-slate-900 dark:text-slate-100"
                style={{ fontSize: `${fontSize}px` }}
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', ...CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                categoryFilter === cat
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter notes..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => openEditor(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium shrink-0"
          >
            <Plus className="w-4 h-4" />
            New Note
          </button>
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No {mode === 'notes' ? 'notes' : 'collaborative notes'} found yet.
          </p>
          <button
            type="button"
            onClick={() => openEditor(null)}
            className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Create Your First Note
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const isCollab = mode === 'collaborative';
            const collabItem = isCollab ? (item as (typeof state.collaborative)[number]) : null;
            return (
              <div
                key={item.id}
                className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
              >
                <button
                  type="button"
                  onClick={() =>
                    openEditor(
                      item.id,
                      item.title,
                      item.content,
                      item.category,
                      collabItem?.author
                    )
                  }
                  className="text-left space-y-2"
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.category || 'General'} · {new Date(item.date).toLocaleDateString()}
                    {collabItem ? ` · By ${collabItem.author}` : ''}
                  </p>
                  <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 line-clamp-1 group-hover:text-blue-600">
                    {item.title || 'Untitled Note'}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                    {stripBoldMarkers(item.content) || 'Empty note'}
                  </p>
                </button>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    {collabItem ? (
                      <button
                        type="button"
                        onClick={() => toggleCollaborativeLike(collabItem.id)}
                        className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg border ${
                          collabItem.liked
                            ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-400'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500'
                        }`}
                      >
                        <Heart className="w-3.5 h-3.5" />
                        <span className="tabular-nums">{collabItem.likes}</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          `${(item.title || 'note').replace(/[^a-z0-9_-]/gi, '_')}.txt`,
                          `${item.title}\n\n${stripBoldMarkers(item.content)}`
                        )
                      }
                      aria-label="Download note as text"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      isCollab ? deleteCollaborativeNote(item.id) : deleteNote(item.id)
                    }
                    aria-label="Move note to Recycle Bin"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
