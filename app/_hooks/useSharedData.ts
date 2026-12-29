"use client";
// Loads data that several parts of a page show, with one request between them.
import { useEffect, useState } from "react";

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

/** Null until it has loaded, and if it can't be. */
export function useSharedData<Data>(url: string): Data | null {
  const [data, setData] = useState<Data | null>(null);
  useEffect(() => {
    let isCancelled = false;
    load(url).then((loaded) => { if (!isCancelled) setData(loaded as Data | null); });
    return () => { isCancelled = true; };
  }, [url]);
  return data;
}
