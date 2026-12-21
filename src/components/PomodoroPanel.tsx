import React, { useEffect, useState } from 'react';
import { Bell, Coffee, Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import { SELENA_FORMS } from '../core/forms';
import { FormId } from '../core/types';

interface PomodoroPanelProps {
  open: boolean;
  formId: FormId;
  focusMinutes: number;
  breakMinutes: number;
  waterReminderMin: number;
  onUpdateConfig: (patch: { pomodoroFocusMin?: number; pomodoroBreakMin?: number; waterReminderMin?: number }) => void;
  onPomodoroComplete: (phase: 'focus' | 'break') => void;
  onWaterReminder: () => void;
  onClose: () => void;
  onMouseEnterInteractive?: () => void;
  onMouseLeaveInteractive?: () => void;
}

export const PomodoroPanel: React.FC<PomodoroPanelProps> = ({
  open,
  formId,
  focusMinutes,
  breakMinutes,
  waterReminderMin,
  onUpdateConfig,
  onPomodoroComplete,
  onWaterReminder,
  onClose,
  onMouseEnterInteractive,
  onMouseLeaveInteractive,
}) => {
  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(focusMinutes * 60);
  const [waterEnabled, setWaterEnabled] = useState(waterReminderMin > 0);

  // Sync duration when idle
  useEffect(() => {
    if (!running) {
      setSecondsLeft((phase === 'focus' ? focusMinutes : breakMinutes) * 60);
    }
  }, [focusMinutes, breakMinutes, phase, running]);

  // Main Pomodoro countdown (continues even while popover is closed!)
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          onPomodoroComplete(phase);
          const nextPhase = phase === 'focus' ? 'break' : 'focus';
          setPhase(nextPhase);
          return (nextPhase === 'focus' ? focusMinutes : breakMinutes) * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, phase, focusMinutes, breakMinutes, onPomodoroComplete]);

  // Water / Posture Reminder interval
  useEffect(() => {
    if (!waterEnabled || waterReminderMin <= 0) return;
    const id = window.setInterval(() => {
      onWaterReminder();
    }, waterReminderMin * 60 * 1000);
    return () => window.clearInterval(id);
  }, [waterEnabled, waterReminderMin, onWaterReminder]);

  if (!open) return null;

  const form = SELENA_FORMS[formId];
  const totalSec = (phase === 'focus' ? focusMinutes : breakMinutes) * 60;
  const progress = totalSec > 0 ? 1 - secondsLeft / totalSec : 0;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div
      className="opera-glass pointer-events-auto rounded-2xl p-3.5 w-[288px] text-xs"
      onMouseEnter={onMouseEnterInteractive}
      onMouseLeave={onMouseLeaveInteractive}
    >
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5 font-serif font-semibold opera-glow-text">
          <Timer className="w-3.5 h-3.5" style={{ color: form.theme.primary }} />
          <span>乐章番茄钟与轻提醒</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-full hover:bg-white/10 text-white/60 hover:text-white transition"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Phase Toggle */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/35 mb-3">
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setPhase('focus');
          }}
          className={`py-1 rounded-lg text-[11px] font-medium transition ${
            phase === 'focus' ? 'bg-white/15 text-white' : 'text-white/55 hover:text-white/80'
          }`}
        >
          第一乐章 · 专注
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setPhase('break');
          }}
          className={`py-1 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1 transition ${
            phase === 'break' ? 'bg-white/15 text-white' : 'text-white/55 hover:text-white/80'
          }`}
        >
          <Coffee className="w-3 h-3" />
          <span>幕间休息</span>
        </button>
      </div>

      {/* Countdown Ring */}
      <div className="flex items-center gap-3.5 mb-3">
        <div className="relative w-16 h-16 shrink-0">
          <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
            <circle cx="32" cy="32" r="27" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="4" />
            <circle
              cx="32"
              cy="32"
              r="27"
              fill="none"
              stroke={form.theme.primary}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 27}
              strokeDashoffset={2 * Math.PI * 27 * (1 - progress)}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center font-mono text-sm font-semibold text-white">
            {mm}:{ss}
          </div>
        </div>

        <div className="flex-1 space-y-1.5">
          <div className="text-[11px] text-white/70">
            {running ? `${form.shortName} 正陪你静心推进此乐章…` : '选择专注时长，开启专属陪伴'}
          </div>
          <div className="flex items-center gap-1">
            {[15, 25, 45].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setRunning(false);
                  onUpdateConfig({ pomodoroFocusMin: m });
                }}
                className={`px-2 py-0.5 rounded-md border text-[10px] font-mono transition ${
                  focusMinutes === m
                    ? 'border-white/50 bg-white/15 text-white'
                    : 'border-white/10 text-white/60 hover:text-white'
                }`}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-1.5 mb-3">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-xl font-medium text-white transition"
          style={{
            background: `linear-gradient(135deg, ${form.theme.glow}, ${form.theme.primary})`,
          }}
        >
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{running ? '暂停计时' : '开始乐章'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setSecondsLeft((phase === 'focus' ? focusMinutes : breakMinutes) * 60);
          }}
          title="重置计时"
          className="p-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 text-white/80 transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Water / Posture Reminder */}
      <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-[11px] text-white/80 cursor-pointer">
          <input
            type="checkbox"
            checked={waterEnabled}
            onChange={(e) => {
              setWaterEnabled(e.target.checked);
              onUpdateConfig({ waterReminderMin: e.target.checked ? Math.max(15, waterReminderMin || 45) : 0 });
            }}
            className="accent-sky-400"
          />
          <Bell className="w-3 h-3 opacity-75" />
          <span>每 {waterReminderMin || 45} 分钟喝水提醒</span>
        </label>
        <button
          type="button"
          onClick={onWaterReminder}
          className="text-[10px] px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-white/85 transition"
        >
          试听提醒
        </button>
      </div>
    </div>
  );
};
