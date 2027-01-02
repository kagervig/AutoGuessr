"use client";
// Admin panel for choosing how Hardcore hides photos, and tuning each way with a live preview.
import { useEffect, useState } from "react";
import { getRevealFlagKey } from "@/app/lib/feature-flags";
import { getRevealTiming } from "@/app/lib/hardcore-reveal";
import { MODE_CONFIG } from "@/app/lib/mode-config";
import { REVEAL_TYPES, getRevealType, getSettingsError, type Reveal, type RevealTypeId, type Settings } from "@/app/lib/reveal-types";
import { RevealControls } from "./RevealControls";
import { RevealPreview } from "./RevealPreview";
import { ToggleSwitch } from "./ToggleSwitch";
import { UnsavedChangesDialog } from "./UnsavedChangesDialog";
import { useRevealPhotos } from "./useRevealPhotos";
import { useUnsavedGuard } from "./useUnsavedGuard";

const TICK_SECONDS = 0.1;
const ROUND_SECONDS = MODE_CONFIG.hardcore.timeLimitMs / 1000;
const BUTTON_CLASS = "rounded border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-40";

type SavedReveal = Reveal & { isEnabled: boolean };

async function patch(url: string, body: object) {
  const res = await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.ok) return;
  const { error } = await res.json().catch(() => ({ error: null }));
  throw new Error(error ?? `Server returned ${res.status}`);
}

function isSame(type: RevealTypeId, a: Settings, b: Settings): boolean {
  return getRevealType(type).controls.every(({ key }) => a[key] === b[key]);
}

export default function HardcoreRevealsPanel() {
  const { setIsDirty, isAsking, proceed, cancel } = useUnsavedGuard();
  const [reveals, setReveals] = useState<SavedReveal[]>([]);
  const [drafts, setDrafts] = useState<Partial<Record<RevealTypeId, Settings>>>({});
  const [selectedId, setSelectedId] = useState<RevealTypeId>(REVEAL_TYPES[0].id);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isComparing, setIsComparing] = useState(false);
  const { name, photoIndex, current, error: photoError, showNextPhoto } = useRevealPhotos();

  const isRunning = isPlaying && current !== null;

  useEffect(() => {
    fetch("/api/admin/reveals")
      .then((r) => {
        if (!r.ok) throw new Error(`Server returned ${r.status}`);
        return r.json();
      })
      .then((d) => setReveals(d.reveals))
      .catch((e) => setError(e instanceof Error ? e.message : "Unknown error"))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(
      () => setSeconds((s) => Math.min(s + TICK_SECONDS, ROUND_SECONDS)),
      TICK_SECONDS * 1000,
    );
    return () => clearInterval(timer);
  }, [isRunning]);

  const saved = reveals.find((reveal) => reveal.type === selectedId);
  if (isLoading) return <p className="p-6 text-sm text-gray-400">Loading…</p>;
  if (!saved) return <p className="p-6 text-sm text-red-500">{error}</p>;

  const type = getRevealType(selectedId);
  const settings = drafts[selectedId] ?? saved.settings;
  const settingsError = getSettingsError(selectedId, settings);
  const isChanged = !isSame(selectedId, settings, saved.settings);
  const { stepSeconds, stepCount } = getRevealTiming({ type: selectedId, settings });
  const clearSeconds = stepSeconds * (stepCount - 1);

  function handleRestart() {
    setSeconds(0);
    setIsPlaying(true);
  }

  function handleSelect(id: RevealTypeId) {
    setSelectedId(id);
    setIsComparing(false);
    setError(null);
    handleRestart();
  }

  function getUnsaved(currentDrafts: typeof drafts): Reveal[] {
    return reveals.flatMap(({ type, settings }) => {
      const draft = currentDrafts[type];
      return draft && !isSame(type, draft, settings) ? [{ type, settings: draft }] : [];
    });
  }

  function handleDraft(draft: Settings | undefined) {
    const changed = { ...drafts, [selectedId]: draft };
    setDrafts(changed);
    setIsDirty(getUnsaved(changed).length > 0);
  }

  async function handleToggle(id: RevealTypeId, isEnabled: boolean) {
    setIsSaving(true);
    setError(null);
    try {
      await patch("/api/admin/feature-flags", { key: getRevealFlagKey(id), enabled: isEnabled });
      setReveals((prev) => prev.map((reveal) => (reveal.type === id ? { ...reveal, isEnabled } : reveal)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setIsSaving(false);
    }
  }

  async function save(changed: Reveal[]): Promise<boolean> {
    setIsSaving(true);
    setError(null);
    try {
      for (const { type, settings } of changed) {
        await patch("/api/admin/reveals", { type, settings });
        setReveals((prev) => prev.map((reveal) => (reveal.type === type ? { ...reveal, settings } : reveal)));
      }
      setIsDirty(getUnsaved(drafts).length > changed.length);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveAndProceed() {
    if (await save(getUnsaved(drafts))) proceed();
    else cancel();
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-sm text-gray-500">
          Each Hardcore game mixes the types that are on. Changes apply to games started after you save.
        </p>
        <button onClick={() => setIsComparing(!isComparing)} aria-pressed={isComparing} className={BUTTON_CLASS}>
          {isComparing ? "Back to one type" : "Compare all"}
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {!reveals.some((reveal) => reveal.isEnabled) && (
        <p className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Every type is off, so Hardcore uses tiles, pixelation and scrambled.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
        <button onClick={() => setIsPlaying(!isPlaying)} className={BUTTON_CLASS}>{isPlaying ? "Pause" : "Play"}</button>
        <button onClick={handleRestart} className={BUTTON_CLASS}>Restart</button>
        <button
          onClick={() => {
            showNextPhoto();
            handleRestart();
          }}
          className={BUTTON_CLASS}
        >
          Next photo
        </button>
        <span className="w-12 text-right font-mono">{seconds.toFixed(1)}s</span>
        <input
          type="range"
          aria-label="Time"
          min={0}
          max={ROUND_SECONDS}
          step={TICK_SECONDS}
          value={seconds}
          onChange={(e) => {
            setSeconds(Number(e.target.value));
            setIsPlaying(false);
          }}
          className="min-w-40 flex-1 accent-gray-900"
        />
        <span>{name}</span>
      </div>
      {!current && <p className="text-sm text-gray-500">{photoError ?? "Loading photo…"}</p>}

      {isComparing && current && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reveals.map((reveal) => (
            <button key={reveal.type} onClick={() => handleSelect(reveal.type)} className="space-y-1 text-left text-sm font-medium text-gray-800">
              <RevealPreview
                type={reveal.type}
                settings={drafts[reveal.type] ?? reveal.settings}
                photo={current.small}
                seconds={seconds}
                seed={photoIndex}
              />
              <span className="block">{getRevealType(reveal.type).label}</span>
            </button>
          ))}
        </div>
      )}

      {!isComparing && (
        <div className="grid items-start gap-6 xl:grid-cols-[220px_1fr_280px]">
          <ul className="divide-y divide-gray-100 overflow-hidden rounded-lg border border-gray-200 bg-white">
            {reveals.map((reveal) => {
              const { label } = getRevealType(reveal.type);
              return (
                <li key={reveal.type} className={`flex items-center gap-2 pr-3 ${reveal.type === selectedId ? "bg-gray-100" : ""}`}>
                  <button
                    onClick={() => handleSelect(reveal.type)}
                    aria-current={reveal.type === selectedId}
                    className="flex-1 px-3 py-2.5 text-left text-sm font-medium text-gray-800"
                  >
                    {label}
                  </button>
                  <ToggleSwitch
                    label={`Use ${label} in Hardcore`}
                    isOn={reveal.isEnabled}
                    isDisabled={isSaving}
                    onChange={(isEnabled) => handleToggle(reveal.type, isEnabled)}
                  />
                </li>
              );
            })}
          </ul>

          <div className="space-y-2">
            {current && (
              <RevealPreview type={selectedId} settings={settings} photo={current.large} seconds={seconds} seed={photoIndex} />
            )}
            <p className="text-sm text-gray-600">
              First change at {stepSeconds}s, fully clear at {clearSeconds}s. The round ends at {ROUND_SECONDS}s.
            </p>
            {clearSeconds > ROUND_SECONDS && (
              <p className="text-sm text-amber-700">The round ends before the photo is fully clear.</p>
            )}
          </div>

          <div className="space-y-4 rounded-lg border border-gray-200 bg-white p-4">
            <div>
              <h2 className="font-semibold text-gray-900">{type.label}</h2>
              <p className="text-sm text-gray-500">{type.description}</p>
            </div>
            <RevealControls
              type={type}
              settings={settings}
              onChange={(key, value) => handleDraft({ ...settings, [key]: value })}
            />
            {settingsError && <p className="text-sm text-red-600">{settingsError}</p>}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => save([{ type: selectedId, settings }])}
                disabled={!isChanged || isSaving || settingsError !== null}
                className="rounded bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700 disabled:opacity-40"
              >
                {isChanged ? "Save" : "Saved"}
              </button>
              <button onClick={() => handleDraft(undefined)} disabled={!isChanged || isSaving} className={BUTTON_CLASS}>Undo</button>
              <button onClick={() => handleDraft(type.defaults)} disabled={isSaving || isSame(selectedId, settings, type.defaults)} className={BUTTON_CLASS}>
                Use defaults
              </button>
            </div>
          </div>
        </div>
      )}

      {isAsking && (
        <UnsavedChangesDialog
          isSaving={isSaving}
          onSave={handleSaveAndProceed}
          onDiscard={() => proceed()}
          onCancel={cancel}
        />
      )}
    </div>
  );
}
