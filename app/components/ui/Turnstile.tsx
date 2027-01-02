"use client";
// Cloudflare Turnstile widget, rendered explicitly so it works wherever and whenever it is mounted.
import { useEffect, useRef, useState } from "react";
import Script from "next/script";

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileApi {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  remove: (widgetId: string) => void;
}

interface Props {
  siteKey: string;
  onToken: (token: string) => void;
  onError: () => void;
  /** The visitor has to do something, such as tick a box. */
  onNeedsVisitor: () => void;
}

export function Turnstile({ siteKey, onToken, onError, onNeedsVisitor }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isReady, setIsReady] = useState(false);

  // Keeps the widget from being rendered again when a parent passes different functions.
  const callbacksRef = useRef({ onToken, onError, onNeedsVisitor });
  useEffect(() => {
    callbacksRef.current = { onToken, onError, onNeedsVisitor };
  });

  useEffect(() => {
    const api = (window as Window & { turnstile?: TurnstileApi }).turnstile;
    if (!isReady || !api || !containerRef.current) return;
    const widgetId = api.render(containerRef.current, {
      sitekey: siteKey,
      theme: "dark",
      callback: (token: string) => callbacksRef.current.onToken(token),
      "before-interactive-callback": () => callbacksRef.current.onNeedsVisitor(),
      "error-callback": () => {
        callbacksRef.current.onError();
        return true;
      },
    });
    return () => api.remove(widgetId);
  }, [isReady, siteKey]);

  return (
    <>
      <div ref={containerRef} />
      <Script src={SCRIPT_URL} onReady={() => setIsReady(true)} onError={() => onError()} />
    </>
  );
}
