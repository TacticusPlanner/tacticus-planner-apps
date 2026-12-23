import type { ReactNode } from "react"
import { MemoryRouter, Outlet, Route, Routes } from "react-router"

import {
  AUTOMATIC_FILTER,
  raidAccessFlags,
} from "@/entities/guild-raid/performance"
import type { GuildRaidAccess } from "@/entities/guild-raid/performance"

const VIEW = {
  season: "latest",
  filter: AUTOMATIC_FILTER,
  hits: { players: [], targets: [], units: [], from: null, until: null },
  player: null,
  excluded: [],
}

/** For tests: one page inside a stand-in for the layout, which hands it `context` at the caller's level. */
export function RaidPageHarness({
  access,
  children,
  context = {},
}: {
  access: GuildRaidAccess
  children: ReactNode
  context?: Record<string, unknown>
}) {
  return (
    <MemoryRouter initialEntries={["/guild/raid/page"]}>
      <Routes>
        <Route
          element={
            <Outlet
              context={{
                view: VIEW,
                setView: () => {},
                base: AUTOMATIC_FILTER,
                flags: raidAccessFlags(access),
                locale: "en",
                ...context,
              }}
            />
          }
        >
          <Route element={children} path="/guild/raid/page" />
        </Route>
        <Route element={null} path="*" />
      </Routes>
    </MemoryRouter>
  )
}
