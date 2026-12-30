"use client";
// Modal overlay shell: announces itself as a dialog, keeps keyboard focus inside, and returns it on close.
import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { cn } from "@/app/lib/utils";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])';

interface Props {
  labelledBy: string;
  describedBy?: string;
  onEscape?: () => void;
  overlayClassName?: string;
  className?: string;
  children: React.ReactNode;
}

export function Dialog({ labelledBy, describedBy, onEscape, overlayClassName, className, children }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement;
    panelRef.current?.focus();
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") onEscape?.();
    if (e.key !== "Tab" || !panelRef.current) return;

    const controls = panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE);
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (!first) return;

    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  // Clicking the backdrop would otherwise move focus to the page behind the dialog.
  function handleBackdropMouseDown(e: React.MouseEvent) {
    if (e.target === e.currentTarget) e.preventDefault();
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={handleBackdropMouseDown}
      className={cn("fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm", overlayClassName)}
    >
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className={cn("outline-none", className)}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
