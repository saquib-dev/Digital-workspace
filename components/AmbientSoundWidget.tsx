'use client';

import React from 'react';
import {
  CloudRain,
  Coffee,
  Headphones,
  Pause,
  Play,
  Trees,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { AMBIENT_SOUNDS, getActiveAmbientSummary } from '@/lib/pure-logic';
import type { AmbientSoundId } from '@/lib/types';

const SOUND_ICONS: Record<AmbientSoundId, React.ComponentType<{ className?: string }>> = {
  rain: CloudRain,
  forest: Trees,
  cafe: Coffee,
  'white-noise': Waves,
};

export function AmbientSoundWidget() {
  const {
    state,
    ambientPlaying,
    toggleAmbientPlay,
    toggleAmbientSound,
    setAmbientChannelVolume,
    setAmbientMasterVolume,
    setAmbientAutoPlayWithPomodoro,
  } = useWorkspace();

  const { ambientSettings } = state;
  const summary = getActiveAmbientSummary(ambientSettings, ambientPlaying);

  return (
    <section
      aria-label="Ambient Soundscapes"
      data-testid="ambient-sound-card"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Headphones
              className={`w-4 h-4 shrink-0 ${
                ambientPlaying
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-blue-600 dark:text-blue-400'
              }`}
            />
            <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
              Ambient Soundscapes
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
            {summary} · Master {ambientSettings.masterVolume}%
          </p>
        </div>

        <button
          type="button"
          onClick={toggleAmbientPlay}
          aria-label={ambientPlaying ? 'Pause ambient soundscapes' : 'Play ambient soundscapes'}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors ${
            ambientPlaying
              ? 'bg-emerald-600 hover:bg-emerald-700'
              : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {ambientPlaying ? (
            <>
              <Pause className="w-3.5 h-3.5" />
              Pause Sound
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              Play Sound
            </>
          )}
        </button>
      </div>

      {/* Master Volume */}
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 shrink-0">
          {ambientSettings.masterVolume === 0 || !ambientPlaying ? (
            <VolumeX className="w-4 h-4 text-slate-400" />
          ) : (
            <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          )}
          Master
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={ambientSettings.masterVolume}
          onChange={(e) => setAmbientMasterVolume(Number(e.target.value))}
          aria-label="Master ambient volume"
          className="flex-1 h-1.5 accent-blue-600 cursor-pointer"
        />
        <span className="w-10 text-right font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
          {ambientSettings.masterVolume}%
        </span>
      </div>

      {/* 4 Soundscape Channels (Mixable) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {AMBIENT_SOUNDS.map((preset) => {
          const Icon = SOUND_ICONS[preset.id];
          const ch = ambientSettings.channels[preset.id];
          const isActive = Boolean(ch?.enabled);
          const isAudible = isActive && ambientPlaying;

          return (
            <div
              key={preset.id}
              className={`rounded-lg p-3 space-y-2.5 transition-colors ${
                isAudible
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                  : isActive
                  ? 'bg-blue-50/70 dark:bg-blue-950/30'
                  : 'bg-slate-50 dark:bg-slate-800/60'
              }`}
            >
              <button
                type="button"
                onClick={() => toggleAmbientSound(preset.id)}
                aria-pressed={isActive}
                className="w-full flex items-center justify-between gap-2 text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isAudible
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : isActive
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {preset.label}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {preset.description}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    isAudible
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : isActive
                      ? 'text-blue-700 dark:text-blue-300'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {isActive ? 'On' : 'Off'}
                </span>
              </button>

              <div className="flex items-center gap-2.5">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={ch?.volume ?? 60}
                  onChange={(e) => setAmbientChannelVolume(preset.id, Number(e.target.value))}
                  aria-label={`${preset.label} volume`}
                  className="flex-1 h-1.5 accent-blue-600 cursor-pointer"
                />
                <span className="w-9 text-right font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {ch?.volume ?? 60}%
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pomodoro Sync Footer */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={ambientSettings.autoPlayWithPomodoro}
            onChange={(e) => setAmbientAutoPlayWithPomodoro(e.target.checked)}
            className="rounded border-slate-300 dark:border-slate-600 accent-blue-600"
          />
          Auto-play ambient audio during Pomodoro focus sessions
        </label>
      </div>
    </section>
  );
}
