"use client";
// Admin page showing whether the photo library can support each game mode, and what it covers.
import CoveragePanel from "./CoveragePanel";
import FlagsPanel from "./FlagsPanel";
import ReportsPanel from "./ReportsPanel";

const SECTIONS = [
  { title: "Photos for each mode", Panel: ReportsPanel },
  { title: "Photo flags", Panel: FlagsPanel },
  { title: "Photos per car", Panel: CoveragePanel },
];

export default function LibraryHealthPanel() {
  return (
    <div className="divide-y divide-gray-200">
      {SECTIONS.map(({ title, Panel }) => (
        <section key={title} aria-label={title}>
          <h2 className="px-6 pt-6 text-base font-semibold text-gray-900">{title}</h2>
          <Panel />
        </section>
      ))}
    </div>
  );
}
