'use client';

interface EmptyNoteProps {
  children: React.ReactNode;
}

export function EmptyNote({ children }: EmptyNoteProps) {
  return (
    <div className="flex h-32 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
      {children}
    </div>
  );
}
