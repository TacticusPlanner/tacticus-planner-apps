## 1. Shared logic

- [x] 1.1 Move the farming-days estimator to `features/upgrade-farming`; LE wizard imports it from there
- [x] 1.2 Pure quest planner with a rank override; `useQuestPlan` uses it and exposes rank-ups

## 2. No-input features

- [x] 2.1 "What can I clear?" card (`questReadiness`)
- [x] 2.2 Rank-up prep list (`questRankUps`, `useQuestPrep`) with farming days, deadline, Add / Open goal
- [x] 2.3 Header payoff row with breakdown hint
- [x] 2.4 Goal drops above the battle list
- [x] 2.5 Upcoming quests strip; Home and calendar quest links open that quest

## 3. Manual tracking

- [x] 3.1 Tracking section at the end: notice while live (dismissable per device), summary, attempts, bundle, score table
- [x] 3.2 Battle detail loses its score inputs; ScoreEntry removed

## 4. Copy, analytics, tests

- [x] 4.1 en/de/es/fr copy; tour steps for readiness, prep and tracking
- [x] 4.2 `quest_goal_opened` source and unit; battle sources prep and scores
- [x] 4.3 Tests: rank-ups, readiness, prep hook helpers, prep list, page sections
