"use client";
// Gets a bot-check token before a game loads. Tokens work once, so mount this again for every game.
import { useState } from "react";
import { useGameStart } from "@/app/components/GameStart/GameStartProvider";
import { ErrorScreen } from "@/app/components/ui/ErrorScreen";
import { LoadingScreen } from "@/app/components/ui/LoadingScreen";
import { Turnstile } from "@/app/components/ui/Turnstile";

interface Props {
  children: (token?: string) => React.ReactNode;
}

export function BotCheck({ children }: Props) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const { cancel } = useGameStart();
  const [token, setToken] = useState<string>();
  const [hasError, setHasError] = useState(false);

  function handleError() {
    cancel();
    setHasError(true);
  }

  if (process.env.NODE_ENV !== "production" || !siteKey || token) return children(token);

  if (hasError) {
    return <ErrorScreen message="We couldn't check that you're human." onRetry={() => setHasError(false)} />;
  }

  return (
    <LoadingScreen label="Checking you're human">
      <Turnstile siteKey={siteKey} onToken={setToken} onError={handleError} onNeedsVisitor={cancel} />
    </LoadingScreen>
  );
}
