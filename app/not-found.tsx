// Shown for addresses that don't match a page.
import type { Metadata } from "next";
import { ErrorScreen } from "@/app/components/ui/ErrorScreen";

export const metadata: Metadata = { title: "Autoguessr — Page not found" };

export default function NotFound() {
  return <ErrorScreen message="We couldn't find that page." />;
}
