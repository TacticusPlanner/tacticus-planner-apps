import { describe, expect, it } from "vitest"

import type { ProjectSummary } from "@/entities/project"
import {
  applyProjectOrder,
  moveProjectId,
  projectMenuMoves,
  reorderableProjectIds,
} from "./project-order"

const project = (
  projectId: string,
  overrides: Partial<ProjectSummary> = {}
): ProjectSummary => ({
  projectId,
  name: projectId,
  description: null,
  color: null,
  status: "Active",
  isDefault: false,
  goalIds: [],
  raidOrder: "Account",
  target: null,
  revision: 1,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
  ...overrides,
})

const defaultProject = project("default", { isDefault: true })
const archived = project("archived", { status: "Archived" })

describe("reorderableProjectIds", () => {
  it("leaves out the Default project and archived projects", () => {
    expect(
      reorderableProjectIds([
        defaultProject,
        project("a"),
        archived,
        project("b"),
      ])
    ).toEqual(["a", "b"])
  })
})

describe("projectMenuMoves", () => {
  it("offers top only where it differs from up, and nothing at the ends' far side", () => {
    const moves = projectMenuMoves(["a", "b", "c"])
    expect(moves.get("a")).toEqual(["down"])
    expect(moves.get("b")).toEqual(["up", "down"])
    expect(moves.get("c")).toEqual(["top", "up"])
  })

  it("offers nothing with fewer than two projects", () => {
    expect(projectMenuMoves(["a"]).size).toBe(0)
  })
})

describe("moveProjectId", () => {
  it("moves one step or to the top", () => {
    expect(moveProjectId(["a", "b", "c"], "c", "top")).toEqual(["c", "a", "b"])
    expect(moveProjectId(["a", "b", "c"], "b", "up")).toEqual(["b", "a", "c"])
    expect(moveProjectId(["a", "b", "c"], "b", "down")).toEqual(["a", "c", "b"])
  })

  it("keeps the order when the project can't move or isn't listed", () => {
    expect(moveProjectId(["a", "b"], "a", "up")).toEqual(["a", "b"])
    expect(moveProjectId(["a", "b"], "b", "down")).toEqual(["a", "b"])
    expect(moveProjectId(["a", "b"], "x", "top")).toEqual(["a", "b"])
  })
})

describe("applyProjectOrder", () => {
  it("keeps the Default project first and archived projects after the ordered ones", () => {
    const a = project("a")
    const b = project("b")
    const reordered = applyProjectOrder(
      [defaultProject, a, archived, b],
      ["b", "a"]
    )
    expect(reordered.map((entry) => entry.projectId)).toEqual([
      "default",
      "b",
      "a",
      "archived",
    ])
  })
})
