"use client";

import { useState } from "react";
import { useModelOptions } from "@/app/_hooks/useModelOptions";
import Combobox from "./Combobox";

interface Props {
  makes: string[];
  disabled: boolean;
  onSubmit: (make: string, model: string, year: string) => void;
  /** Two by two, for the bottom of the card table. Its lists open upwards. */
  isCompact?: boolean;
}

export default function StandardModeInput({ makes, disabled, onSubmit, isCompact = false }: Props) {
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const { models, loading } = useModelOptions(make);

  const handleMakeChange = (newMake: string) => {
    setMake(newMake);
    setModel("");
  };

  const canSubmit = !!make && !!model && !!year;

  return (
    <div className={isCompact ? "grid grid-cols-2 gap-2 select-text" : "space-y-3"}>
      <Combobox
        label="Make"
        opensUp={isCompact}
        value={make}
        onChange={handleMakeChange}
        options={makes}
        placeholder={isCompact ? "Make" : "Make (e.g. Ferrari)"}
        disabled={disabled}
      />
      <Combobox
        label="Model"
        opensUp={isCompact}
        value={model}
        onChange={setModel}
        options={models}
        placeholder={make ? (loading ? "Loading…" : "Model") : isCompact ? "Model" : "Select make first"}
        disabled={disabled || !make || loading}
      />
      <input
        type="number"
        aria-label="Year"
        value={year}
        onChange={(e) => setYear(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && canSubmit) onSubmit(make, model, year); }}
        placeholder={isCompact ? "Year" : "Year (e.g. 1969)"}
        min={1885}
        max={new Date().getFullYear() + 1}
        disabled={disabled}
        className="w-full min-w-0 bg-white/5 border-2 border-white/10 rounded-xl px-4 py-3 text-white font-bold placeholder:text-white/50 focus:outline-none focus:border-primary transition-colors disabled:opacity-40"
      />
      <button
        disabled={disabled || !canSubmit}
        onClick={() => onSubmit(make, model, year)}
        className="w-full py-3 rounded-xl bg-primary-strong text-white font-black tracking-widest uppercase disabled:opacity-30 disabled:cursor-not-allowed hover:brightness-110 transition-all"
      >
        Submit
      </button>
    </div>
  );
}
