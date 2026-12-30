"use client";
// Shown in place of a page that failed to render.
import { useEffect } from "react";
import { ErrorScreen } from "@/app/components/ui/ErrorScreen";

interface Props {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}

export default function ErrorPage({ error, unstable_retry }: Props) {
  useEffect(() => {
    console.error("[ErrorPage] Page failed to render:", error);
  }, [error]);

  return <ErrorScreen message="Something went wrong on our side." onRetry={() => unstable_retry()} />;
}
