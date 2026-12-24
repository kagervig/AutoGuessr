"use client";
// Loads the model names for a make, ignoring replies for a make that is no longer selected.
import { useEffect, useState } from "react";

export function useModelOptions(make: string) {
  const [modelData, setModelData] = useState<{ make: string; models: string[] } | null>(null);
  // Derived: loading whenever we have a make but no data for it yet
  const loading = !!make && modelData?.make !== make;
  const models = modelData?.make === make ? modelData.models : [];

  useEffect(() => {
    if (!make) return;
    const controller = new AbortController();
    fetch(`/api/models?make=${encodeURIComponent(make)}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (!controller.signal.aborted) setModelData({ make, models: data.models ?? [] });
      })
      .catch(() => {
        if (!controller.signal.aborted) setModelData({ make, models: [] });
      });
    return () => controller.abort();
  }, [make]);

  return { models, loading };
}
