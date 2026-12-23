import { Skeleton } from "@workspace/ui/components/skeleton"

/** The list while it loads: a section heading, an open event with its rows, then closed ones. */
export function OffersSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col gap-3"
      data-testid="library-offers-loading"
    >
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-7 w-28" />
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-3">
        <SkeletonHeading />
        {[0, 1, 2].map((row) => (
          <Skeleton className="h-32 w-full rounded-lg sm:h-24" key={row} />
        ))}
      </div>
      {[0, 1, 2].map((group) => (
        <div className="rounded-xl border bg-card p-3" key={group}>
          <SkeletonHeading />
        </div>
      ))}
    </div>
  )
}

const SkeletonHeading = () => (
  <div className="flex min-h-11 items-center gap-3">
    <Skeleton className="size-portrait-sm shrink-0 rounded-full" />
    <div className="flex flex-1 flex-col gap-2">
      <Skeleton className="h-5 w-48 max-w-full" />
      <Skeleton className="h-4 w-64 max-w-full" />
    </div>
  </div>
)
