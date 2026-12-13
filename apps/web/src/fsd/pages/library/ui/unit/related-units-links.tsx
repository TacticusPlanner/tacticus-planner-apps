import { Link } from "react-router"

import { EntityIcon } from "@/shared/ui"

/** A unit page's "More {faction} characters" row: plain links to the faction mates' pages. */
export function RelatedUnitsLinks({
  heading,
  links,
}: {
  heading: string
  links: readonly { to: string; name: string; iconSrc?: string }[]
}) {
  if (links.length === 0) return null

  return (
    <section
      aria-label={heading}
      className="flex flex-col gap-3 px-4 pb-10 md:px-6"
      data-testid="related-units"
    >
      <h2 className="text-base font-semibold">{heading}</h2>
      <ul className="flex flex-wrap gap-2">
        {links.map((link) => (
          <li key={link.to}>
            <Link
              className="inline-flex min-h-9 items-center gap-2 rounded-md border bg-card px-2.5 text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              to={link.to}
            >
              {link.iconSrc ? (
                <EntityIcon size="icon" src={link.iconSrc} alt="" />
              ) : null}
              {link.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
