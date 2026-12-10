import { usePerformanceContext } from "../../model/performance-context"

/** Opens a player's view from a bar or a breakdown row, at the top of the page. */
export function useOpenPlayer() {
  const { setView } = usePerformanceContext()
  return (playerId: string) => {
    setView({ player: playerId })
    window.scrollTo({ top: 0 })
  }
}
