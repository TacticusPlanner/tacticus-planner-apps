# Repository Guidelines

## Project Structure & Module Organization

This repository is a pnpm/Turbo monorepo for a Vite React app with shared UI
and domain packages. New app code goes into Feature-Sliced Design (FSD) layers
under `apps/web/src/fsd` — see the `feature-sliced-design` skill before adding
files there.

- `apps/web`: the runnable React/Vite application. Source lives in
  `apps/web/src`, with `main.tsx`, the FSD tree (`src/fsd/`), and
  app-level config. Translations live in `apps/web/public/locales`.
- `packages/ui`: shared shadcn/Radix UI package exported as `@workspace/ui`.
  Components live in `packages/ui/src/components`, hooks in `src/hooks`,
  utilities in `src/lib`, and global Tailwind styles in `src/styles/globals.css`.
- `packages/game-catalog`: client for the server-side game catalog data
  (characters, MoWs, equipment, etc.) synced from `tacticus-planner-api`.
- `packages/game-domain`: shared game domain types/logic (rarity, ranks,
  progression rules) used across the app and `game-catalog`.
- `packages/player-data`: player-specific data models and persistence
  (IndexedDB/Dexie-backed storage).
- `packages/manifest-sync`: shared manifest-driven download loop (changed items,
  progress, removals) used by `game-catalog` and `player-data` sync.
- `.agents/skills` (canonical) / `.claude/skills` (generated mirror, kept in
  sync manually or via `skills-lock.json`): local agent skill docs — FSD,
  shadcn, naming conventions, UI sizing, i18n, tanstack-query, vitest, joyride tours,
  `review-guidelines` (what a code review checks here) and `vulnerabilities-scan`
  (pnpm audit + fix process for this repo).
  Read the relevant skill before touching an area it covers. The V1→V2 page
  migration workflow (`tp-reimplement-v1-page`) lives in the `tacticus-planner-dev`
  orchestration workspace instead, since it spans this repo, `tacticusplanner`,
  and `tacticus-planner-docs`.
- `.design-sync`: generated shadcn/ui component reference docs and previews
  under `.design-sync/docs` and `.design-sync/previews` — do not hand-edit;
  regenerated from the design system.
- Root files such as `turbo.json`, `pnpm-workspace.yaml`, `tsconfig.json`,
  `lefthook.yml`, and `.prettierrc` configure the workspace.

## Build, Test, and Development Commands

Use pnpm from the repository root.

- `pnpm install`: install workspace dependencies.
- `pnpm dev`: run Turbo development tasks, including the Vite dev server for `apps/web`.
- `pnpm dev:web`: run the web app in Aspire-integrated mode (used when the app
  is started from `tacticus-planner-api`'s Aspire AppHost; see that repo).
- `pnpm build` / `build:staging` / `build:production`: type-check and build
  packages/apps through Turbo for the given environment.
- `pnpm lint`: run ESLint + knip across configured workspace packages. ESLint
  caches results in each package's `node_modules/.cache/eslint/`, so repeat runs
  re-lint only changed files; delete that folder for a full run.
- `pnpm --filter web bundle:budget`: check the startup-JS budget after a build.
  Baselines live in `apps/web/bundle-budget.json`; growth within the headroom
  warns, more fails. Use `--update` only for growth you mean to keep.
- `pnpm lint:fsd`: run `steiger` to check Feature-Sliced Design boundary rules
  under `apps/web/src/fsd`.
- `pnpm typecheck`: run TypeScript checks without emitting files.
- `pnpm format`: run Prettier formatting for TypeScript and TSX files.
- `pnpm test` / `pnpm test:run` / `pnpm test:coverage`: run the Vitest suite
  (watch / single-run / with coverage) across the workspace. Filter to one
  package with `pnpm --filter web test:run` or run a single file with
  `pnpm --filter web exec vitest run path/to/file.test.tsx`.
- `pnpm --filter web preview`: preview the built Vite app.
- `pnpm precommit`: run the lefthook pre-commit checks manually (format +
  lint on staged files).

### API types

API request/response types are generated from `tacticus-planner-api`'s OpenAPI
document. Never hand-write a wire type; alias the generated schema instead.

- `apps/web/openapi/api.json` is the committed copy of the document.
  `apps/web/openapi/api.ref` records the API commit it came from.
  `apps/web/src/fsd/shared/api/schema.d.ts` holds the generated types.
- `pnpm --filter web api:pull --local` copies the document from the sibling
  workspace checkout and sets the pin to `local`. Use it while pairing with an
  API branch.
- `pnpm --filter web api:pull <sha|branch>` downloads that API commit's document
  and pins it, resolving a branch to its head SHA. Run it with the API PR's
  merge SHA before merging: CI rejects a `local` pin and a stale `schema.d.ts`.
- `pnpm --filter web api:types` regenerates `schema.d.ts` from the committed
  copy, offline.

### Game data from the datamine

Generated game text (`apps/web/public/locales`) and images
(`apps/web/public/game_catalog`) come from one commit of the private
`TacticusPlanner/tacticus-planner-data-mines` repo. Only the generated output is
committed; the raw files are fetched into a gitignored cache.

- `apps/web/datamine/REF` records the pin: a data-mines release tag and its
  full SHA (the SHA is what counts; a forced datamine re-run moves the tag).
- `apps/web/datamine/files.txt` lists the data-mines paths the generators read
  (a trailing `/` takes a whole folder). List a path only when a generator
  reads it.
- `pnpm --filter web datamine:pull <tag|sha>` pins that commit and fetches the
  listed paths into `apps/web/node_modules/.cache/datamine` using your own git
  credentials. Keep it on the same tag as the API's `Data/datamine/REF`.
- `pnpm --filter web datamine:pull --local [dir]` copies from a data-mines
  checkout (default: the sibling workspace checkout) and sets the pin to
  `local`; CI rejects a `local` pin.
- Game sprites live in `apps/web/public/game_catalog/datamines/`, copied byte
  for byte from data-mines `sprites-webp/` at the same relative path and name
  (never renamed or re-encoded). `apps/web/datamine/sprites.txt` lists them;
  `pnpm --filter web datamine:sprites` copies exactly that list (and deletes
  anything else there), and CI checks the folder matches it. Icon helpers build
  these URLs with `datamineAssetUrl()` from `@workspace/game-catalog`.
- Images the game ships no file for (battle maps, rarity markers, the Extremis
  and Onslaught campaign icons, a few "?" icons) live in
  `apps/web/public/game_catalog/curated/`, reached with `curatedAssetUrl()`.
  Nothing else goes directly under `game_catalog/`; CI checks that too. An icon
  the game draws from stacked sprites (an ability badge) is a `LayeredIcon` of
  datamine sprites, which `EntityIcon` stacks; never commit a combined image.
- Generators call `ensureDatamine()` from `apps/web/scripts/datamine.mjs`,
  which re-fetches when the pin or the list changed (`pnpm --filter web
datamine:sync` does the same by hand).
- Datamine generators, re-run from `apps/web` after each pull and commit their
  output: `node scripts/generate-ability-text-i18n.mjs` (`npcAbilityText`),
  `node scripts/generate-raid-boss-i18n.mjs` (`raidBoss*`) and
  `node scripts/generate-game-names-i18n.mjs` (`upgrades`, `abilities`,
  `equipmentItems`, `characters`, `mows`, `traits`, `factions`,
  `mythicQuestTasks`; overrides in `apps/web/datamine/curated-names.json`), then
  last, since it reads what those three wrote,
  `node scripts/generate-game-keywords-i18n.mjs` (`gameKeywords`).

## Coding Style & Naming Conventions

Use TypeScript and React function components. Follow the existing 2-space indentation, no semicolons, double quotes, LF line endings, and 80-column print width from `.prettierrc`. Prettier includes `prettier-plugin-tailwindcss`, so prefer letting formatting sort Tailwind classes.

Name React components in `PascalCase`, hooks as `useThing`, and utility files with short descriptive names such as `utils.ts`. Import shared UI through exports like `@workspace/ui/components/button` rather than reaching into package internals.

Data that crosses a boundary (network, IndexedDB, UI) follows the
Dto / StorageModel / domain / ViewModel naming tiers — see the
`naming-conventions` skill before naming a new boundary type or mapper.

### Where logic lives in a slice

In a slice (`entities`, `features`, `widgets`, `pages`), `ui/` holds the
components (`.tsx`) and only the `.ts` files that serve rendering:

- React contexts and route outlet contexts for its components
  (`*-context.ts`, `*-outlet.ts`).
- DOM and interaction hooks: focus, scrolling, portals, keyboard and drag
  (`use-roving-grid.ts`, `use-drag-scroll.ts`, `use-lane-jump.ts`).
- Class-name, icon and test-id maps (`day-state-style.ts`,
  `rationale-icon.ts`, `hse-team-test-id.ts`).
- Tour steps (`*.tutorial.ts`) and test fixtures.

Everything that works out what to show goes in the slice's `model/`:
view-models (`*.view-model.ts`), `*.model.ts`, data hooks (`use-*.ts` that
read stores, query or compute), copy and label builders, sorting, filtering
and analytics payloads. Keep the `ui/` sub-folder:
`ui/legendary-event/teams/teams.view-model.ts` lives at
`model/legendary-event/teams/teams.view-model.ts`, beside its test. The
`shared` layer has no slices, so `shared/ui` keeps a component's own helpers
next to it.

## UI & Styling

This workspace uses shadcn/ui-style components, Radix primitives, lucide icons, and Tailwind CSS. Add shadcn components with:

```bash
pnpm dlx shadcn@latest add button -c apps/web
```

Generated shared components should land in `packages/ui/src/components`.
`.design-sync/docs` and `.design-sync/previews` hold generated reference docs
and previews for the design system — treat them as read-only output, not
something to hand-edit.

Sizes come from the theme scale only: no arbitrary `text-[…]`, `size-[…px]`,
`h-[…px]`, `rounded-[…px]` or px grid tracks. `text-xs` (12px) is the smallest
text; `text-2xs` (10px) is only for numerals or glyphs on a solid badge over art. Touch
targets are 48px (Material 3), mouse controls 32px. The
`better-tailwindcss/no-restricted-classes` lint rule enforces this — see the
`ui-sizing` skill for the full guideline and what to use instead.

Page layout, toolbars, which control to use for which option, tabs, game
icon sizes (unit portraits, upgrades, equipment, factions…) and UI copy follow
the `ui-style-guide` skill. Read it before adding or changing a page, a
toolbar control, a game icon or a user-facing string.

## Internationalization

User-facing strings go through `react-i18next`; translation resources live in
`apps/web/public/locales`. See the `react-i18next` skill for hook/namespace/
pluralization conventions before adding new strings.

## Testing Guidelines

Tests run on Vitest (`pnpm test`, `pnpm test:run`, `pnpm test:coverage`) and
are colocated with the code they cover, named `Component.test.tsx` or
`utils.test.ts` (see `apps/web/src/fsd/**/*.test.tsx` and
`packages/*/src/**/*.test.ts` for examples). See the `vitest` skill for
mocking, fixtures, and filtering conventions. Add new tests using the same
colocated pattern.

**Pick the extension by environment.** In `apps/web`, `*.test.ts` files run in
node (no jsdom, no DOM setup: much cheaper per file) and `*.test.tsx` files run
in jsdom; other names (`.spec.ts`, `.test.mts`) are not collected. Logic tests
go in `.test.ts`. A `.test.ts` that needs `window`,
`document`, web storage or `renderHook` starts with
`// @vitest-environment jsdom`.

**Node tests share a process.** A `.test.ts` that only calls code and compares
results runs in the `node-shared` Vitest project, where files reuse loaded
modules, so don't leave module-level state changed behind. A file that uses any
`vi` helper but `vi.fn`, or a jsdom docblock, gets a process of its own
automatically (`apps/web/scripts/test-selection/shared-process.ts`).

**What a pull request runs.** Coverage runs `vitest --changed`: the tests that
import a changed file, plus the tests whose strings match an English text that
changed (`apps/web/scripts/test-selection/text-changes.ts`). Every import of the
test setup (`apps/web/src/test/setup*.ts`) makes all tests depend on that file,
so keep those imports minimal. Merging to main runs everything.

**Query by role first.** In new tests, find elements with `getByRole` (with
`name`), then `getByLabelText` / `getByText`. Use `getByTestId` only when the
element has no accessible role or name a user could find it by (e.g. a
decorative tile or a layout container); never add a `data-testid` to something
a role query can already reach.

## Code Review

When you review a diff or pull request in this repo, including with the
built-in `/code-review` or `/simplify` or when triaging CodeRabbit findings,
read the `review-guidelines` skill first and apply it on top of the general
review. It lists what to flag here, at what severity, and what to skip.

## Commit & Pull Request Guidelines

The current Git history uses short imperative subjects such as `Setup project`. Keep commit messages concise and action-oriented. A lefthook pre-commit hook formats and lints staged files automatically (`pnpm prepare` installs it after `pnpm install`).

Pull requests should include a brief summary, validation steps run (`pnpm lint`, `pnpm lint:fsd`, `pnpm typecheck`, `pnpm test:run`, `pnpm build`), linked issues when applicable, and screenshots or recordings for visible UI changes.

### Screenshots in a pull request

A PR description only shows images that are hosted somewhere. When you can't
drag them into the GitHub editor (an agent, a CLI-only session), host them on
the PR branch without adding them to the diff:

1. Copy the PNGs into `pr-screenshots/` at the repo root, commit them
   (`chore: add PR screenshots`) and push. Note the full commit SHA.
2. In the next commit, delete the folder (`chore: remove PR screenshots`) and
   push. The images are not in the final diff or the squash merge, but the first
   commit stays reachable by its SHA: GitHub keeps every PR commit under
   `refs/pull/<n>/head`, even after the merge or after the branch is deleted.
3. Link each image in the PR body with the **full** SHA (a short SHA does not
   resolve), using the `/raw/` form with no query string:
   `![Enemies, desktop](https://github.com/TacticusPlanner/tacticus-planner-apps/raw/<full-sha>/pr-screenshots/desktop-enemies.png)`.
   Don't use `blob/<sha>/...?raw=true` or `raw.githubusercontent.com` links:
   when an agent writes the body, its session can rewrite some of those into
   `[alt](`` url ``)`, a plain link that renders no image.
4. Update the body (`gh pr edit <n> --body-file pr-body.md`, or the GitHub
   API), then read the body back and check that every image is still
   `![alt](url)` (none became `[alt](`` url ``)`), and open each link once to
   check it returns the image.

Desktop shots at 1440 px wide and phone shots at 390 px are enough; label each
one. Screenshots of a signed-in page show that account's data, so take them with
a test account.

Open short-lived topic branches from `main` and squash-merge reviewed pull
requests back into `main`. Delete topic branches after merging. For supported
releases, fix defects on `main` first and backport the squash commit through a
pull request into the release branch (`release/X.Y` or `release/X.Y.Z`), then
run the Release workflow's `hotfix` bump from it. See `RELEASING.md` for the
complete release, patch and hotfix process.
