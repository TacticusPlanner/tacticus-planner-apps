## 1. API contract

- [ ] 1.1 After the API change merges, run `pnpm --filter web api:pull <merge-sha>`; verify `apps/web/openapi/api.ref` is that SHA and not `local`
- [ ] 1.2 Run `pnpm --filter web api:types`; verify `schema.d.ts` adds `GET /api/v1/guild/raid/seasons` and its schemas, and that any other difference comes from API changes merged before it

## 2. Gates

- [ ] 2.1 Run `pnpm test:run`, `pnpm typecheck`, `pnpm lint`, `pnpm lint:fsd` and `git diff --check`; verify all pass
