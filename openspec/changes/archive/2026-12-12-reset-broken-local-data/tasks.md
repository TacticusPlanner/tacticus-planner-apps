## 1. Reset

- [x] 1.1 Close and delete both databases with a bounded wait, reporting a blocker instead of hanging; leave Web Storage alone
- [x] 1.2 Reset local data with a confirm in `LocalReadFailure`, with the blocked and stuck states
- [x] 1.3 Retry and Reset local data on Home's raids, Legendary Event, Upcoming events and Events calendar error states while a local read is failing

## 2. Events

- [x] 2.1 Track failing local reads from the query cache; declare `local_read_failed` (batched, once per read per page load, capped) and `local_data_reset`

## 3. Tests

- [x] 3.1 Reset module: deletes both databases, survives a blocked delete, times out, keeps auth storage
- [x] 3.2 Failure tracking: batching, once per read, cap, queue before identification
- [x] 3.3 `LocalReadFailure` shows the reset and runs it only after confirming; Home card recovery
