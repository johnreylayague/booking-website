/**
 * Staff chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)`.
 */
export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      {/* TODO: replace with a staff sidebar once the staff UI is built */}
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
