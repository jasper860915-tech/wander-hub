import React, { useEffect, useRef, useState } from 'react';
import { THEMES } from '../lib/presets';
import type { ThemeId } from '../types';

interface ThemeSwitcherProps {
  theme: ThemeId;
  onChange: (theme: ThemeId) => void;
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({ theme, onChange }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const active = THEMES.find((t) => t.id === theme) || THEMES[0];

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/90 border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm transition whitespace-nowrap"
        title="切換背景主題"
      >
        <span>{active.icon}</span>
        <span className="hidden sm:inline">{active.label}</span>
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-white border border-slate-200 shadow-xl p-1.5 z-50">
          <div className="px-2.5 py-1 text-[11px] font-bold text-slate-400">背景主題切換</div>
          {THEMES.map((t) => {
            const isSelected = t.id === theme;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  onChange(t.id);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left text-xs transition ${
                  isSelected
                    ? 'bg-rose-50 text-rose-600 font-bold'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span>{t.icon}</span>
                  <span>{t.desc}</span>
                </span>
                {isSelected && <span className="text-rose-500">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
