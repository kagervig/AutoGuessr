"use client";
// The frame around every admin page: title bar, grouped sidebar and to-do counts.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X } from "lucide-react";
import { AdminContext, type NavigationBlocker } from "./AdminContext";
import { ADMIN_GROUPS, findAdminPage, getAdminPath, type TodoCounts } from "./admin-pages";

const SIDEBAR_ID = "admin-sidebar";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [counts, setCounts] = useState<TodoCounts>({});
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const blockerRef = useRef<NavigationBlocker | null>(null);

  const refreshTodoCounts = useCallback(() => {
    fetch("/api/admin/todo-counts")
      .then((r) => {
        if (!r.ok) throw new Error(`Server returned ${r.status}`);
        return r.json();
      })
      .then(setCounts)
      // No number is better than a wrong one.
      .catch(() => setCounts({}));
  }, []);

  const setNavigationBlocker = useCallback((blocker: NavigationBlocker | null) => {
    blockerRef.current = blocker;
  }, []);

  const context = useMemo(
    () => ({ setNavigationBlocker, refreshTodoCounts }),
    [setNavigationBlocker, refreshTodoCounts],
  );

  useEffect(() => {
    refreshTodoCounts();
  }, [pathname, refreshTodoCounts]);

  function handleLinkClick(e: React.MouseEvent, href: string) {
    const opensElsewhere = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
    if (opensElsewhere) return;
    setIsMenuOpen(false);
    if (!blockerRef.current) return;
    e.preventDefault();
    blockerRef.current(() => router.push(href));
  }

  const title = findAdminPage(pathname.split("/")[2] ?? "")?.label ?? "Admin";

  return (
    <AdminContext.Provider value={context}>
      <div className="flex h-dvh flex-col bg-gray-50">
        <header className="flex h-12 shrink-0 items-center gap-3 border-b border-gray-200 bg-white px-4">
          <button
            type="button"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-expanded={isMenuOpen}
            aria-controls={SIDEBAR_ID}
            aria-label={isMenuOpen ? "Close menu" : "Open menu"}
            className="rounded p-1.5 text-gray-600 hover:bg-gray-100 md:hidden"
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <h1 className="text-lg font-semibold text-black">{title}</h1>
          <Link href="/" onClick={(e) => handleLinkClick(e, "/")} className="ml-auto text-sm text-gray-500 hover:text-gray-700">
            ← Game
          </Link>
        </header>

        <div className="flex min-h-0 flex-1">
          <nav
            id={SIDEBAR_ID}
            aria-label="Admin"
            className={`${isMenuOpen ? "block" : "hidden"} fixed inset-x-0 bottom-0 top-12 z-40 overflow-y-auto border-r border-gray-200 bg-white p-3 md:static md:block md:w-52 md:shrink-0`}
          >
            {ADMIN_GROUPS.map((group) => (
              <div key={group.label} className="mb-4">
                <p className="px-3 pb-1 text-xs font-medium text-gray-500">{group.label}</p>
                <ul>
                  {group.pages.map(({ slug, label }) => {
                    const href = getAdminPath(slug);
                    const isCurrent = pathname === href;
                    const count = counts[slug];
                    return (
                      <li key={slug}>
                        <Link
                          href={href}
                          onClick={(e) => handleLinkClick(e, href)}
                          aria-current={isCurrent ? "page" : undefined}
                          className={`flex items-center justify-between rounded-md px-3 py-2 text-sm md:py-1.5 ${
                            isCurrent ? "bg-gray-900 text-white" : "text-gray-700 hover:bg-gray-100"
                          }`}
                        >
                          {label}
                          {!!count && (
                            <span className="rounded-full bg-amber-100 px-2 text-xs font-medium tabular-nums text-amber-800">
                              {count}<span className="sr-only"> waiting</span>
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
          <main className="min-w-0 flex-1 overflow-y-auto">{children}</main>
        </div>
      </div>
    </AdminContext.Provider>
  );
}
