"use client";
// One image in the staging grid, with its selection checkbox and status.
import Image from "next/image";
import { STATUS_COLOURS, STATUS_LABELS } from "./staging-types";
import type { StagingImage } from "./staging-types";

interface Props {
  image: StagingImage;
  isSelected: boolean;
  isLoaded: boolean;
  onOpen: (shiftKey: boolean) => void;
  onToggle: () => void;
  onLoad: () => void;
}

export function StagingImageCard({ image: img, isSelected, isLoaded, onOpen, onToggle, onLoad }: Props) {
  return (
    <div
        className={`group relative rounded-lg overflow-hidden border-2 text-left transition-all cursor-pointer ${
        isSelected
          ? "border-gray-900 shadow-md"
          : "border-transparent hover:border-gray-300"
      }`}
    >
      {/* Checkbox for multi-select — large hit area covers top-left corner */}
      <div
        className="absolute top-0 left-0 z-10 w-10 h-10 flex items-start justify-start p-2 cursor-pointer"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
      >
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => {}}
          className="w-4 h-4 rounded cursor-pointer accent-gray-900 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
          style={
            isSelected ? { opacity: 1 } : {}
          }
        />
      </div>
      {isLoaded ? (
        <div
          className="relative w-full aspect-[4/3] bg-gray-100 select-none"
          onClick={(e) => {
            if (e.shiftKey) e.preventDefault();
            onOpen(e.shiftKey);
          }}
        >
          <Image
            fill
            src={img.imageUrl}
            alt={img.filename}
            className="object-cover"
            sizes="(max-width: 768px) 50vw, 25vw"
          />
        </div>
      ) : (
        <div
          className="w-full aspect-[4/3] bg-gray-100 flex items-center justify-center p-4 select-none"
          onClick={(e) => {
            if (e.shiftKey) e.preventDefault();
            onOpen(e.shiftKey);
          }}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              onLoad();
            }}
            className="text-[10px] px-2 py-1 bg-white border border-gray-200 rounded shadow-sm hover:bg-gray-50 text-gray-600"
          >
            Load Image
          </button>
        </div>
      )}
      <div
        className="p-1.5 bg-white select-none"
        onClick={(e) => {
          if (e.shiftKey) e.preventDefault();
          onOpen(e.shiftKey);
        }}
      >
        <span
          className={`inline-block text-[10px] px-1.5 py-0.5 rounded-full font-medium ${STATUS_COLOURS[img.status]}`}
        >
          {STATUS_LABELS[img.status]}
        </span>
        {(img.admin.make ||
          img.confirmed.make ||
          img.ai.make) && (
          <p className="text-[11px] text-gray-600 mt-0.5 truncate">
            {img.admin.make ??
              img.confirmed.make ??
              img.ai.make}{" "}
            {img.admin.model ??
              img.confirmed.model ??
              img.ai.model}
          </p>
        )}
        {img.suggestionCount > 0 && (
          <p className="text-[10px] text-blue-500">
            {img.suggestionCount} suggestion
            {img.suggestionCount !== 1 ? "s" : ""}
          </p>
        )}
      </div>
    </div>
  );
}
