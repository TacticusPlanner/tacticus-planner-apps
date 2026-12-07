import { describe, expect, it } from "vitest"

import { csvCell, csvLines, csvText } from "./csv"

describe("csvCell", () => {
  it("quotes a cell holding a comma, a quote or a line break, doubling the quote", () => {
    expect(csvCell('Wait, "then"\nattack')).toBe('"Wait, ""then""\nattack"')
    expect(csvCell("plain")).toBe("plain")
  })

  it("guards text a spreadsheet would run as a formula", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell("+1")).toBe("'+1")
    expect(csvCell("-boss")).toBe("'-boss")
    expect(csvCell("@raid")).toBe("'@raid")
    expect(csvCell("\tTab")).toBe("'\tTab")
  })

  it("writes numbers, booleans and empty values unchanged", () => {
    expect(csvCell(-3)).toBe("-3")
    expect(csvCell(0)).toBe("0")
    expect(csvCell(true)).toBe("true")
    expect(csvCell(null)).toBe("")
  })
})

describe("csvLines", () => {
  it("ends every row with CRLF and has no byte-order mark", () => {
    expect(csvLines(["a", "b"], [[1, "x"]])).toBe("a,b\r\n1,x\r\n")
  })
})

describe("csvText", () => {
  it("starts with a byte-order mark and ends every row with CRLF", () => {
    expect(csvText(["a", "b"], [[1, "x"]])).toBe("﻿a,b\r\n1,x\r\n")
  })
})
