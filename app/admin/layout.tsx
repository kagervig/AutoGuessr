// Wraps every admin page in the sidebar.
import { AdminShell } from "./_components/AdminShell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
