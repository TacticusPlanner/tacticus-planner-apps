## MODIFIED Requirements

### Requirement: Desktop, tablet and phone layouts differ

The page SHALL have three forms. On desktop (≥ 1024px) the Shop · Milestones · Missions tabs and their content SHALL sit on the left and a side column with the shopping list and Coverage SHALL stay visible beside them while the day changes. On tablet (768–1023px) the tabs and slot cards SHALL use the full width, and a sticky bottom button "Shopping list · {list total} total · {n} to review" SHALL open the shopping list and Coverage in a drawer from the right. On phone (< 768px) the page SHALL have three tabs — Shop, Shopping list (the shopping list and Coverage, with a badge counting Needs review entries; the same name the desktop side column and tablet drawer use) and Rewards (milestones, progress chests and missions) — and on Shop a sticky bottom bar "List total {n}" with "{n} to review" that opens Shopping list. The list total is Bought + Still to buy, the number the Budget block spends; when every week of the event has an estimated income, the button and the bar also show how much of the free income is left after it ("≈ 650 left of free income"), or how far over it the list goes, highlighted. When the list fits the event's free income but goes over what is earned by the end of the current or a later week, they SHALL name the first such week instead ("≈ 50 over free income in week 1"), highlighted. The tab's URL value stays `plan`. Once the event has ended, the bar and the tablet button SHALL lead with what is left to review and SHALL be hidden when nothing is. `?tab=` SHALL accept `shop`, `milestones`, `missions`, `plan` and `rewards`; a value that the current form lacks SHALL map to its nearest tab (`plan` → `shop` on desktop and tablet; `milestones` and `missions` → `rewards` on phone; `rewards` → `milestones` on desktop and tablet). There SHALL be no cards/rows display switch.

#### Scenario: Desktop side column

- **WHEN** the viewport is 1280px and the Shop tab is open
- **THEN** the shopping list and Coverage are visible next to the slot cards

#### Scenario: Tablet drawer

- **WHEN** the viewport is 900px and the user activates the "Shopping list" button
- **THEN** a drawer opens from the right with the shopping list and Coverage, and closing it returns focus to the button

#### Scenario: Phone Shopping list tab

- **WHEN** the viewport is 390px and the user opens `?tab=plan`
- **THEN** the shopping list and Coverage fill the page, and the Shopping list tab shows a badge with the number of Needs review entries

#### Scenario: The phone bar names an overspent week

- **WHEN** the viewport is 390px, the event is in week 1, its two weeks each estimate 750 free, and the list has 800 in week 1 and 300 in week 2
- **THEN** the bar shows "List total 1,100" and "≈ 50 over free income in week 1", highlighted, not "≈ 400 left of free income"
