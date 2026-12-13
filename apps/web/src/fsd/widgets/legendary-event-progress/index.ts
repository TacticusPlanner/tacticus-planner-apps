// An event's synced progress at a glance, shared by Home's Legendary Event card and the All events
// cards: the unit's shards toward its next star and each lane's points or cleared objectives.
// Copy is in the `legendaryEvents` namespace (`progressSummary.*`).
export {
  summarizeLegendaryEventProgress,
  type LegendaryEventProgressSummary,
} from "./model/legendary-event-progress-summary"
export {
  LegendaryEventLaneColumns,
  LegendaryEventLanes,
  LegendaryEventShardsProgress,
} from "./ui/legendary-event-progress"
