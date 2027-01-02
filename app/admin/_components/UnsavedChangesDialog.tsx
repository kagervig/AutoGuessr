"use client";
// Asks what to do with unsaved edits before moving on.
import { Dialog } from "@/app/components/ui/Dialog";

const TITLE_ID = "unsaved-changes-title";
const DETAIL_ID = "unsaved-changes-detail";

interface Props {
  isSaving: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

export function UnsavedChangesDialog({ isSaving, onSave, onDiscard, onCancel }: Props) {
  return (
    <Dialog
      labelledBy={TITLE_ID}
      describedBy={DETAIL_ID}
      onEscape={onCancel}
      overlayClassName="px-4"
      className="w-full max-w-sm rounded-lg bg-white p-5 shadow-xl"
    >
      <h2 id={TITLE_ID} className="text-base font-semibold text-gray-900">Save your changes?</h2>
      <p id={DETAIL_ID} className="mt-1 mb-4 text-sm text-gray-600">
        Your edits haven&apos;t been saved. If you discard them, they&apos;re gone.
      </p>
      <div className="flex justify-end gap-2">
        <button onClick={onCancel} className="text-sm rounded px-3 py-2 text-gray-600 hover:bg-gray-100">
          Cancel
        </button>
        <button onClick={onDiscard} disabled={isSaving} className="text-sm rounded border border-red-200 px-3 py-2 text-red-600 hover:bg-red-50 disabled:opacity-50">
          Discard
        </button>
        <button onClick={onSave} disabled={isSaving} className="text-sm rounded bg-gray-900 px-3 py-2 text-white hover:bg-gray-700 disabled:opacity-50">
          Save
        </button>
      </div>
    </Dialog>
  );
}
