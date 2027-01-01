// A tick, a cross or an equals sign for a round, so its result never depends on colour.
import { Check, Equal, X } from "lucide-react";
import type { RoundResult } from "@/app/lib/battle-rules";

const ICONS = { win: Check, lose: X, draw: Equal } satisfies Record<RoundResult, typeof Check>;

export function ResultIcon({ result }: { result: RoundResult }) {
  const Icon = ICONS[result];
  return <Icon aria-hidden="true" />;
}
