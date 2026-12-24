import { describe, expect, it } from "vitest"

import { isAffectedByTexts, testLiterals, textChanges } from "./text-changes"

const affected = (source: string, before: string, after?: string) =>
  isAffectedByTexts(testLiterals(source), [{ before, after }])

describe("textChanges", () => {
  it("lists changed and removed texts, not new or untouched ones", () => {
    const before = { save: "Save", nested: { close: "Close", gone: "Gone" } }
    const after = { save: "Save", nested: { close: "Done" }, added: "New" }

    expect(textChanges(before, after)).toEqual([
      { before: "Close", after: "Done" },
      { before: "Gone", after: undefined },
    ])
  })

  it("ignores a text that only moved to another key", () => {
    expect(textChanges({ old: "Save goal" }, { new: "Save goal" })).toEqual([])
  })

  it("treats a deleted file as every text removed", () => {
    expect(textChanges({ save: "Save" }, undefined)).toEqual([
      { before: "Save", after: undefined },
    ])
  })
})

describe("testLiterals", () => {
  it("reads strings, templates and regular expressions", () => {
    const source = [
      'screen.getByText("Save goal")',
      "screen.getByText(`Rank ${rank}`)",
      `screen.getByText('Say "hi"')`,
      String.raw`screen.getByRole("button", { name: /^save \d+\/\d+$/i })`,
    ].join("\n")

    const literals = testLiterals(source)

    expect(literals).toEqual(
      expect.arrayContaining(["Save goal", "Rank ${rank}", 'Say "hi"'])
    )
    expect(literals).toContainEqual(/^save \d+\/\d+$/i)
  })
})

describe("isAffectedByTexts", () => {
  it.each([
    ["the whole text", `getByText("Save goal")`, "Save goal", "Save"],
    [
      "a part of the text",
      `toHaveTextContent("goal now")`,
      "Save goal now",
      "Save",
    ],
    ["a text that got longer", `getByText("Save")`, "Save", "Save goal"],
    ["a removed text", `getByText("Save goal")`, "Save goal", undefined],
    ["a pattern", `getByText(/save goal/i)`, "Save goal", "Save"],
    [
      "a filled-in value",
      `getByText("12 shards left")`,
      "{{count}} shards left",
      "{{count}} shards to go",
    ],
    [
      "a filled-in name",
      `getByText("Add Bellator to plan")`,
      "Add {{name}} to plan",
      "Put {{name}} in the plan",
    ],
    [
      "a text inside a longer string",
      `toHaveTextContent("Energy: 5 Save goal")`,
      "Save goal",
      "Save",
    ],
    [
      "a new text the test says is absent",
      `queryByText("Beta")`,
      "Preview",
      "Beta preview",
    ],
  ])("is true when a test names %s", (_, source, before, after) => {
    expect(affected(source, before, after)).toBe(true)
  })

  it("is false when the test names neither text", () => {
    expect(affected(`getByText("Close")`, "Save goal", "Save")).toBe(false)
  })

  it("is false when only an id of the test is in the text", () => {
    expect(affected(`toBe("goal")`, "Save this goal", "Save")).toBe(false)
  })

  it("is false when the test's words are in both texts", () => {
    expect(affected(`getByText(/save/i)`, "Save goal", "Save plan")).toBe(false)
  })
})
