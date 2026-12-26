"use client";
// Sliders and choices for one effect's settings.
import type { Settings } from "@/app/lib/reveal-effects";
import type { Effect } from "../_lib/effects";

interface Props {
  effect: Effect;
  settings: Settings;
  onChange: (key: string, value: number | string) => void;
}

export function EffectControls({ effect, settings, onChange }: Props) {
  return (
    <div className="space-y-4">
      {effect.controls.map((control) => (
        <label key={control.key} className="block text-sm">
          <span className="flex justify-between gap-2">
            {control.label}
            {"min" in control && <span className="font-mono text-white">{settings[control.key]}</span>}
          </span>
          {"options" in control ? (
            <select
              value={settings[control.key]}
              onChange={(e) => onChange(control.key, e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-card px-3 py-2 text-white"
            >
              {Object.entries(control.options).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          ) : (
            <input
              type="range"
              min={control.min}
              max={control.max}
              step={control.step ?? 1}
              value={settings[control.key]}
              onChange={(e) => onChange(control.key, Number(e.target.value))}
              className="mt-1 w-full accent-primary"
            />
          )}
        </label>
      ))}
    </div>
  );
}
