"use client";
// Plays every way of hiding a photo, with settings to tune and a side-by-side view.
import { useEffect, useState } from "react";
import { drawCover } from "@/app/lib/hardcore-reveal";
import { EFFECTS, type Settings } from "../_lib/effects";
import { EffectCanvas } from "./EffectCanvas";
import { EffectControls } from "./EffectControls";

const LARGE_WIDTH = 960;
const SMALL_WIDTH = 400;
const TICK_SECONDS = 0.1;
const TIMELINE_SECONDS = 60;
const BUTTON_CLASS =
  "rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white hover:bg-white/10 disabled:opacity-40";

interface Photo {
  url: string;
  name: string;
}

interface LoadedPhoto {
  url: string;
  large: HTMLCanvasElement;
  small: HTMLCanvasElement;
}

function toCanvas(image: HTMLImageElement, width: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((width * 9) / 16);
  const context = canvas.getContext("2d");
  if (context) {
    context.imageSmoothingQuality = "high";
    drawCover(context, image);
  }
  return canvas;
}

export function RevealLab({ photos }: { photos: Photo[] }) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const [loaded, setLoaded] = useState<LoadedPhoto | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [effectId, setEffectId] = useState(EFFECTS[0].id);
  const [allSettings, setAllSettings] = useState<Record<string, Settings>>(() =>
    Object.fromEntries(EFFECTS.map((e) => [e.id, e.defaults])),
  );
  const [seconds, setSeconds] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isComparing, setIsComparing] = useState(false);
  const [isAnswerShown, setIsAnswerShown] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");

  const photo = photos.at(photoIndex);
  const url = photo?.url;
  const effect = EFFECTS.find((e) => e.id === effectId) ?? EFFECTS[0];
  const settings = allSettings[effect.id];
  const current = loaded && loaded.url === url ? loaded : null;
  const isRunning = isPlaying && current !== null;

  useEffect(() => {
    if (!url) return;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => setLoaded({ url, large: toCanvas(image, LARGE_WIDTH), small: toCanvas(image, SMALL_WIDTH) });
    image.onerror = () => setFailedUrl(url);
    image.src = url;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [url]);

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(
      () => setSeconds((s) => Math.min(s + TICK_SECONDS, TIMELINE_SECONDS)),
      TICK_SECONDS * 1000,
    );
    return () => clearInterval(timer);
  }, [isRunning]);

  function handleRestart() {
    setSeconds(0);
    setIsPlaying(true);
    setIsAnswerShown(false);
  }

  function handlePhotoChange(change: number) {
    setPhotoIndex((photoIndex + change + photos.length) % photos.length);
    handleRestart();
  }

  function handleAnswer() {
    setIsPlaying(false);
    setIsAnswerShown(true);
  }

  function handleSettingsChange(changed: Settings) {
    setAllSettings({ ...allSettings, [effect.id]: changed });
    setCopyMessage("");
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(JSON.stringify({ effect: effect.id, ...settings }));
      setCopyMessage("Copied");
    } catch {
      setCopyMessage("Couldn't copy");
    }
  }

  if (!photo) return <p className="p-8">No active photos in this database.</p>;

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-6 text-muted-foreground">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black text-white">Reveal lab</h1>
        <button onClick={() => setIsComparing(!isComparing)} aria-pressed={isComparing} className={BUTTON_CLASS}>
          {isComparing ? "Back to one effect" : "Compare all side by side"}
        </button>
      </div>

      <div className="space-y-3 rounded-xl border border-white/10 bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setIsPlaying(!isPlaying)} className={BUTTON_CLASS}>{isPlaying ? "Pause" : "Play"}</button>
          <button onClick={handleRestart} className={BUTTON_CLASS}>Restart</button>
          <button onClick={() => handlePhotoChange(-1)} className={BUTTON_CLASS}>Previous photo</button>
          <button onClick={() => handlePhotoChange(1)} className={BUTTON_CLASS}>Next photo</button>
          <button onClick={handleAnswer} className={BUTTON_CLASS}>I know it</button>
          <p role="status" className="text-sm font-bold text-white">
            {isAnswerShown && `${photo.name} at ${seconds.toFixed(1)}s`}
          </p>
        </div>
        <label className="flex items-center gap-3 text-sm">
          <span className="w-12 font-mono text-white">{seconds.toFixed(1)}s</span>
          <input
            type="range"
            aria-label="Time"
            min={0}
            max={TIMELINE_SECONDS}
            step={TICK_SECONDS}
            value={seconds}
            onChange={(e) => {
              setSeconds(Number(e.target.value));
              setIsPlaying(false);
            }}
            className="flex-1 accent-primary"
          />
        </label>
      </div>

      {!current && <p>{failedUrl === url ? "This photo couldn't be loaded. Try the next one." : "Loading photo…"}</p>}

      {current && isComparing && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {EFFECTS.map((e) => (
            <button
              key={e.id}
              onClick={() => {
                setEffectId(e.id);
                setIsComparing(false);
              }}
              className="space-y-2 text-left text-sm font-bold text-white"
            >
              <EffectCanvas effect={e} settings={allSettings[e.id]} photo={current.small} seconds={seconds} seed={photoIndex} />
              <span className="block">{e.label}</span>
            </button>
          ))}
        </div>
      )}

      {!isComparing && (
        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {EFFECTS.map((e) => (
                <button
                  key={e.id}
                  onClick={() => {
                    setEffectId(e.id);
                    setCopyMessage("");
                  }}
                  aria-pressed={e.id === effect.id}
                  className={`rounded-full border px-4 py-1.5 text-sm font-bold ${
                    e.id === effect.id ? "border-primary bg-primary-strong text-white" : "border-white/10 bg-white/5 hover:text-white"
                  }`}
                >
                  {e.label}
                </button>
              ))}
            </div>
            {current && (
              <EffectCanvas effect={effect} settings={settings} photo={current.large} seconds={seconds} seed={photoIndex} />
            )}
          </div>
          <div className="space-y-4 rounded-xl border border-white/10 bg-card p-4">
            <h2 className="font-bold text-white">{effect.label}</h2>
            <p className="text-sm">{effect.description}</p>
            <EffectControls
              effect={effect}
              settings={settings}
              onChange={(key, value) => handleSettingsChange({ ...settings, [key]: value })}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => handleSettingsChange(effect.defaults)} className={BUTTON_CLASS}>Reset</button>
              <button onClick={handleCopy} className={BUTTON_CLASS}>Copy settings</button>
              <span role="status" className="text-sm">{copyMessage}</span>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
