"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/app/lib/utils";

const MAX_VISIBLE_OPTIONS = 50;

interface Props {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  // Names the input for assistive technology when no <label> is tied to it.
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  variant?: "game" | "admin";
  highlight?: boolean;
  /** For a box near the bottom of the screen. */
  opensUp?: boolean;
}

export default function Combobox({ value, onChange, options, label, placeholder, disabled, variant = "game", highlight = false, opensUp = false }: Props) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listboxId = useId();

  const filtered = (value
    ? options.filter((o) => o.toLowerCase().includes(value.toLowerCase()))
    : options
  ).slice(0, MAX_VISIBLE_OPTIONS);
  const activeOption = open ? filtered[activeIndex] : undefined;

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  function closeList() {
    setOpen(false);
    setActiveIndex(-1);
  }

  function moveHighlight(step: 1 | -1) {
    if (filtered.length === 0) return;
    const start = step === 1 ? -1 : filtered.length;
    const current = open && activeIndex >= 0 ? activeIndex : start;
    const next = (current + step + filtered.length) % filtered.length;
    setOpen(true);
    setActiveIndex(next);
    listRef.current?.children[next]?.scrollIntoView?.({ block: "nearest" });
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      moveHighlight(e.key === "ArrowDown" ? 1 : -1);
    }
    if (e.key === "Enter") {
      if (activeOption !== undefined) onChange(activeOption);
      closeList();
    }
    if (e.key === "Escape" || e.key === "Tab") closeList();
  }

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActiveIndex(-1); }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-activedescendant={activeOption !== undefined ? `${listboxId}-${activeIndex}` : undefined}
        aria-expanded={open && filtered.length > 0}
        aria-controls={listboxId}
        className={variant === "admin"
          ? `w-full text-sm text-black border rounded px-2 py-1.5 focus:outline-none focus:border-gray-400 ${highlight ? "border-amber-400 bg-amber-50" : "border-gray-200"}`
          : cn(
            "w-full bg-white/5 border-2 border-white/10 rounded-xl px-4 py-3",
            "text-white font-bold placeholder:text-white/50",
            "focus:outline-none focus:border-primary transition-colors",
            "disabled:opacity-40"
          )
        }
      />
      {open && filtered.length > 0 && (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          className={variant === "admin"
            ? "absolute z-50 mt-1 max-h-48 w-full overflow-y-auto rounded border border-gray-200 bg-white py-1 shadow-md"
            : cn("absolute z-50 max-h-48 w-full overflow-y-auto rounded-xl border border-white/10 bg-card py-1 shadow-xl", opensUp ? "bottom-full mb-1" : "mt-1")
          }
        >
          {filtered.map((option, i) => (
            <li
              key={option}
              id={`${listboxId}-${i}`}
              role="option"
              aria-selected={value === option}
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(option);
                closeList();
              }}
              className={variant === "admin"
                ? cn(
                  "cursor-pointer px-3 py-1.5 text-sm transition-colors text-black",
                  value === option || i === activeIndex ? "bg-gray-100" : "hover:bg-gray-50"
                )
                : cn(
                  "cursor-pointer px-4 py-2 text-sm transition-colors",
                  value === option || i === activeIndex
                    ? "bg-primary/20 text-white"
                    : "text-zinc-300 hover:bg-white/5 hover:text-white"
                )
              }
            >
              {option}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
