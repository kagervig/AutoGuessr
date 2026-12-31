// An avatar with space always kept for a member's gold ring, so nothing shifts when memberships arrive.
// Guests and unnamed players, who have no avatar, show their initials instead.
import type { AvatarId } from "@/app/lib/avatars";
import { cn } from "@/app/lib/utils";
import { AvatarIcon } from "./AvatarIcon";
import styles from "./PlayerAvatar.module.css";

interface Props {
  avatarId: AvatarId | null;
  /** Shown as initials when there is no avatar. */
  name: string;
  /** False for everyone until memberships exist; the ring's space is kept either way. */
  hasRing?: boolean;
  className?: string;
}

export function PlayerAvatar({ avatarId, name, hasRing = false, className }: Props) {
  return (
    <span className={cn(styles.wrap, className)} data-ring={hasRing || undefined}>
      <span className={styles.inner}>
        {avatarId ? <AvatarIcon id={avatarId} /> : <span className={styles.initials}>{name}</span>}
      </span>
    </span>
  );
}
