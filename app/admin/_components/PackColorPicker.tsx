"use client";
// Lets an admin choose which foil colours the daily pack comes in. Several colours take turns, a day each.
import { useEffect, useState } from "react";
import { getFoilStyle, PACK_COLORS, PACK_FOILS, pickPackColor, type PackColor } from "@/app/lib/pack-colors";

const ENDPOINT = "/api/admin/pack-colors";
const SWATCH_BACKGROUND = "linear-gradient(110deg, var(--foil-deep), var(--foil-light) 35%, var(--foil-mid) 55%, var(--foil-shine) 75%, var(--foil-mid))";

async function readColors(res: Response): Promise<PackColor[]> {
  if (!res.ok) throw new Error(`Server returned ${res.status}`);
  return (await res.json()).colors;
}

export function PackColorPicker() {
  const [colors, setColors] = useState<PackColor[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetch(ENDPOINT).then(readColors).then(setColors).catch((e: Error) => setError(e.message));
  }, []);

  async function toggle(color: PackColor) {
    if (!colors) return;
    const next = PACK_COLORS.filter((c) => (c === color ? !colors.includes(c) : colors.includes(c)));
    setColors(next);
    setError(null);
    setIsSaving(true);
    try {
      await readColors(await fetch(ENDPOINT, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ colors: next }),
      }));
    } catch (e) {
      setColors(colors);
      setError(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setIsSaving(false);
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <fieldset className="space-y-3" disabled={!colors || isSaving}>
      <legend className="text-xs font-semibold text-gray-700 uppercase tracking-wider">Pack colour</legend>
      <p className="text-xs text-gray-500">Tick one to keep it, or several to change colour each day.</p>
      <div className="grid grid-cols-2 gap-1">
        {PACK_COLORS.map((color) => {
          const isOn = colors?.includes(color) ?? false;
          return (
            <label key={color} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-gray-900">
              <input
                type="checkbox"
                checked={isOn}
                disabled={isOn && colors?.length === 1}
                onChange={() => toggle(color)}
                className="h-4 w-4"
              />
              <span
                aria-hidden="true"
                className="h-7 w-5 rounded-sm border border-black/20"
                style={{ ...getFoilStyle(color), background: SWATCH_BACKGROUND }}
              />
              {PACK_FOILS[color].label}
            </label>
          );
        })}
      </div>
      <p role="status" className="text-xs text-gray-500">
        {colors && !error && `Today's pack is ${PACK_FOILS[pickPackColor(colors, today)].label.toLowerCase()}.`}
      </p>
      {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
    </fieldset>
  );
}
