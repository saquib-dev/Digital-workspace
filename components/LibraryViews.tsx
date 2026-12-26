'use client';

import React, { useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import {
  Copy,
  Download,
  ExternalLink,
  HeartPulse,
  ImagePlus,
  Keyboard,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ModalFrame } from '@/components/DialogModal';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import {
  GLOBAL_ACTION_SHORTCUTS,
  isAllowedFavoriteUrl,
  isAllowedImageDataUrl,
  PANEL_SHORTCUTS,
} from '@/lib/pure-logic';
import { createScreenshotThumbnail } from '@/lib/storage';
import type { RecycleBinType, ScreenshotItem } from '@/lib/types';

export function FavoritesView() {
  const { state, addFavorite, deleteFavorite, pushToast } = useWorkspace();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) return;
    const normalized =
      !/^(https?:\/\/|file:\/\/|\/|[A-Za-z]:\\)/i.test(url.trim())
        ? `https://${url.trim()}`
        : url.trim();
    if (!isAllowedFavoriteUrl(normalized)) {
      pushToast('Please enter a valid http(s) URL or local file path.', 'warning');
      return;
    }
    addFavorite(name.trim(), normalized);
    setName('');
    setUrl('');
  };

  const handleCopy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      pushToast('Link copied to clipboard.', 'success');
    } catch {
      pushToast('Unable to access clipboard.', 'warning');
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-12 gap-3"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Bookmark title..."
          required
          className="sm:col-span-4 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
        />
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com or local path..."
          required
          className="sm:col-span-6 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
        />
        <button
          type="submit"
          className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
        >
          <Plus className="w-4 h-4" />
          Save Link
        </button>
      </form>

      {state.favorites.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center text-sm text-slate-500">
          No saved favorites yet. Add frequent tools, documents, or references above.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {state.favorites.map((fav) => {
            const isWebUrl = /^https?:\/\//i.test(fav.url);
            return (
              <div
                key={fav.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3"
              >
                <div className="min-w-0">
                  <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 truncate">
                    {fav.name}
                  </h3>
                  <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                    {fav.url}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    {isWebUrl ? (
                      <a
                        href={fav.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-medium hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => handleCopy(fav.url)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteFavorite(fav.id)}
                    aria-label="Delete favorite"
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

export function ScreenshotsView() {
  const { state, addScreenshot, deleteScreenshot, pushToast } = useWorkspace();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [lightboxItem, setLightboxItem] = useState<ScreenshotItem | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      pushToast('Image exceeds the 10MB limit.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!isAllowedImageDataUrl(dataUrl)) {
        pushToast('Only PNG, JPEG, GIF, and WebP images are supported.', 'warning');
        return;
      }
      const thumb = await createScreenshotThumbnail(dataUrl);
      addScreenshot({
        title: title.trim() || file.name.replace(/\.[^.]+$/, ''),
        description: description.trim(),
        imageData: dataUrl,
        thumbnailData: thumb,
      });
      setTitle('');
      setDescription('');
    };
    reader.readAsDataURL(file);
  };

  const downloadImage = (item: ScreenshotItem) => {
    const a = document.createElement('a');
    a.href = item.imageData;
    a.download = `${(item.title || 'screenshot').replace(/[^a-z0-9_-]/gi, '_')}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Screenshot title (optional)..."
          className="sm:col-span-4 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
        />
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Caption or context..."
          className="sm:col-span-5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
        >
          <ImagePlus className="w-4 h-4" />
          Upload Screenshot
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          onChange={handleFile}
          className="hidden"
        />
      </div>

      {state.screenshots.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center text-sm text-slate-500">
          No screenshots saved yet. Upload PNG, JPEG, GIF, or WebP images up to 10MB.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {state.screenshots.map((shot) => (
            <div
              key={shot.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => setLightboxItem(shot)}
                className="relative h-44 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
              >
                <Image
                  src={shot.thumbnailData || shot.imageData}
                  alt={shot.title}
                  fill
                  referrerPolicy="no-referrer"
                  className="object-cover hover:scale-105 transition-transform"
                />
              </button>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                    {shot.title}
                  </h3>
                  {shot.description ? (
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2">{shot.description}</p>
                  ) : null}
                  <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                    {new Date(shot.date).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => downloadImage(shot)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteScreenshot(shot.id)}
                    aria-label="Move screenshot to Recycle Bin"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Viewer */}
      <ModalFrame
        open={Boolean(lightboxItem)}
        onClose={() => setLightboxItem(null)}
        title={lightboxItem?.title || 'Screenshot'}
        subtitle={lightboxItem?.description}
        maxWidthClass="max-w-4xl"
      >
        {lightboxItem ? (
          <div className="space-y-4">
            <div className="relative w-full h-[60vh] bg-slate-100 dark:bg-slate-950 rounded-lg overflow-hidden">
              <Image
                src={lightboxItem.imageData}
                alt={lightboxItem.title}
                fill
                referrerPolicy="no-referrer"
                className="object-contain"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => downloadImage(lightboxItem)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                Download Original
              </button>
            </div>
          </div>
        ) : null}
      </ModalFrame>
    </div>
  );
}

export function RecycleBinView() {
  const {
    state,
    restoreFromRecycleBin,
    deletePermanentlyFromRecycleBin,
    emptyRecycleBin,
  } = useWorkspace();

  const [typeFilter, setTypeFilter] = useState<'all' | RecycleBinType>('all');

  const items = useMemo(() => {
    if (typeFilter === 'all') return state.recycleBin;
    return state.recycleBin.filter((r) => r.type === typeFilter);
  }, [state.recycleBin, typeFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              'all',
              'note',
              'task',
              'todo',
              'habit',
              'learning path',
              'collaborative',
              'favorite',
              'screenshot',
            ] as const
          ).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize ${
                typeFilter === t
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {state.recycleBin.length > 0 ? (
          <button
            type="button"
            onClick={emptyRecycleBin}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold w-fit"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Empty Bin ({state.recycleBin.length})
          </button>
        ) : null}
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Deleted records stay in your local Recycle Bin for 30 days before automatic cleanup.
      </p>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {items.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Recycle Bin is empty.
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {String(item.title || item.text || item.name || 'Untitled Item')}
                </p>
                <p className="text-xs text-slate-500 capitalize tabular-nums">
                  {item.type} · Deleted {new Date(item.deletedAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => restoreFromRecycleBin(item.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
                  Restore
                </button>
                <button
                  type="button"
                  onClick={() => deletePermanentlyFromRecycleBin(item.id)}
                  aria-label="Delete permanently"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

const WELLNESS_LINKS = [
  {
    title: 'Digital Workspace Official User Guide',
    description: 'Walkthrough of planner workflows, local data protection, habits, and focus tracking.',
    url: 'https://tools.linklinkgo.com/p/digitaldesk-user-guide-learn-how-to-use.html',
  },
  {
    title: 'Digital Wellness & Online Life Course',
    description: 'Healthy screen habits, online focus routines, and attention management practices.',
    url: 'https://www.linklinkgo.com/p/digital-wellness-and-online-life-course.html',
  },
  {
    title: 'How to Search Effectively Online',
    description: 'Practical research skills and information verification techniques.',
    url: 'https://www.linklinkgo.com/p/course-on-how-do-you-search-on-internet.html',
  },
  {
    title: 'Essential Digital Wellness Tools',
    description: 'Curated tools for mindful digital work and distraction reduction.',
    url: 'https://www.linklinkgo.com/p/essential-digital-wellness-tools-for.html',
  },
  {
    title: 'Streamline Your Online Workflow',
    description: 'Utilities to simplify everyday office work and browser productivity.',
    url: 'https://www.linklinkgo.com/p/essential-online-tools-to-streamline.html',
  },
  {
    title: 'LinkLinkGo Tech Tips Archive',
    description: 'Security, productivity, and browser office tips.',
    url: 'https://www.linklinkgo.com/search/label/Tech%20Tips',
  },
];

export function WellnessView() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2.5">
        <HeartPulse className="w-5 h-5 text-emerald-600" />
        <div>
          <h2 className="font-display text-lg font-bold">Digital Wellness & Guides</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Curated guides for balanced screen time, safer browsing, and productive deep work.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {WELLNESS_LINKS.map((item) => (
          <a
            key={item.url}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 hover:border-blue-400 dark:hover:border-blue-700 transition-colors"
          >
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 group-hover:text-blue-600">
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {item.description}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400">
              Open Resource <ExternalLink className="w-3.5 h-3.5" />
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}

export function ShortcutsView() {
  const { setActivePanel, setIsShortcutsOverlayOpen } = useWorkspace();

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Keyboard className="w-5 h-5 text-blue-600 shrink-0" />
          <div>
            <h2 className="font-display text-lg font-bold">Keyboard Shortcuts</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Press <kbd className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono text-[11px]">?</kbd> anywhere to open the quick-jump overlay, or click any panel below.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsShortcutsOverlayOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 w-fit"
        >
          <Keyboard className="w-3.5 h-3.5" />
          Open Quick-Jump Overlay (?)
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {GLOBAL_ACTION_SHORTCUTS.map((row) => (
          <div key={row.keys} className="px-4 py-3 flex items-center justify-between gap-4">
            <span className="text-sm text-slate-700 dark:text-slate-200">{row.description}</span>
            <kbd className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs text-slate-700 dark:text-slate-200 shrink-0">
              {row.keys}
            </kbd>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Panel Navigation
        </h3>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {PANEL_SHORTCUTS.map((row) => (
            <button
              key={row.panelId}
              type="button"
              onClick={() => setActivePanel(row.panelId)}
              className="w-full px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="text-sm text-slate-700 dark:text-slate-200">
                Go to {row.label}
              </span>
              <span className="flex items-center gap-2 shrink-0">
                <kbd className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs text-slate-700 dark:text-slate-200">
                  ? then {row.quickKeyLabel}
                </kbd>
                <kbd className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs text-slate-700 dark:text-slate-200">
                  {row.globalShortcut}
                </kbd>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
