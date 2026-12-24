"use client";
// Side panel for reviewing, editing and publishing the selected staging images.
import type { Dispatch, SetStateAction } from "react";
import Image from "next/image";
import StagingEditFields from "./StagingEditFields";
import type { EditForm, StagingImage, StagingStatus } from "./staging-types";
import type { AutocompleteOptions } from "./useStagingAutocomplete";

interface Props {
  images: StagingImage[];
  selectedIds: string[];
  selected: StagingImage | null;
  form: EditForm;
  setForm: Dispatch<SetStateAction<EditForm>>;
  autocomplete: AutocompleteOptions;
  error: string | null;
  isSaving: boolean;
  isPublishing: boolean;
  onDeselect: (id: string) => void;
  onSave: () => void;
  onSetStatus: (id: string, status: StagingStatus) => void;
  onPublish: (id: string) => void;
}

export function StagingDetailPanel({
  images,
  selectedIds,
  selected,
  form,
  setForm,
  autocomplete,
  error,
  isSaving,
  isPublishing,
  onDeselect,
  onSave,
  onSetStatus,
  onPublish,
}: Props) {
  const isMultiSelect = selectedIds.length > 1;
  const isPublished = selected?.status === "PUBLISHED";

  return (
    <div className="w-96 border-l border-gray-200 bg-white overflow-y-auto flex-shrink-0">
      <div className="p-4 space-y-4">
        {/* Multi-select header */}
        {isMultiSelect && (
          <div className="bg-blue-50 rounded-lg px-3 py-2.5 space-y-2">
            <div>
              <p className="text-sm font-medium text-blue-900">
                {selectedIds.length} images selected
              </p>
              <p className="text-xs text-blue-600 mt-0.5">
                Changes will be applied to all selected images.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selectedIds.map((id) => {
                const img = images.find((i) => i.id === id);
                if (!img) return null;
                return (
                  <div key={id} className="relative group/thumb">
                    <Image
                      width={64}
                      height={48}
                      src={img.imageUrl}
                      alt={img.filename}
                      className="object-cover rounded border border-blue-200"
                    />
                    <button
                      onClick={() => onDeselect(id)}
                      className="absolute -top-1 -right-1 w-4 h-4 bg-gray-900 text-white rounded-full text-[10px] leading-none flex items-center justify-center opacity-0 group-hover/thumb:opacity-100 transition-opacity"
                      aria-label="Deselect"
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Image preview — single select only */}
        {selected && (
          <>
            <div className="relative w-full aspect-[4/3] rounded-lg bg-gray-100 overflow-hidden">
              <Image
                fill
                src={selected.imageUrl}
                alt={selected.filename}
                className="object-cover"
                sizes="384px"
              />
            </div>

            {/* AI suggestions */}
            {(selected.ai.make || selected.ai.model) && (
              <div className="text-xs bg-purple-50 rounded-lg p-3">
                <p className="font-medium text-purple-700 mb-1">
                  AI suggestion
                </p>
                <p className="text-purple-600">
                  {[
                    selected.ai.year,
                    selected.ai.make,
                    selected.ai.model,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  {selected.ai.confidence != null && (
                    <span className="ml-1 text-purple-400">
                      ({Math.round(selected.ai.confidence * 100)}%)
                    </span>
                  )}
                </p>
              </div>
            )}

            {/* Community agreements */}
            {selected.suggestionCount > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                  Community ({selected.suggestionCount} suggestion
                  {selected.suggestionCount !== 1 ? "s" : ""})
                </p>
                {selected.agreements.make.value && (
                  <div>
                    <p className="text-xs text-gray-600 mb-1">
                      {selected.agreements.make.value}{" "}
                      {selected.agreements.model.value}
                    </p>
                    <AgreementBar
                      label="Make"
                      count={selected.agreements.make.count}
                      confirmed={selected.agreements.make.confirmed}
                    />
                    {selected.agreements.model.value && (
                      <AgreementBar
                        label="Model"
                        count={selected.agreements.model.count}
                        confirmed={
                          selected.agreements.model.confirmed
                        }
                      />
                    )}
                    {selected.agreements.year.value && (
                      <AgreementBar
                        label="Year"
                        count={selected.agreements.year.count}
                        confirmed={
                          selected.agreements.year.confirmed
                        }
                      />
                    )}
                    {selected.agreements.trim.value && (
                      <AgreementBar
                        label="Trim"
                        count={selected.agreements.trim.count}
                        confirmed={
                          selected.agreements.trim.confirmed
                        }
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {error && (
          <p className="text-sm text-red-600 bg-red-50 rounded px-3 py-2">
            {error}
          </p>
        )}

        {isPublished && (
          <p className="text-sm text-amber-700 bg-amber-50 rounded px-3 py-2">
            This image is published. Edit it directly from the
            Images tab.
          </p>
        )}

        <StagingEditFields
          form={form}
          setForm={setForm}
          makeOptions={autocomplete.makeOptions}
          modelOptions={autocomplete.modelOptions}
          trimOptions={autocomplete.trimOptions}
          countryOptions={autocomplete.countryOptions}
          regionOptions={autocomplete.regionOptions}
          copyrightHolderOptions={
            autocomplete.copyrightHolderOptions
          }
          categoryOptions={autocomplete.categoryOptions}
          disabled={isPublished}
        />

        <button
          onClick={onSave}
          disabled={isSaving || isPublishing}
          className="w-full text-sm bg-gray-900 text-white rounded px-3 py-2 hover:bg-gray-700 disabled:opacity-50"
        >
          {isSaving
            ? "Saving…"
            : isMultiSelect
              ? `Apply to ${selectedIds.length} images`
              : "Save changes"}
        </button>

        {/* Actions — single select only */}
        {selected && (
          <div className="space-y-2 pt-2 border-t border-gray-100">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
              Actions
            </p>
            {selected.status !== "COMMUNITY_REVIEW" && (
              <button
                onClick={() =>
                  onSetStatus(selected.id, "COMMUNITY_REVIEW")
                }
                disabled={isSaving || isPublishing}
                className="w-full text-sm border border-blue-200 text-blue-700 rounded px-3 py-2 hover:bg-blue-50 disabled:opacity-50"
              >
                Send to community
              </button>
            )}
            {selected.status !== "PENDING_REVIEW" &&
              selected.status !== "PUBLISHED" &&
              selected.status !== "REJECTED" && (
                <button
                  onClick={() =>
                    onSetStatus(selected.id, "PENDING_REVIEW")
                  }
                  disabled={isSaving || isPublishing}
                  className="w-full text-sm border border-gray-200 text-gray-600 rounded px-3 py-2 hover:bg-gray-50 disabled:opacity-50"
                >
                  Back to pending
                </button>
              )}
            {selected.status !== "PUBLISHED" &&
              selected.status !== "REJECTED" && (
                <button
                  onClick={() => onPublish(selected.id)}
                  disabled={isSaving || isPublishing}
                  className="w-full text-sm bg-green-600 text-white rounded px-3 py-2 hover:bg-green-700 disabled:opacity-50"
                >
                  {isPublishing ? "Publishing…" : "Approve & publish"}
                </button>
              )}
            {selected.status !== "REJECTED" && (
              <button
                onClick={() => onSetStatus(selected.id, "REJECTED")}
                disabled={isSaving || isPublishing}
                className="w-full text-sm border border-red-200 text-red-600 rounded px-3 py-2 hover:bg-red-50 disabled:opacity-50"
              >
                Reject
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function AgreementBar({
  label,
  count,
  confirmed,
}: {
  label: string;
  count: number;
  confirmed: boolean;
}) {
  const pct = Math.min((count / 5) * 100, 100);
  return (
    <div className="text-xs">
      <div className="flex justify-between mb-0.5">
        <span className="text-gray-500">{label}</span>
        <span
          className={confirmed ? "text-green-600 font-medium" : "text-gray-400"}
        >
          {count}/5
        </span>
      </div>
      <div className="h-1 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${confirmed ? "bg-green-500" : "bg-blue-400"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
