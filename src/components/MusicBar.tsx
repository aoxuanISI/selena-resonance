import React, { useEffect, useRef, useState } from 'react';
import { Music, Pause, Play, Radio, Upload, X } from 'lucide-react';
import { audioEngine } from '../core/audioEngine';
import { SELENA_FORMS } from '../core/forms';
import { FormId } from '../core/types';

interface MusicBarProps {
  open: boolean;
  formId: FormId;
  onClose: () => void;
  onRhythmStateChange: (playing: boolean) => void;
  onMouseEnterInteractive?: () => void;
  onMouseLeaveInteractive?: () => void;
}

export const MusicBar: React.FC<MusicBarProps> = ({
  open,
  formId,
  onClose,
  onRhythmStateChange,
  onMouseEnterInteractive,
  onMouseLeaveInteractive,
}) => {
  const [trackName, setTrackName] = useState<string>('未加载本地曲目');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [bars, setBars] = useState<number[]>(new Array(14).fill(14));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      const playing = audioEngine.isMusicPlaying() || audioEngine.isDemoPlaying();
      setIsPlaying(playing);
      setIsDemo(audioEngine.isDemoPlaying());
      onRhythmStateChange(playing);
      if (playing) {
        const spec = audioEngine.getSpectrum();
        const next: number[] = [];
        for (let i = 0; i < 14; i++) {
          const val = spec.bins[i * 2] ?? 20;
          next.push(Math.max(12, Math.min(100, Math.round((val / 255) * 100))));
        }
        setBars(next);
      } else {
        setBars((prev) => prev.map((v) => Math.max(12, Math.round(v * 0.78))));
      }
    }, 90);
    return () => window.clearInterval(id);
  }, [onRhythmStateChange]);

  // If synth demo is running when user switches Selena's form, seamlessly switch melody to new form!
  useEffect(() => {
    if (audioEngine.isDemoPlaying()) {
      audioEngine.startSynthDemo(formId);
    }
  }, [formId]);

  if (!open) return null;

  const form = SELENA_FORMS[formId];

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    audioEngine.stopSynthDemo();
    const loaded = audioEngine.loadMusicFile(file);
    setTrackName(loaded.name);
    const ok = await audioEngine.playMusic();
    setIsPlaying(ok);
    setIsDemo(false);
    e.target.value = '';
  };

  const togglePlay = async () => {
    if (isDemo) {
      audioEngine.stopSynthDemo();
      setIsPlaying(false);
      setIsDemo(false);
      return;
    }
    if (audioEngine.isMusicPlaying()) {
      audioEngine.pauseMusic();
      setIsPlaying(false);
    } else {
      const ok = await audioEngine.playMusic();
      if (!ok) {
        // Start built-in chamber synth rhythm demo if no local file loaded yet
        audioEngine.startSynthDemo(formId);
        setTrackName(`${form.shortName} · 室内乐即兴律动`);
        setIsDemo(true);
        setIsPlaying(true);
      } else {
        setIsPlaying(true);
      }
    }
  };

  const toggleSynthDemo = () => {
    if (audioEngine.isDemoPlaying()) {
      audioEngine.stopSynthDemo();
      setIsDemo(false);
      setIsPlaying(false);
    } else {
      audioEngine.startSynthDemo(formId);
      setTrackName(`${form.shortName} · 室内乐即兴律动`);
      setIsDemo(true);
      setIsPlaying(true);
    }
  };

  return (
    <div
      className="opera-glass pointer-events-auto rounded-2xl p-3 w-[296px] text-xs"
      onMouseEnter={onMouseEnterInteractive}
      onMouseLeave={onMouseLeaveInteractive}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5 font-serif font-semibold opera-glow-text">
          <Music className="w-3.5 h-3.5" style={{ color: form.theme.primary }} />
          <span>音乐律动演奏</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-full hover:bg-white/10 text-white/60 hover:text-white transition"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Mini live spectrum visualizer */}
      <div className="h-9 rounded-xl bg-black/35 border border-white/10 px-2.5 flex items-end justify-between gap-1 pb-1.5 mb-2.5 overflow-hidden">
        {bars.map((h, i) => (
          <div
            key={i}
            className="flex-1 rounded-t-sm transition-all duration-100"
            style={{
              height: `${h}%`,
              background: `linear-gradient(to top, ${form.theme.glow}, ${form.theme.accent})`,
              opacity: isPlaying ? 0.92 : 0.3,
            }}
          />
        ))}
      </div>

      <div className="text-[11px] text-white/80 truncate mb-2.5 px-0.5" title={trackName}>
        {isPlaying ? '♪ 演奏中：' : '♫ '} {trackName}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={togglePlay}
          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-xl font-medium transition text-white"
          style={{
            background: `linear-gradient(135deg, ${form.theme.glow}, ${form.theme.primary})`,
          }}
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isPlaying ? '暂停' : '播放'}</span>
        </button>

        <button
          type="button"
          onClick={toggleSynthDemo}
          title="内置赛琳娜专属即兴旋律（无需音频即可体验 3D 律动）"
          className={`px-2.5 py-1.5 rounded-xl border text-[11px] flex items-center gap-1 transition ${
            isDemo
              ? 'border-white/50 bg-white/20 text-white'
              : 'border-white/15 bg-white/5 hover:bg-white/15 text-white/85'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          <span>即兴</span>
        </button>

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          title="选择本地 MP3 / WAV / FLAC 音乐"
          className="px-2.5 py-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 text-white/85 flex items-center gap-1 transition"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>选曲</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>
    </div>
  );
};
