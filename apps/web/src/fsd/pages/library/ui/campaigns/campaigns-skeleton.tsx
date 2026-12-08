import { Skeleton } from "@workspace/ui/components/skeleton"

/**
 * The Campaigns page while the catalog loads, in the shape it will take (ui-style-guide rule 11):
 * a grid of campaign cards for the list, a header and battle rows for one campaign. A live region
 * named by `label`.
 */
export function CampaignsSkeleton({
  label,
  detail,
}: {
  label: string
  detail: boolean
}) {
  return (
    <div
      aria-label={label}
      className="flex flex-col gap-6"
      data-testid="campaigns-library-loading"
      role="status"
    >
      {detail ? (
        <>
          <Skeleton className="h-16 w-full rounded-lg" />
          <div className="flex flex-col gap-2">
            {SLOTS.map((slot) => (
              <Skeleton className="h-16 w-full rounded-lg" key={slot} />
            ))}
          </div>
        </>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {SLOTS.map((slot) => (
            <Skeleton className="h-20 rounded-lg" key={slot} />
          ))}
        </div>
      )}
    </div>
  )
}

const SLOTS = Array.from({ length: 8 }, (_, index) => index)
