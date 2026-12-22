import type { ComponentProps } from "react"
import { createBrowserRouter } from "react-router"
import type { RouterProvider } from "react-router"

import { routes } from "./routes"

export type AppRouter = ComponentProps<typeof RouterProvider>["router"]

/** The router reads the address as soon as it is created, so call this once sign-in is initialized:
 *  that removes what a sign-in came back with and may move the landing page to Home. */
export function createAppRouter(): AppRouter {
  return createBrowserRouter(routes)
}
