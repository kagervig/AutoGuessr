"use client";
// Changing the name on an account, signing out of it and deleting it.
import { useState } from "react";
import Link from "next/link";
import { UsernameForm } from "./UsernameForm";
import styles from "./Profile.module.css";

export function AccountPanel({ username }: { username: string | null }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function leave(url: string, method: "POST" | "DELETE") {
    setError(null);
    const isDone = await fetch(url, { method }).then((res) => res.ok, () => false);
    // A full load, so nothing on the page still shows the player who has gone.
    if (isDone) window.location.assign("/");
    else setError("That didn't work. Please try again.");
  }

  return (
    <section aria-labelledby="account-title" className={styles.account}>
      <h2 id="account-title" className={styles.heading}>Account</h2>
      {username && <UsernameForm username={username} />}
      <div className={styles.actions}>
        <button type="button" onClick={() => leave("/api/auth/sign-out", "POST")}>Sign out</button>
        {!isConfirming && <button type="button" onClick={() => setIsConfirming(true)}>Delete my account</button>}
        <Link href="/privacy">What we store</Link>
      </div>
      {isConfirming && (
        <div role="group" aria-label="Delete my account" className={styles.confirm}>
          <p>This deletes your cards, level, badges and name. It can&apos;t be undone.</p>
          <div className={styles.actions}>
            <button type="button" className={styles.danger} onClick={() => leave("/api/player", "DELETE")}>Delete everything</button>
            <button type="button" onClick={() => setIsConfirming(false)}>Keep my account</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </section>
  );
}
