// The admin panel's pages, in the groups the sidebar shows them in.

export const ADMIN_GROUPS = [
  {
    label: "To do",
    pages: [
      { slug: "review-queue", label: "Review queue" },
      { slug: "player-reports", label: "Player reports" },
      { slug: "crop-review", label: "Crop review" },
    ],
  },
  {
    label: "Photos",
    pages: [
      { slug: "published", label: "Published" },
      { slug: "incoming", label: "Incoming" },
      { slug: "duplicates", label: "Duplicates" },
    ],
  },
  {
    label: "Car data",
    pages: [
      { slug: "makes-models", label: "Makes & models" },
      { slug: "categories", label: "Categories" },
      { slug: "regions", label: "Regions" },
    ],
  },
  {
    label: "Game",
    pages: [
      { slug: "features", label: "Modes & features" },
      { slug: "hardcore-reveals", label: "Hardcore reveals" },
      { slug: "daily-challenge", label: "Daily Challenge" },
      { slug: "car-of-the-day", label: "Car of the Day" },
      { slug: "card-editor", label: "Card editor" },
    ],
  },
  {
    label: "Insights",
    pages: [
      { slug: "photo-performance", label: "Photo performance" },
      { slug: "library-health", label: "Library health" },
    ],
  },
] as const;

export type AdminPage = (typeof ADMIN_GROUPS)[number]["pages"][number];
export type AdminPageSlug = AdminPage["slug"];

/** How many items are waiting on each page that has a queue. */
export type TodoCounts = Partial<Record<AdminPageSlug, number>>;

export function getAdminPath(slug: AdminPageSlug): string {
  return `/admin/${slug}`;
}

export function findAdminPage(slug: string): AdminPage | undefined {
  return ADMIN_GROUPS.flatMap((group): readonly AdminPage[] => group.pages).find((page) => page.slug === slug);
}
