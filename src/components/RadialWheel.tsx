import React, { useEffect, useState } from 'react';
import { Sparkles, X, Layers } from 'lucide-react';
import { ALL_FORMS, CHARACTERS, CHARACTER_ORDER } from '../core/forms';
import { CharacterId, ClassSeriesId, FormId } from '../core/types';

interface RadialWheelProps {
  open: boolean;
  activeFormId: FormId;
  showHiddenForms?: boolean;
  onSelectForm: (formId: FormId) => void;
  onClose: () => void;
  onOpenWardrobe: () => void;
  onMouseEnterInteractive?: () => void;
  onMouseLeaveInteractive?: () => void;
}

export const RadialWheel: React.FC<RadialWheelProps> = ({
  open,
  activeFormId,
  showHiddenForms = false,
  onSelectForm,
  onClose,
  onOpenWardrobe,
  onMouseEnterInteractive,
  onMouseLeaveInteractive,
}) => {
  const activeForm = ALL_FORMS[activeFormId] ?? ALL_FORMS.pianissimo;
  const [browseCharId, setBrowseCharId] = useState<CharacterId>(activeForm.characterId);
  const [browseClassId, setBrowseClassId] = useState<ClassSeriesId>(activeForm.classId);

  // Re-sync browsed character/class to the active form each time the wheel opens
  useEffect(() => {
    if (open) {
      const cur = ALL_FORMS[activeFormId] ?? ALL_FORMS.pianissimo;
      setBrowseCharId(cur.characterId);
      setBrowseClassId(cur.classId);
    }
  }, [open, activeFormId]);

  if (!open) return null;

  const browseChar = CHARACTERS[browseCharId];
  const browseClass = browseChar.classes.find((c) => c.id === browseClassId) ?? browseChar.classes[0];
  const ringForms: FormId[] = [...browseClass.formIds];
  if (
    showHiddenForms &&
    browseChar.hiddenFormIds.length > 0 &&
    browseClass.id === browseChar.classes[0].id
  ) {
    ringForms.push(...browseChar.hiddenFormIds);
  }

  const themeForm = ALL_FORMS[ringForms[0] ?? browseChar.defaultFormId] ?? activeForm;
  const ringSize = 314;
  const center = ringSize / 2;
  const radius = 112;

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto flex flex-col items-center justify-center gap-2 px-2"
      onClick={onClose}
      onMouseEnter={onMouseEnterInteractive}
      onMouseLeave={onMouseLeaveInteractive}
    >
      {/* Tier 1: Character Switcher Pills */}
      <div
        className="opera-glass rounded-full p-1 flex items-center gap-1 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {CHARACTER_ORDER.map((cId) => {
          const cDef = CHARACTERS[cId];
          const selected = cId === browseCharId;
          const isCurrentActiveChar = cId === activeForm.characterId;
          return (
            <button
              key={cId}
              type="button"
              onClick={() => {
                setBrowseCharId(cId);
                setBrowseClassId(cDef.classes[0].id);
              }}
              style={
                selected
                  ? {
                      borderColor: cDef.accentColor,
                      background: `linear-gradient(135deg, ${cDef.glowColor}66, rgba(14,16,30,0.92))`,
                      color: '#fff',
                    }
                  : undefined
              }
              className={`px-2.5 py-1 rounded-full border text-[11px] flex items-center gap-1.5 transition ${
                selected
                  ? 'font-semibold shadow-sm'
                  : 'border-white/10 text-white/70 hover:text-white hover:bg-white/10'
              }`}
            >
              <img
                src={`./sprites/thumb_${cDef.defaultFormId}.webp`}
                alt={cDef.shortName}
                className="w-4 h-4 rounded-full object-cover object-top border border-white/25"
                draggable={false}
              />
              <span>{cId === 'melusine' ? '妖兰' : cDef.shortName}</span>
              {isCurrentActiveChar && (
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: cDef.accentColor }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tier 2: Class Switcher Pills (for multi-class characters like Mélusine / Draco) */}
      {browseChar.classes.length > 1 && (
        <div
          className="opera-glass rounded-full p-0.5 flex items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          {browseChar.classes.map((cls) => {
            const active = cls.id === browseClass.id;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => setBrowseClassId(cls.id)}
                style={
                  active
                    ? {
                        background: `${browseChar.glowColor}55`,
                        borderColor: browseChar.accentColor,
                        color: '#fff',
                      }
                    : undefined
                }
                className={`px-3 py-0.5 rounded-full border text-[10px] font-medium transition ${
                  active
                    ? 'shadow-sm'
                    : 'border-transparent text-white/65 hover:text-white hover:bg-white/5'
                }`}
              >
                {cls.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Tier 3: Orbiting Form / Ascension Radial Wheel */}
      <div
        className="animate-wheel-bloom relative shrink-0"
        style={{ width: `${ringSize}px`, height: `${ringSize}px` }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Decorative Concentric Stage Rings */}
        <svg
          viewBox={`0 0 ${ringSize} ${ringSize}`}
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="wheelAura" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={themeForm.theme.glow} stopOpacity="0.24" />
              <stop offset="68%" stopColor={themeForm.theme.primary} stopOpacity="0.08" />
              <stop offset="100%" stopColor={themeForm.theme.primary} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx={center} cy={center} r={center - 8} fill="url(#wheelAura)" />
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={themeForm.theme.primary}
            strokeOpacity="0.44"
            strokeWidth="1.2"
            strokeDasharray="4 6"
          />
          <circle
            cx={center}
            cy={center}
            r={radius - 8}
            fill="none"
            stroke={themeForm.theme.accent}
            strokeOpacity="0.22"
            strokeWidth="0.9"
          />
          <circle
            cx={center}
            cy={center}
            r={62}
            fill="none"
            stroke={themeForm.theme.primary}
            strokeOpacity="0.34"
            strokeWidth="1"
          />
        </svg>

        {/* Center Crest */}
        <div className="opera-glass absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[108px] h-[108px] rounded-full flex flex-col items-center justify-center text-center p-2">
          <Sparkles className="w-3.5 h-3.5 mb-0.5" style={{ color: themeForm.theme.accent }} />
          <div className="text-[10px] tracking-[0.16em] uppercase opacity-75">
            {browseChar.englishName}
          </div>
          <div className="font-serif text-[13px] font-semibold opera-glow-text leading-tight mt-0.5">
            {browseCharId === activeForm.characterId ? activeForm.shortName : browseClass.label}
          </div>
          <div className="mt-1.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWardrobe();
              }}
              title="打开形态涂装馆"
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition text-white/90"
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="关闭轮盘 (Esc)"
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition text-white/80"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Orbiting Form / Ascension Nodes */}
        {ringForms.map((formId, idx) => {
          const form = ALL_FORMS[formId];
          const angle = -Math.PI / 2 + (idx / Math.max(1, ringForms.length)) * Math.PI * 2;
          const x = center + Math.cos(angle) * radius;
          const y = center + Math.sin(angle) * radius;
          const isActive = formId === activeFormId;

          return (
            <button
              key={formId}
              type="button"
              onClick={() => {
                onSelectForm(formId);
                onClose();
              }}
              style={{
                left: `${x}px`,
                top: `${y}px`,
                borderColor: isActive ? form.theme.primary : `${form.theme.primary}77`,
                background: isActive
                  ? `linear-gradient(135deg, ${form.theme.glow}77, rgba(12,14,26,0.92))`
                  : 'rgba(10, 12, 24, 0.90)',
                boxShadow: isActive
                  ? `0 0 26px ${form.theme.glow}99, inset 0 0 12px ${form.theme.primary}55`
                  : '0 8px 20px rgba(0,0,0,0.48)',
              }}
              className="group absolute -translate-x-1/2 -translate-y-1/2 w-[90px] h-[90px] rounded-full border backdrop-blur-md flex flex-col items-center justify-center px-1.5 text-center transition-all duration-200 hover:scale-110"
            >
              <div
                className="w-9 h-9 rounded-full overflow-hidden border mb-0.5 shrink-0 bg-black/40"
                style={{ borderColor: `${form.theme.primary}aa` }}
              >
                <img
                  src={`./sprites/thumb_${formId}.webp`}
                  alt={form.fullName}
                  className="w-full h-full object-cover object-top scale-110"
                  draggable={false}
                />
              </div>
              <span className="font-serif text-[11px] font-semibold text-white leading-tight truncate max-w-[78px]">
                {form.shortName}
              </span>
              <span className="text-[9px] font-mono text-white/55 leading-none mt-0.5">
                {form.hidden ? '隐藏' : `Alt+${idx + 1}`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
