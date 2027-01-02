"use client";
// Loads data that several parts of a page show, with one request between them.
import { useEffect, useState } from "react";

const CHANGED_EVENT = "shared-data-changed";
const requests = new Map<string, Promise<unknown>>();

function load(url: string): Promise<unknown> {
  const known = requests.get(url);
  if (known) return known;
  const request = fetch(url)
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null)
    .finally(() => requests.delete(url));
  requests.set(url, request);
  return request;
}

/** Has every part of the page that shows this data load it again. */
export function reloadSharedData(url: string): void {
  window.dispatchEvent(new CustomEvent(CHANGED_EVENT, { detail: url }));
}

/** Null until it has loaded, and if it can't be. */
export function useSharedData<Data>(url: string): Data | null {
  const [data, setData] = useState<Data | null>(null);
  useEffect(() => {
    let isCancelled = false;
    function update() {
      load(url).then((loaded) => { if (!isCancelled) setData(loaded as Data | null); });
    }
    function handleChange(event: Event) {
      if (event instanceof CustomEvent && event.detail === url) update();
    }
    update();
    window.addEventListener(CHANGED_EVENT, handleChange);
    return () => {
      isCancelled = true;
      window.removeEventListener(CHANGED_EVENT, handleChange);
    };
  }, [url]);
  return data;
}
