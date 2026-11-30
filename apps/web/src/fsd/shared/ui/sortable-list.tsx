import { useMemo, useRef } from "react"
import type { CSSProperties, ReactNode } from "react"
import { useTranslation } from "react-i18next"
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import type {
  Announcements,
  DragEndEvent,
  UniqueIdentifier,
} from "@dnd-kit/core"
import {
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"

type SortableReturn = ReturnType<typeof useSortable>

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** `vertical` for a single column (table rows, a card list); `grid` for a wrapping multi-column grid,
 *  where a move previews across rows in reading order. */
export type SortableListStrategy = "vertical" | "grid"

const STRATEGIES = {
  vertical: verticalListSortingStrategy,
  grid: rectSortingStrategy,
} as const

/** Drag-activator props an item's own grip handle spreads onto itself. */
type DragHandleProps = {
  ref: SortableReturn["setActivatorNodeRef"]
  attributes: SortableReturn["attributes"]
  listeners: SortableReturn["listeners"]
}

export type SortableRenderProps = {
  /** Apply directly to the item's own root DOM element (a `<TableRow>`, an `<li>`, ...) — this
   *  component never wraps items in a div of its own, since a table row can't be wrapped in one
   *  without breaking table semantics. */
  setNodeRef: (element: HTMLElement | null) => void
  style: CSSProperties
  dragHandle: DragHandleProps
  isDragging: boolean
}

function SortableItem<T>({
  item,
  getId,
  renderItem,
}: {
  item: T
  getId: (item: T) => string
  renderItem: (item: T, sortable: SortableRenderProps) => ReactNode
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: getId(item) })

  // Stable while this item's drag wiring is unchanged, so a memoized row body that only takes the
  // handle is not re-rendered by drag-state changes elsewhere in the list.
  const dragHandle = useMemo(
    () => ({ ref: setActivatorNodeRef, attributes, listeners }),
    [setActivatorNodeRef, attributes, listeners]
  )

  return renderItem(item, {
    setNodeRef,
    // Translate only: the grid strategy also returns a scale, which would stretch a card moving
    // into a row of another height. With reduced motion, items jump instead of sliding.
    style: {
      transform: CSS.Translate.toString(transform),
      transition: prefersReducedMotion() ? undefined : transition,
    },
    dragHandle,
    isDragging,
  })
}

/**
 * Item-agnostic drag reorder (mouse, touch, keyboard) via `@dnd-kit` — ported from
 * `tacticusplanner`'s `sortable-list.tsx` pattern, adapted to apply the sortable ref/style directly
 * onto each item's own root element (via `renderItem`) rather than wrapping it in a div, since a
 * desktop `<TableRow>` can't be wrapped without breaking table semantics the way a mobile `<li>`
 * could be. No `DragOverlay` — the transform-based in-place drag is enough here; add one later if a
 * floating drag preview is wanted.
 */
export function SortableList<T>({
  items,
  getId,
  onReorder,
  renderItem,
  getLabel,
  disabled = false,
  strategy = "vertical",
  pressToDrag = false,
  accessibilityContainer,
}: {
  items: T[]
  getId: (item: T) => string
  /** The item's visible name, for the screen-reader reorder announcements. */
  getLabel: (id: string) => string
  onReorder: (orderedIds: string[], movedId: string) => void
  renderItem: (item: T, sortable: SortableRenderProps) => ReactNode
  /** While true, drags are ignored (design.md: the drag surface is disabled while a reorder mutation
   *  from a previous drop is still in flight, closing the race a stale second drag could otherwise
   *  cause). */
  disabled?: boolean
  /** How items shift while dragging; the committed `onReorder` order is the same either way. */
  strategy?: SortableListStrategy
  /** For an item that is its own drag surface (the whole card, not a grip): a touch drag starts only
   *  after a short press and hold, so a swipe across the items still scrolls the page. A mouse drag
   *  still starts on movement. */
  pressToDrag?: boolean
  /** Where the screen-reader instructions and live region render. Leave unset to render them next
   *  to the items; pass `document.body` where an element there would break the markup, such as a
   *  `<tbody>` (not inside a modal dialog, which hides the rest of the page from screen readers). */
  accessibilityContainer?: Element
}) {
  const pointer = useSensor(PointerSensor, {
    activationConstraint: { distance: 8 },
  })
  const mouse = useSensor(MouseSensor, {
    activationConstraint: { distance: 8 },
  })
  const touch = useSensor(TouchSensor, {
    activationConstraint: { delay: 200, tolerance: 8 },
  })
  const keyboard = useSensor(KeyboardSensor, {
    coordinateGetter: sortableKeyboardCoordinates,
  })
  // Always three slots (nulls are dropped), so the sensor list keeps one shape across renders.
  const sensors = useSensors(
    pressToDrag ? mouse : pointer,
    pressToDrag ? touch : null,
    keyboard
  )
  const ids = items.map(getId)
  const { t } = useTranslation("common")

  const describe = (id: UniqueIdentifier, at: UniqueIdentifier = id) => ({
    name: getLabel(String(id)),
    position: ids.indexOf(String(at)) + 1,
    total: ids.length,
  })
  // dnd-kit reports the picked-up item as "over" itself right after pick-up; skipping a repeat of
  // the last position keeps that from overwriting the pick-up announcement.
  const lastOverId = useRef<UniqueIdentifier>(undefined)
  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      lastOverId.current = active.id
      return t("reorder.pickedUp", describe(active.id))
    },
    onDragOver: ({ active, over }) => {
      if (!over || over.id === lastOverId.current) return undefined
      lastOverId.current = over.id
      return t("reorder.movedOver", describe(active.id, over.id))
    },
    onDragEnd: ({ active, over }) =>
      over
        ? t("reorder.dropped", describe(active.id, over.id))
        : t("reorder.cancelled", describe(active.id)),
    onDragCancel: ({ active }) => t("reorder.cancelled", describe(active.id)),
  }

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (disabled || !over || active.id === over.id) return
    const from = ids.indexOf(active.id as string)
    const to = ids.indexOf(over.id as string)
    if (from < 0 || to < 0) return
    const reordered = [...ids]
    const [movedId] = reordered.splice(from, 1)
    if (!movedId) return
    reordered.splice(to, 0, movedId)
    onReorder(reordered, movedId)
  }

  return (
    <DndContext
      accessibility={{
        announcements,
        container: accessibilityContainer,
        screenReaderInstructions: { draggable: t("reorder.instructions") },
      }}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      sensors={sensors}
    >
      <SortableContext items={ids} strategy={STRATEGIES[strategy]}>
        {items.map((item) => (
          <SortableItem
            getId={getId}
            item={item}
            key={getId(item)}
            renderItem={renderItem}
          />
        ))}
      </SortableContext>
    </DndContext>
  )
}
