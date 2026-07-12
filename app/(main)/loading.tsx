export default function Loading() {
  return (
    <div className="container py-8">
      <div className="mb-8 text-center">
        <h1 className="font-heading text-4xl font-extrabold tracking-tight">
          Find Your Court
        </h1>
        <p className="mt-2 text-muted-foreground">
          Book sports courts online across Metro Manila
        </p>
      </div>

      {/* Stats skeleton */}
      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="rounded-lg border bg-card p-4 text-center animate-pulse">
            <div className="mx-auto size-6 bg-muted rounded" />
            <p className="mt-2 text-2xl font-bold bg-muted h-8 w-16 mx-auto rounded" />
            <p className="text-sm text-muted-foreground bg-muted h-4 w-20 mx-auto rounded mt-1" />
          </div>
        ))}
      </div>

      {/* Courts skeleton */}
      <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="rounded-lg border bg-card overflow-hidden animate-pulse">
            <div className="h-48 bg-muted" />
            <div className="p-4 space-y-2">
              <div className="h-6 bg-muted rounded w-3/4" />
              <div className="h-4 bg-muted rounded w-1/2" />
              <div className="h-4 bg-muted rounded w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
