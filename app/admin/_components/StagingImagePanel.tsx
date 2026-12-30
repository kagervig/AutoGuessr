"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import type { Dispatch, SetStateAction } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ImagesPanel from "./ImagesPanel";
import MakesModelsPanel from "./MakesModelsPanel";
import CategoriesPanel from "./CategoriesPanel";
import RegionsPanel from "./RegionsPanel";
import StatsPanel from "./StatsPanel";
import DuplicatesPanel from "./DuplicatesPanel";
import ReportsPanel from "./ReportsPanel";
import ReportedPanel from "./ReportedPanel";
import FlagsPanel from "./FlagsPanel";
import CoveragePanel from "./CoveragePanel";
import { StagingDetailPanel } from "./StagingDetailPanel";
import { StagingImageCard } from "./StagingImageCard";
import { UnsavedChangesDialog } from "./UnsavedChangesDialog";
import ReviewQueuePanel from "./ReviewQueuePanel";
import CropReviewPanel from "./CropReviewPanel";
import CarOfTheDayPanel from "./CarOfTheDayPanel";
import DailyChallengePanel from "./DailyChallengePanel";
import FeatureFlagsPanel from "./FeatureFlagsPanel";
import HardcoreRevealsPanel from "./HardcoreRevealsPanel";
import Pagination from "./Pagination";
import { useStagingAutocomplete } from "./useStagingAutocomplete";
import { useUnsavedGuard } from "./useUnsavedGuard";
import {
  emptyForm,
  formFromImage,
  formToPayload,
  STATUS_LABELS,
} from "./staging-types";
import type {
  AdminPage,
  StagingImage,
  StagingStatus,
  EditForm,
} from "./staging-types";

type SavedImage = Partial<StagingImage> & { id: string };

export default function StagingImagePanel() {
  const router = useRouter();
  const { isDirty, setIsDirty, isAsking, guard, proceed, cancel } = useUnsavedGuard<SavedImage>();
  const [activePage, setActivePage] = useState<AdminPage>("images");
  const [images, setImages] = useState<StagingImage[]>([]);
  const [counts, setCounts] = useState<Partial<Record<StagingStatus, number>>>(
    {},
  );
  const [statusFilter, setStatusFilter] = useState<StagingStatus | "ALL">(
    "ALL",
  );
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editForm, setEditForm] = useState<EditForm>(emptyForm());
  const lastSelectedIdxRef = useRef<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoUpdating, setAutoUpdating] = useState(false);
  const [autoUpdateResult, setAutoUpdateResult] = useState<string | null>(null);
  const [makeFilter, setMakeFilter] = useState("");
  const [modelFilter, setModelFilter] = useState("");
  const [filterAiTagged, setFilterAiTagged] = useState(false);
  const [filterIncomplete, setFilterIncomplete] = useState(false);
  const [missingFieldFilter, setMissingFieldFilter] = useState("");
  const [deletingUnused, setDeletingUnused] = useState(false);
  const [deleteResult, setDeleteResult] = useState<string | null>(null);

  // Pagination & On-demand state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize] = useState(50);
  const [loadedImageIds, setLoadedImageIds] = useState<Set<string>>(new Set());

  async function autoUpdate() {
    setAutoUpdating(true);
    setAutoUpdateResult(null);
    const res = await fetch("/api/admin/staging/auto-update", {
      method: "POST",
    });
    setAutoUpdating(false);
    if (res.ok) {
      const { updated, skipped, vehicleUpdated } = await res.json();
      const parts: string[] = [];
      if (updated > 0)
        parts.push(`Updated ${updated} image${updated !== 1 ? "s" : ""}`);
      if (vehicleUpdated > 0)
        parts.push(
          `filled fields for ${vehicleUpdated} from existing vehicles`,
        );
      if (skipped > 0) parts.push(`${skipped} skipped (unknown make)`);
      setAutoUpdateResult(
        parts.length > 0 ? parts.join(", ") + "." : "Nothing to update.",
      );
      if (updated > 0 || vehicleUpdated > 0) fetchImages();
    } else {
      setAutoUpdateResult("Auto update failed.");
    }
  }

  async function deleteUnusedRejected() {
    if (
      !confirm(
        "Delete all unused rejected images from Cloudinary and the database? This cannot be undone.",
      )
    )
      return;
    setDeletingUnused(true);
    setDeleteResult(null);
    const res = await fetch("/api/admin/staging/bulk-unused-rejected", {
      method: "DELETE",
    });
    setDeletingUnused(false);
    if (res.ok) {
      const data = await res.json();
      setDeleteResult(
        `Deleted ${data.deleted}${data.skipped ? `, skipped ${data.skipped} (referenced in game history)` : ""}`,
      );
      setImages((prev) => prev.filter((img) => img.status !== "REJECTED"));
      setSelectedIds([]);
      setCounts((prev) => ({ ...prev, REJECTED: data.skipped ?? 0 }));
    } else {
      const data = await res.json().catch(() => ({}));
      setDeleteResult(data.error ?? "Delete failed");
    }
  }

  const autocomplete = useStagingAutocomplete(editForm, setEditForm);

  const fetchImages = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(currentPage),
      limit: String(pageSize),
      status: statusFilter,
    });
    if (makeFilter) params.append("make", makeFilter);
    if (modelFilter) params.append("model", modelFilter);

    const res = await fetch(`/api/admin/staging?${params.toString()}`);
    const text = await res.text();
    if (!text) {
      setLoading(false);
      return;
    }
    const data = JSON.parse(text);
    if (data.items) {
      setImages(data.items);
      setCounts(data.counts);
      setTotalCount(data.totalCount);
      setTotalPages(data.totalPages);
    }
    setLoading(false);
  }, [currentPage, pageSize, statusFilter, makeFilter, modelFilter]);

  useEffect(() => {
    fetchImages();
  }, [fetchImages]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
    setLoadedImageIds(new Set());
  }, [
    statusFilter,
    makeFilter,
    modelFilter,
    filterAiTagged,
    filterIncomplete,
    missingFieldFilter,
  ]);

  function loadAllVisible() {
    setLoadedImageIds(new Set(images.map((img) => img.id)));
  }

  function loadImage(id: string) {
    setLoadedImageIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }

  // Autocomplete fills empty fields through setEditForm, so only edits made here count as unsaved.
  const handleFormEdit: Dispatch<SetStateAction<EditForm>> = (update) => {
    setIsDirty(true);
    setEditForm(update);
  };

  function clearSelection() {
    setSelectedIds([]);
  }

  function handleImageClick(img: StagingImage, shiftKey: boolean) {
    const idx = images.findIndex((i) => i.id === img.id);
    if (
      shiftKey &&
      lastSelectedIdxRef.current !== null &&
      selectedIds.length > 0
    ) {
      const from = Math.min(lastSelectedIdxRef.current, idx);
      const to = Math.max(lastSelectedIdxRef.current, idx);
      const rangeIds = images.slice(from, to + 1).map((i) => i.id);
      setSelectedIds((prev) => [...new Set([...prev, ...rangeIds])]);
    } else {
      guard((savedItems) => {
        const saved = savedItems.find((item) => item.id === img.id);
        setSelectedIds([img.id]);
        setEditForm(formFromImage({ ...img, ...saved }));
        lastSelectedIdxRef.current = idx;
      });
    }
    setError(null);
  }

  function toggleImageSelection(id: string) {
    setError(null);
    if (!selectedIds.includes(id)) {
      const idx = images.findIndex((i) => i.id === id);
      lastSelectedIdxRef.current = idx;
      if (selectedIds.length === 0) setEditForm(formFromImage(images[idx]));
      setSelectedIds((prev) => [...prev, id]);
      return;
    }

    const next = selectedIds.filter((i) => i !== id);
    if (next.length > 1) {
      setSelectedIds(next);
      return;
    }
    guard((savedItems) => {
      const remaining = images.find((img) => img.id === next[0]);
      const saved = savedItems.find((item) => item.id === next[0]);
      setSelectedIds(next);
      setEditForm(remaining ? formFromImage({ ...remaining, ...saved }) : emptyForm());
    });
  }

  function patchImage(updated: SavedImage) {
    setImages((imgs) =>
      imgs.map((img) => (img.id === updated.id ? { ...img, ...updated } : img)),
    );
  }

  function removeImage(
    id: string,
    oldStatus: StagingStatus,
    newStatus?: StagingStatus,
  ) {
    setImages((imgs) =>
      statusFilter === "ALL"
        ? imgs.map((img) =>
            img.id === id && newStatus ? { ...img, status: newStatus } : img,
          )
        : imgs.filter((img) => img.id !== id),
    );
    setCounts((c) => {
      const next = { ...c };
      next[oldStatus] = Math.max(0, (next[oldStatus] ?? 0) - 1);
      if (newStatus) next[newStatus] = (next[newStatus] ?? 0) + 1;
      return next;
    });
  }

  async function saveEdit(id: string): Promise<SavedImage[] | null> {
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/admin/staging/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formToPayload(editForm)),
    });
    setSaving(false);
    if (res.ok) {
      const saved: SavedImage = await res.json();
      patchImage(saved);
      setIsDirty(false);
      return [saved];
    }
    const d = await res.json().catch(() => ({}));
    setError(d.error ?? "Save failed");
    return null;
  }

  async function saveMultiple(): Promise<SavedImage[] | null> {
    setSaving(true);
    setError(null);
    let lastError: string | null = null;
    const savedItems: SavedImage[] = [];
    try {
      for (const id of selectedIds) {
        const img = images.find((i) => i.id === id);
        if (!img) continue;

        // Flags always apply across all selected images.
        const payload: Record<string, unknown> = {
          isHardcoreEligible: editForm.isHardcoreEligible,
          isCropped: editForm.isCropped,
          isLogoVisible: editForm.isLogoVisible,
          isModelNameVisible: editForm.isModelNameVisible,
          hasMultipleVehicles: editForm.hasMultipleVehicles,
          isFaceVisible: editForm.isFaceVisible,
          isVehicleUnmodified: editForm.isVehicleUnmodified,
        };

        if (!img.admin.make) payload.make = editForm.make || null;
        if (!img.admin.model) payload.model = editForm.model || null;
        if (!img.admin.year) payload.year = editForm.year || null;
        if (!img.admin.trim) payload.trim = editForm.trim || null;
        if (!img.admin.bodyStyle)
          payload.bodyStyle = editForm.bodyStyle || null;
        if (!img.admin.rarity) payload.rarity = editForm.rarity || null;
        if (!img.admin.era) payload.era = editForm.era || null;
        if (!img.admin.regionSlug)
          payload.regionSlug = editForm.regionSlug || null;
        if (!img.admin.countryOfOrigin)
          payload.countryOfOrigin = editForm.countryOfOrigin || null;
        if (!img.admin.categories?.length)
          payload.categories = editForm.categories;
        if (!img.admin.notes) payload.notes = editForm.notes || null;
        if (!img.admin.copyrightHolder)
          payload.copyrightHolder = editForm.copyrightHolder || null;

        const res = await fetch(`/api/admin/staging/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const saved: SavedImage = await res.json();
          patchImage(saved);
          savedItems.push(saved);
        } else {
          const d = await res.json().catch(() => ({}));
          lastError = d.error ?? "Save failed";
        }
      }
    } finally {
      setSaving(false);
    }
    if (lastError) {
      setError(lastError);
      return null;
    }
    setIsDirty(false);
    return savedItems;
  }

  function saveSelection() {
    return selectedIds.length > 1 ? saveMultiple() : saveEdit(selectedIds[0]);
  }

  async function handleSaveAndProceed() {
    const savedItems = await saveSelection();
    if (savedItems) proceed(savedItems);
    else cancel();
  }

  function handleDiscardAndProceed() {
    const edited = images.find((img) => img.id === selectedIds[0]);
    setEditForm(edited ? formFromImage(edited) : emptyForm());
    proceed();
  }

  async function setStatus(id: string, status: StagingStatus) {
    const oldStatus = images.find((img) => img.id === id)?.status;
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/admin/staging/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setSaving(false);
    if (res.ok) {
      if (oldStatus) removeImage(id, oldStatus, status);
      if (status === "REJECTED" || status === "PUBLISHED") setSelectedIds([]);
    } else {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Status update failed");
    }
  }

  async function publish(id: string) {
    // Save current form state first, then publish
    const oldStatus = images.find((img) => img.id === id)?.status;
    setSaving(true);
    setError(null);
    const saveRes = await fetch(`/api/admin/staging/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formToPayload(editForm)),
    });
    setSaving(false);

    if (!saveRes.ok) {
      const d = await saveRes.json().catch(() => ({}));
      setError(d.error ?? "Save failed");
      return;
    }
    setIsDirty(false);

    setPublishing(true);
    const res = await fetch(`/api/admin/staging/${id}/publish`, {
      method: "POST",
    });
    setPublishing(false);

    if (res.ok) {
      if (oldStatus) removeImage(id, oldStatus, "PUBLISHED");
      setSelectedIds([]);
    } else {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Publish failed");
    }
  }

  const isMultiSelect = selectedIds.length > 1;
  const selected =
    selectedIds.length === 1
      ? (images.find((img) => img.id === selectedIds[0]) ?? null)
      : null;

  function isAiTagged(img: StagingImage) {
    return img.ai.make !== null;
  }

  function isMissingField(img: StagingImage, field: string): boolean {
    switch (field) {
      case "categories":
        return img.admin.categories.length === 0;
      case "make":
        return !img.admin.make && !img.confirmed.make && !img.ai.make;
      case "model":
        return !img.admin.model && !img.confirmed.model && !img.ai.model;
      case "year":
        return !img.admin.year && !img.confirmed.year && !img.ai.year;
      case "era":
        return !img.admin.era;
      case "region":
        return !img.admin.regionSlug;
      case "country":
        return !img.admin.countryOfOrigin;
      default:
        return false;
    }
  }

  function isIncomplete(img: StagingImage) {
    const hasSomeData = !!(
      img.ai.make ||
      img.ai.model ||
      img.ai.year ||
      img.admin.make ||
      img.admin.model ||
      img.admin.year ||
      img.confirmed.make ||
      img.confirmed.model ||
      img.confirmed.year
    );
    const make = img.admin.make ?? img.confirmed.make;
    const model = img.admin.model ?? img.confirmed.model;
    const year = img.admin.year ?? img.confirmed.year;
    const missingRequired =
      !make ||
      !model ||
      !year ||
      !img.admin.regionSlug ||
      !img.admin.countryOfOrigin;
    return hasSomeData && missingRequired;
  }

  // Dropdown options should come from autocomplete or be derived from full data if possible.
  // For now, we use the autocomplete options.
  const filterMakeOptions = useMemo(
    () => autocomplete.makeOptions.sort(),
    [autocomplete.makeOptions],
  );
  const filterModelOptions = useMemo(
    () => autocomplete.modelOptions.sort(),
    [autocomplete.modelOptions],
  );

  const displayedImages = images.filter((img) => {
    if (filterAiTagged && !isAiTagged(img)) return false;
    if (filterIncomplete && !isIncomplete(img)) return false;
    if (missingFieldFilter && !isMissingField(img, missingFieldFilter))
      return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-gray-50 font-[family-name:var(--font-geist-sans)]">
      <header className="border-b border-gray-200 bg-white px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-semibold text-black">Admin</h1>
          <nav className="flex gap-0.5">
            {(
              [
                ["images", "Images"],
                ["staging", "Staging"],
                ["review", "Review"],
                ["crop-review", "Crop Review"],
                ["makes-models", "Makes & Models"],
                ["categories", "Categories"],
                ["regions", "Regions"],
                ["stats", "Stats"],
                ["duplicates", "Duplicates"],
                ["flags", "Flags"],
                ["coverage", "Coverage"],
                ["reports", "Reports"],
                ["reported", "Reported"],
                ["car-of-the-day", "Car of the Day"],
                ["daily-challenge", "Daily Challenge"],
                ["feature-flags", "Feature Flags"],
                ["hardcore-reveals", "Hardcore Reveals"],
              ] as [AdminPage, string][]
            ).map(([page, label]) => (
              <button
                key={page}
                onClick={() => guard(() => setActivePage(page))}
                className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                  activePage === page
                    ? "bg-gray-900 text-white"
                    : "text-gray-500 hover:text-gray-700 hover:bg-gray-100"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
        <Link
          href="/"
          onClick={(e) => {
            if (!isDirty) return;
            e.preventDefault();
            guard(() => router.push("/"));
          }}
          className="text-sm text-gray-400 hover:text-gray-600"
        >
          ← Game
        </Link>
      </header>

      {activePage === "images" && <ImagesPanel />}
      {activePage === "review" && <ReviewQueuePanel />}
      {activePage === "crop-review" && <CropReviewPanel />}
      {activePage === "makes-models" && <MakesModelsPanel />}
      {activePage === "categories" && <CategoriesPanel />}
      {activePage === "regions" && <RegionsPanel />}
      {activePage === "stats" && <StatsPanel />}
      {activePage === "duplicates" && <DuplicatesPanel />}
      {activePage === "flags" && <FlagsPanel />}
      {activePage === "coverage" && <CoveragePanel />}
      {activePage === "reports" && <ReportsPanel />}
      {activePage === "reported" && <ReportedPanel />}
      {activePage === "car-of-the-day" && <CarOfTheDayPanel />}
      {activePage === "daily-challenge" && <DailyChallengePanel />}
      {activePage === "feature-flags" && <FeatureFlagsPanel />}
      {activePage === "hardcore-reveals" && <HardcoreRevealsPanel />}

      {activePage === "staging" && (
        <>
          {/* Status filter tabs */}
          <div className="border-b border-gray-200 bg-white px-6 flex items-center justify-between">
            <nav className="flex gap-1 -mb-px">
              {(
                [
                  "ALL",
                  "PENDING_REVIEW",
                  "COMMUNITY_REVIEW",
                  "READY",
                  "PUBLISHED",
                  "REJECTED",
                ] as const
              ).map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    guard(() => {
                      setStatusFilter(s);
                      clearSelection();
                    });
                  }}
                  className={`px-3 py-2.5 text-sm border-b-2 transition-colors ${
                    statusFilter === s
                      ? "border-gray-900 text-gray-900 font-medium"
                      : "border-transparent text-gray-500 hover:text-gray-700"
                  }`}
                >
                  {s === "ALL"
                    ? `All (${Object.values(counts).reduce((a, b) => a + b, 0)})`
                    : `${STATUS_LABELS[s]} (${counts[s] ?? 0})`}
                </button>
              ))}
            </nav>
            <div className="flex items-center gap-3 ml-auto py-2">
              <button
                onClick={loadAllVisible}
                disabled={images.length === 0}
                className="text-xs px-3 py-1.5 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 disabled:opacity-50 transition-colors"
              >
                Load {images.length} images on page
              </button>
              {statusFilter === "REJECTED" && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={deleteUnusedRejected}
                    disabled={deletingUnused || (counts.REJECTED ?? 0) === 0}
                    className="text-xs px-3 py-1.5 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 transition-colors"
                  >
                    {deletingUnused ? "Deleting…" : "Delete unused rejected"}
                  </button>
                  {deleteResult && (
                    <span className="text-xs text-gray-500">
                      {deleteResult}
                    </span>
                  )}
                </div>
              )}
              <button
                onClick={() => {
                  guard(() => {
                    setFilterAiTagged((v) => !v);
                    clearSelection();
                  });
                }}
                className={`text-xs px-2.5 py-1.5 border rounded transition-colors ${
                  filterAiTagged
                    ? "bg-purple-100 border-purple-300 text-purple-700"
                    : "border-gray-200 text-gray-500 hover:text-gray-700 hover:border-gray-400"
                }`}
              >
                AI tagged
              </button>
              <button
                onClick={() => {
                  guard(() => {
                    setFilterIncomplete((v) => !v);
                    clearSelection();
                  });
                }}
                className={`text-xs px-2.5 py-1.5 border rounded transition-colors ${
                  filterIncomplete
                    ? "bg-amber-100 border-amber-300 text-amber-700"
                    : "border-gray-200 text-gray-500 hover:text-gray-700 hover:border-gray-400"
                }`}
              >
                Incomplete
              </button>
              <select
                value={missingFieldFilter}
                onChange={(e) => {
                  const { value } = e.target;
                  guard(() => {
                    setMissingFieldFilter(value);
                    clearSelection();
                  });
                }}
                className={`text-xs border rounded px-2 py-1 bg-white focus:outline-none focus:border-gray-400 ${
                  missingFieldFilter
                    ? "border-orange-300 text-orange-700"
                    : "border-gray-200 text-gray-600 hover:border-gray-400"
                }`}
              >
                <option value="">Missing field…</option>
                <option value="categories">Missing categories</option>
                <option value="make">Missing make</option>
                <option value="model">Missing model</option>
                <option value="year">Missing year</option>
                <option value="era">Missing era</option>
                <option value="region">Missing region</option>
                <option value="country">Missing country</option>
              </select>
              <select
                value={makeFilter}
                onChange={(e) => {
                  const { value } = e.target;
                  guard(() => {
                    setMakeFilter(value);
                    setModelFilter("");
                    clearSelection();
                  });
                }}
                className="text-xs border border-gray-200 rounded px-2 py-1 text-gray-600 bg-white focus:outline-none focus:border-gray-400"
              >
                <option value="">All makes</option>
                {filterMakeOptions.map((make) => (
                  <option key={make} value={make}>
                    {make}
                  </option>
                ))}
              </select>
              <select
                value={modelFilter}
                onChange={(e) => {
                  const { value } = e.target;
                  guard(() => {
                    setModelFilter(value);
                    clearSelection();
                  });
                }}
                disabled={!makeFilter}
                className="text-xs border border-gray-200 rounded px-2 py-1 text-gray-600 bg-white focus:outline-none focus:border-gray-400 disabled:opacity-40"
              >
                <option value="">All models</option>
                {filterModelOptions.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
              {autoUpdateResult && (
                <span className="text-xs text-gray-500">
                  {autoUpdateResult}
                </span>
              )}
              <button
                onClick={autoUpdate}
                disabled={autoUpdating}
                className="text-xs px-2.5 py-1.5 border border-gray-200 rounded text-gray-500 hover:text-gray-700 hover:border-gray-400 disabled:opacity-50"
              >
                {autoUpdating ? "Updating…" : "Auto update"}
              </button>
            </div>
          </div>

          <div className="flex flex-col h-[calc(100vh-96px)]">
            <div className="flex-1 flex min-h-0">
              {/* Image grid */}
              <div className="flex-1 overflow-y-auto p-4">
                {loading ? (
                  <p className="text-sm text-gray-400 p-4">Loading…</p>
                ) : displayedImages.length === 0 ? (
                  <p className="text-sm text-gray-400 p-4">No images.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    {displayedImages.map((img) => (
                      <StagingImageCard
                        key={img.id}
                        image={img}
                        isSelected={selectedIds.includes(img.id)}
                        isLoaded={loadedImageIds.has(img.id)}
                        onOpen={(shiftKey) => handleImageClick(img, shiftKey)}
                        onToggle={() => toggleImageSelection(img.id)}
                        onLoad={() => loadImage(img.id)}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Detail panel */}
              {(selected || isMultiSelect) && (
                <StagingDetailPanel
                  images={images}
                  selectedIds={selectedIds}
                  selected={selected}
                  form={editForm}
                  setForm={handleFormEdit}
                  autocomplete={autocomplete}
                  error={error}
                  isSaving={saving}
                  isPublishing={publishing}
                  onDeselect={toggleImageSelection}
                  onSave={saveSelection}
                  onSetStatus={(id, status) => guard(() => setStatus(id, status))}
                  onPublish={publish}
                />
              )}
            </div>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalCount={totalCount}
              pageSize={pageSize}
              onPageChange={(page) =>
                guard(() => {
                  setCurrentPage(page);
                  clearSelection();
                })
              }
            />
          </div>
        </>
      )}

      {isAsking && (
        <UnsavedChangesDialog
          isSaving={saving}
          onSave={handleSaveAndProceed}
          onDiscard={handleDiscardAndProceed}
          onCancel={cancel}
        />
      )}
    </div>
  );
}
