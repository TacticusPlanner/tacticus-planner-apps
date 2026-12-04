## 1. What's new (C1)

- [x] 1.1 Move the updates feed read to `shared/userjot` with id, title, excerpt and publish date, plus a query that reads it at most every 30 minutes without retries
- [x] 1.2 Home card for the newest post under 14 days old, hidden once dismissed or opened on the device
- [x] 1.3 Rename "Changelog" to "What's new", add the search action and update the desktop tour step

## 2. Feedback loop (C4b)

- [x] 2.1 A dot that stays lit after the newest post was opened opens Notifications; a `?changelog=` link counts as opened

## 3. V1 arrivals (A2)

- [x] 3.1 Landing trust point and "Coming from V1?" section for signed-out visitors
- [x] 3.2 "Nothing in V1 changes." on the Import from V1 choice and step

## 4. Checks

- [x] 4.1 Unit tests for the feed, card visibility and dot target; component tests for the card, landing section and search action
- [x] 4.2 Strings in en, de, es and fr
- [ ] 4.3 Manual check on staging: with a reply on a test post after the newest post was opened, the dot opens Notifications
