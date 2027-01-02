"use client";
// Where a player chooses or changes their name.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { USERNAME_HELP, USERNAME_MAX_LENGTH } from "@/app/lib/constants";
import { changeProfile } from "./change-profile";
import styles from "./Profile.module.css";

export function UsernameForm({ username }: { username: string | null }) {
  const router = useRouter();
  const [typed, setTyped] = useState(username ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setIsSaving(true);
    const problem = await changeProfile({ username: typed });
    setError(problem);
    setIsSaving(false);
    if (!problem) router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className={styles.nameForm}>
      <label htmlFor="username">Name</label>
      <div>
        <input
          id="username"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          maxLength={USERNAME_MAX_LENGTH}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby="username-help"
          aria-invalid={error !== null}
        />
        <button type="submit" disabled={isSaving || typed.trim() === (username ?? "")}>{isSaving ? "Saving…" : "Save"}</button>
      </div>
      <p id="username-help">{USERNAME_HELP}. Anyone can see it, so don&apos;t use your real name.</p>
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </form>
  );
}
