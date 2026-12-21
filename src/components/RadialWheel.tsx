import React from 'react';
import { Sparkles, X, Layers } from 'lucide-react';
import { PRIMARY_FORM_ORDER, SELENA_FORMS } from '../core/forms';
import { FormId } from '../core/types';

interface RadialWheelProps {
  open: boolean;
  activeFormId: FormId;
  visibleForms?: FormId[];
  onSelectForm: (formId: FormId) => void;
  onClose: () => void;
  onOpenWardrobe: () => void;
  onMouseEnterInteractive?: () => void;
  onMouseLeaveInteractive?: () => void;
}

export const RadialWheel: React.FC<RadialWheelProps> = ({
  open,
  activeFormId,
  visibleForms = PRIMARY_FORM_ORDER,
  onSelectForm,
  onClose,
  onOpenWardrobe,
  onMouseEnterInteractive,
  onMouseLeaveInteractive,
}) => {
  if (!open) return null;

  const activeForm = SELENA_FORMS[activeFormId];
  const radius = 122;

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto"
      onClick={onClose}
      onMouseEnter={onMouseEnterInteractive}
      onMouseLeave={onMouseLeaveInteractive}
    >
      <div
        className="animate-wheel-bloom fixed left-1/2 top-1/2 w-[332px] h-[332px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Decorative Opera Concentric Musical Staff Rings */}
        <svg
          viewBox="0 0 332 332"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="wheelAura" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={activeForm.theme.glow} stopOpacity="0.22" />
              <stop offset="68%" stopColor={activeForm.theme.primary} stopOpacity="0.08" />
              <stop offset="100%" stopColor={activeForm.theme.primary} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="166" cy="166" r="158" fill="url(#wheelAura)" />
          <circle
            cx="166"
            cy="166"
            r="122"
            fill="none"
            stroke={activeForm.theme.primary}
            strokeOpacity="0.42"
            strokeWidth="1.2"
            strokeDasharray="4 6"
          />
          <circle
            cx="166"
            cy="166"
            r="114"
            fill="none"
            stroke={activeForm.theme.accent}
            strokeOpacity="0.22"
            strokeWidth="0.9"
          />
          <circle
            cx="166"
            cy="166"
            r="68"
            fill="none"
            stroke={activeForm.theme.primary}
            strokeOpacity="0.32"
            strokeWidth="1"
          />
        </svg>

        {/* Center Crest */}
        <div className="opera-glass absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[112px] h-[112px] rounded-full flex flex-col items-center justify-center text-center p-2">
          <Sparkles className="w-3.5 h-3.5 mb-0.5" style={{ color: activeForm.theme.accent }} />
          <div className="text-[11px] tracking-[0.18em] uppercase opacity-75">SELENA</div>
          <div className="font-serif text-sm font-semibold opera-glow-text leading-tight">
            {activeForm.shortName}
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

        {/* Orbiting Visible Selena Form Nodes */}
        {visibleForms.map((formId, idx) => {
          const form = SELENA_FORMS[formId];
          const angle = -Math.PI / 2 + (idx / visibleForms.length) * Math.PI * 2;
          const x = 166 + Math.cos(angle) * radius;
          const y = 166 + Math.sin(angle) * radius;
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
              className="group absolute -translate-x-1/2 -translate-y-1/2 w-[94px] h-[94px] rounded-full border backdrop-blur-md flex flex-col items-center justify-center px-1.5 text-center transition-all duration-200 hover:scale-110"
            >
              <div
                className="w-10 h-10 rounded-full overflow-hidden border mb-0.5 shrink-0 bg-black/40"
                style={{ borderColor: `${form.theme.primary}aa` }}
              >
                <img
                  src={`./sprites/thumb_${formId}.png`}
                  alt={form.fullName}
                  className="w-full h-full object-cover object-top scale-110"
                  draggable={false}
                />
              </div>
              <span className="font-serif text-[12px] font-semibold text-white leading-tight">
                {form.shortName}
              </span>
              <span className="text-[9px] font-mono text-white/55 leading-none mt-0.5">
                {form.shortcutHint}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
