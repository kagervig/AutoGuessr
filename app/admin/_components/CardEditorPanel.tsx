// Admin panel for designing car cards. The editor is a page of its own in public/admin/card-builder.

export default function CardEditorPanel() {
  // It sits in a frame because its styles and scripts cover a whole page. The path is under /admin so the admin password covers it.
  return (
    <iframe
      src="/admin/card-builder/index.html"
      title="Card editor"
      allow="accelerometer; gyroscope; clipboard-write"
      className="block h-full w-full border-0"
    />
  );
}
