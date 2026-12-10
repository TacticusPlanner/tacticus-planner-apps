## 1. Rail

- [x] 1.1 Shared `NavRailItem` (pill + label + tooltip) and `NavTooltipBody` in `shared/ui`.
- [x] 1.2 `DesktopRail` replaces the shadcn sidebar: Tour, New goal, Sync, then sections; no toggle; Ctrl/⌘G kept.
- [x] 1.3 Sync button renders as a rail item with its status colour, countdown fill and stale mark; shortcut in tooltip and `aria-keyshortcuts`.
- [x] 1.4 Drop the rail's stored state from `useDesktopMenuState` and the shell props.

## 2. Section menu

- [x] 2.1 Child and collapse-row tooltips use `NavTooltipBody`; Ctrl/⌘B hint moves into the collapse row's tooltip.
- [x] 2.2 `SectionPageSwitcher`: the collapsed header breadcrumb's section name opens a dropdown of the section's pages.

## 3. Copy and tests

- [x] 3.1 `nav.newGoal`, `nav.createGoalDescription`, `nav.tour`, `nav.tourDescription`, `nav.collapseSectionDescription` and updated tour copy in en/de/fr/es.
- [x] 3.2 Tests: rail labels and no toggle, tooltips, page list navigation, menu state hook, live dot on the rail, sync button.
