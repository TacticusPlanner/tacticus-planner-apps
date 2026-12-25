import { RouterProvider } from "react-router"
import { Toaster } from "@workspace/ui/components/sonner"

import { useTheme } from "@/shared/theme"
import type { AppRouter } from "./routes/app-router"

export function App({ router }: { router: AppRouter }) {
  const { theme } = useTheme()

  return (
    <>
      <RouterProvider router={router} />
      <Toaster theme={theme} />
    </>
  )
}
