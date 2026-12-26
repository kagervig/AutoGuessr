// Sends /admin to the first page that needs attention.
import { redirect } from "next/navigation";
import { getAdminPath } from "./_components/admin-pages";

export default function AdminIndexPage() {
  redirect(getAdminPath("review-queue"));
}
