"use client";
// Top navigation bar. Inline links on sm+ screens; hamburger menu on mobile.

import Link from "next/link";
import { useState } from "react";
import { Calendar, Flag, GalleryVerticalEnd, Trophy, TrendingUp, Search, Menu, X, CircleUser } from "lucide-react";
import { AvatarIcon } from "@/app/_components/Profile/AvatarIcon";
import { useDeckStatus } from "@/app/_hooks/useDeckStatus";
import { useProfile } from "@/app/_hooks/useProfile";
import { cn } from "@/app/lib/utils";

const DECK_HREF = "/deck";
const PROFILE_HREF = "/profile";
const NAV_ITEMS = [
  { href: DECK_HREF, label: "MY DECK", Icon: GalleryVerticalEnd },
  { href: "/identify", label: "COMMUNITY", Icon: Search },
  { href: "/daily-challenge", label: "DAILY", Icon: Calendar },
  { href: "/scoring", label: "SCORING", Icon: TrendingUp },
  { href: "/leaderboard", label: "LEADERBOARD", Icon: Trophy },
  { href: PROFILE_HREF, label: "PROFILE", Icon: CircleUser },
];

interface Props {
  /** See-through, for a page whose own artwork runs underneath. */
  isClear?: boolean;
  /** Shown at the top of the open phone menu, such as that a match is saved. */
  note?: string;
}

export function Navbar({ isClear = false, note }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const cardCount = useDeckStatus()?.count ?? null;
  const profile = useProfile();
  const level = profile?.progress.level ?? null;

  return (
    <nav
      className={cn(
        "top-0 inset-x-0 z-50",
        isClear ? "absolute" : "fixed border-b border-white/5",
        // Solid behind the open menu, so its links can be read over anything.
        menuOpen && "bg-background",
        !menuOpen && (isClear ? "bg-gradient-to-b from-background via-background/70 to-transparent" : "glass-panel"),
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link href="/" className="flex items-center gap-2 group cursor-pointer">
            <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-black transform -skew-x-12 group-hover:scale-110 transition-transform">
              <Flag className="w-5 h-5 fill-current" />
            </div>
            <span className="font-display font-black text-xl tracking-widest italic text-white group-hover:text-primary transition-colors">
              AUTOGUESSR
            </span>
          </Link>

          <div className="hidden lg:flex items-center gap-6">
            {NAV_ITEMS.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  "text-sm font-semibold tracking-wider hover:text-white transition-colors flex items-center gap-2",
                  isClear ? "text-white" : "text-muted-foreground",
                )}
              >
                {href === PROFILE_HREF && profile ? (
                  <span className="size-6"><AvatarIcon id={profile.avatarId} /></span>
                ) : (
                  <Icon className="w-4 h-4" />
                )}
                <span>{label}</span>
                {href === DECK_HREF && <CardCount count={cardCount} />}
                {href === PROFILE_HREF && <Level level={level} />}
              </Link>
            ))}
          </div>

          <Link
            href={DECK_HREF}
            aria-label={cardCount === null ? "My deck" : `My deck, ${cardCount} cards`}
            className="lg:hidden ml-auto mr-1 h-12 px-2 flex items-center gap-1.5 text-white"
          >
            <GalleryVerticalEnd className="w-5 h-5" />
            <CardCount count={cardCount} />
          </Link>
          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen((prev) => !prev)}
            className={cn("lg:hidden p-2.5 -mr-2.5 hover:text-white transition-colors", isClear ? "text-white" : "text-muted-foreground")}
          >
            {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {menuOpen && (
          <div id="mobile-nav" className="lg:hidden pb-4 flex flex-col gap-1">
            {note && <p className="px-3 py-3 rounded-md bg-white/10 text-white font-semibold">{note}</p>}
            {NAV_ITEMS.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMenuOpen(false)}
                className="text-sm font-semibold tracking-wider text-muted-foreground hover:text-white hover:bg-white/5 transition-colors flex items-center gap-3 px-3 py-3 rounded-md"
              >
                {href === PROFILE_HREF && profile ? (
                  <span className="size-6"><AvatarIcon id={profile.avatarId} /></span>
                ) : (
                  <Icon className="w-4 h-4" />
                )}
                <span>{label}</span>
                {href === DECK_HREF && <CardCount count={cardCount} />}
                {href === PROFILE_HREF && <Level level={level} />}
              </Link>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}

function Level({ level }: { level: number | null }) {
  return <span className={cn("min-w-14 text-gold tabular-nums", level === null && "invisible")}>Level {level ?? 1}</span>;
}

/** Keeps its width while the count loads, so the links beside it don't move. */
function CardCount({ count }: { count: number | null }) {
  return (
    <span className={cn("min-w-7 px-2 rounded-full bg-gold text-gold-foreground text-sm font-bold text-center tabular-nums", count === null && "invisible")}>
      {count ?? 0}
    </span>
  );
}
