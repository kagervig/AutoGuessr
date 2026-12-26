"use client";
// Sliders and choices for one reveal's settings.
import type { RevealType, Settings } from "@/app/lib/reveal-types";

interface Props {
  type: RevealType;
  settings: Settings;
  onChange: (key: string, value: number | string) => void;
}

export function RevealControls({ type, settings, onChange }: Props) {
  return (
    <div className="space-y-4">
      {type.controls.map((control) => (
        <label key={control.key} className="block text-sm text-gray-600">
          <span className="flex justify-between gap-2">
            {control.label}
            {"min" in control && <span className="font-mono text-gray-900">{settings[control.key]}</span>}
          </span>
          {"options" in control ? (
            <select
              value={settings[control.key]}
              onChange={(e) => onChange(control.key, e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900"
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
              className="mt-1 w-full accent-gray-900"
            />
          )}
        </label>
      ))}
    </div>
  );
}
