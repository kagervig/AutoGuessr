"use client";
// The profile page. Anyone can see their own level and badges, and signing in keeps them.
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Share2 } from "lucide-react";
import { Navbar } from "@/app/components/layout/Navbar";
import { useShare } from "@/app/_hooks/useShare";
import type { EarnedBadge } from "@/app/lib/badges";
import type { Profile } from "@/app/lib/profile";
import type { Streaks } from "@/app/lib/streaks";
import { AccountPanel } from "./AccountPanel";
import { AvatarPicker } from "./AvatarPicker";
import { BadgeGrid } from "./BadgeGrid";
import { CoverPicker } from "./CoverPicker";
import { LicenceCard } from "./LicenceCard";
import { SignInLink } from "./SignInLink";
import { UsernameForm } from "./UsernameForm";
import { changeProfile } from "./change-profile";
import styles from "./Profile.module.css";

interface Props {
  profile: Profile;
  badges: EarnedBadge[];
  streaks: Streaks;
  /** How a sign-in went, when it didn't work. */
  note: string | null;
}

export function ProfileScreen({ profile, badges, streaks, note }: Props) {
  const router = useRouter();
  const { isCopied, error: shareError, share } = useShare();
  const [lookError, setLookError] = useState<string | null>(null);
  const { isSignedIn, canSignIn, username, progress, coverId, avatarId } = profile;
  const needsName = isSignedIn && !username;

  async function handleLook(change: Parameters<typeof changeProfile>[0]) {
    const problem = await changeProfile(change);
    setLookError(problem);
    if (!problem) router.refresh();
  }

  return (
    <div className={styles.page}>
      <Navbar />
      <main className={styles.profile}>
        <h1 className="sr-only">Your profile</h1>
        {note && <p role="alert" className={styles.note}>{note}</p>}
        {needsName && (
          <section className={styles.welcome}>
            <h2 className={styles.heading}>Choose a name</h2>
            <p>It goes on your licence, and beside any score you save to the leaderboard.</p>
            <UsernameForm username={null} />
          </section>
        )}
        <LicenceCard username={username} avatarId={avatarId} progress={progress}>
          <p className={styles.streak}>
            <b>{streaks.current}</b> {streaks.current === 1 ? "daily" : "dailies"} in a row
            {streaks.best > streaks.current && <> · best {streaks.best}</>}
          </p>
          <button
            type="button"
            className={styles.share}
            onClick={() => share(`I'm a level ${progress.level} ${progress.rank} driver on Autoguessr.`, window.location.origin)}
          >
            <Share2 aria-hidden="true" /> {isCopied ? "Link copied" : "Share"}
          </button>
        </LicenceCard>
        {shareError && <p role="alert" className={styles.note}>{shareError}</p>}
        {!isSignedIn && canSignIn && (
          <section className={styles.save}>
            <h2 className={styles.heading}>Keep your deck</h2>
            <p>Your cards, level and badges live in this browser. Sign in to keep them, and to use them on your other devices.</p>
            <SignInLink returnTo="/profile" />
            <p className={styles.small}>We never see your email, name or password. <Link href="/privacy">What we store</Link></p>
          </section>
        )}
        <BadgeGrid earned={badges} />
        <AvatarPicker
          level={progress.level}
          badges={badges}
          avatarId={avatarId}
          canChoose={isSignedIn}
          onChoose={(next) => handleLook({ avatarId: next })}
        />
        <CoverPicker
          level={progress.level}
          coverId={coverId}
          canChoose={isSignedIn}
          onChoose={(next) => handleLook({ coverId: next })}
        />
        {lookError && <p role="alert" className={styles.note}>{lookError}</p>}
        {isSignedIn && <AccountPanel username={username} />}
      </main>
    </div>
  );
}
