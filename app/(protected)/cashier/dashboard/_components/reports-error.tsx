interface ReportsErrorProps {
  message: string;
}

export function ReportsError({ message }: ReportsErrorProps) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 rounded-lg border border-dashed p-12 text-center">
      <p className="text-sm font-medium">{message}</p>
      <p className="text-sm text-muted-foreground">
        Refresh the page, or pick a different date range.
      </p>
    </div>
  );
}
