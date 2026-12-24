import { createContext, useContext, useMemo } from "react"
import type { CSSProperties, ReactNode } from "react"
import type { Rarity } from "@workspace/game-domain"
import { Pressable } from "@workspace/ui/components/pressable"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import {
  ABILITY_COLORS,
  FACTION_COLORS,
  getStyleSpec,
  parseAbilityText,
  resolveDynamicStyle,
  resolveI2p,
  resolveVariable,
} from "./ability-text"
import type {
  AbilityContext,
  AstNode,
  StyledNode,
  VariableNode,
} from "./ability-text"
import { EntityIcon } from "../ui"
import { useRarityFactor } from "./rarity-factor"
import { styleIcon } from "./style-icon"
import { useGameKeywords } from "./use-ability-text"

// Ported from V1 `ability-text-renderer.tsx`. Styled tokens keep their color / underline / italic, and
// a token whose style names a game thing (a damage type, trait, faction, alliance, stat, status effect
// or hex) gets that thing's inline icon in front, as in the game. The icon is decorative: the word
// after it names the same thing.
//
// A token the game describes (`useGameKeywords`) is also a term: a dotted underline, and the
// description in a tooltip. Where terms are explained nothing else is underlined, so an underline
// always means it opens.

// Level-dependent values, highlighted on request (unit pages): emphasis only, the number is the
// content.
const HIGHLIGHT_CLASS = "rounded-sm bg-hl px-1 font-semibold tabular-nums"

function renderVariable(
  node: VariableNode,
  context: AbilityContext,
  inheritStyle: boolean,
  highlight: boolean
): ReactNode {
  if (node.isUnitName) {
    if (inheritStyle) return context.unitName
    const color = FACTION_COLORS[context.factionId] ?? ABILITY_COLORS.stat
    return <span style={{ color }}>{context.unitName}</span>
  }
  const value = resolveVariable(node, context)
  if (value === undefined) return undefined
  if (highlight && node.name in context.variables)
    return <strong className={HIGHLIGHT_CLASS}>{value}</strong>
  if (inheritStyle) return value
  return <span style={{ color: ABILITY_COLORS.stat }}>{value}</span>
}

/** Whether a styled run is only a unit's or faction's name (`<style="MoW"><style="Faction_…">`). */
const isOnlyName = (node: StyledNode): boolean =>
  node.styleName.startsWith("Faction_") ||
  node.children.every(
    (child) =>
      (child.type === "text" && child.value.trim() === "") ||
      (child.type === "var" && child.isUnitName === true) ||
      (child.type === "styled" && isOnlyName(child))
  )

/** The literal words of a styled run, without its nested runs and values. */
const wordsOf = (node: StyledNode): string =>
  node.children
    .map((child) => (child.type === "text" ? child.value : ""))
    .join("")
    .trim()

/** Set inside an explained term and its popup: a term there stays plain, as one button can't hold
 *  another and a popup opens no other popup. */
const InsideTermContext = createContext(false)

/** A styled run's words: with a dotted underline and the game's description on hover, focus or tap
 *  when it has one, else as they are. */
function ExplainedTerm({
  id,
  words,
  children,
}: {
  id: string
  /** The run's literal text, to tell a unit's name from the term. */
  words: string
  children: ReactNode
}) {
  const entry = useGameKeywords().text(id)
  const insideTerm = useContext(InsideTermContext)
  if (!entry || insideTerm || entry.unitNames?.includes(words)) return children
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Pressable
          data-slot="ability-term"
          className="rounded-sm underline decoration-dotted underline-offset-4"
        >
          <InsideTermContext.Provider value={true}>
            {children}
          </InsideTermContext.Provider>
        </Pressable>
      </TooltipTrigger>
      <TooltipContent
        variant="card"
        collisionPadding={8}
        className="flex-col items-start gap-1"
      >
        <InsideTermContext.Provider value={true}>
          <span className="text-sm font-medium first-letter:uppercase">
            {entry.name ?? children}
          </span>
          <AbilityText
            text={entry.description}
            level={1}
            variables={entry.variables}
            rarity={undefined}
            className="text-xs/relaxed whitespace-pre-line text-muted-foreground"
          />
        </InsideTermContext.Provider>
      </TooltipContent>
    </Tooltip>
  )
}

function renderStyled(
  node: StyledNode,
  context: AbilityContext,
  keyPrefix: string,
  highlight: boolean,
  explain: boolean
): ReactNode {
  const styleName = node.isDynamic
    ? resolveDynamicStyle(node.styleName, context.constants)
    : node.styleName
  const spec = getStyleSpec(styleName)
  const isTerm = explain && !isOnlyName(node)
  // A term inside a described term stays plain (InsideTermContext); inside an undescribed one it
  // still opens its own description.
  const children = renderNodes(
    node.children,
    context,
    keyPrefix,
    true,
    highlight,
    explain
  )
  const withTerm = (content: ReactNode) =>
    isTerm ? (
      <ExplainedTerm id={node.link ?? styleName} words={wordsOf(node)}>
        {content}
      </ExplainedTerm>
    ) : (
      content
    )

  const icon = styleIcon(styleName)
  const iconNode = icon ? (
    <EntityIcon
      size="icon"
      src={icon}
      alt=""
      className="mr-0.5 inline-block align-text-bottom"
    />
  ) : null

  if (!spec) {
    return (
      <span key={keyPrefix}>
        {iconNode}
        {withTerm(children)}
      </span>
    )
  }

  const outerStyle: CSSProperties = {}
  if (spec.gradient) {
    outerStyle.backgroundImage = spec.gradient
    outerStyle.WebkitBackgroundClip = "text"
    outerStyle.WebkitTextFillColor = "transparent"
    outerStyle.backgroundClip = "text"
  } else if (spec.color) {
    outerStyle.color = spec.color
  }
  if (spec.italic) outerStyle.fontStyle = "italic"

  const content = spec.overrideText ?? children

  const text =
    spec.underline && !explain ? (
      <span
        style={{
          borderBottom: "1px solid currentColor",
          paddingBottom: "1px",
        }}
      >
        {content}
      </span>
    ) : (
      content
    )

  return (
    <span key={keyPrefix} style={outerStyle}>
      {iconNode}
      {withTerm(text)}
    </span>
  )
}

function renderNodes(
  nodes: AstNode[],
  context: AbilityContext,
  keyPrefix: string,
  inheritStyle = false,
  highlight = false,
  explain = false
): ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`
    if (node.type === "text") return <span key={key}>{node.value}</span>
    if (node.type === "var")
      return (
        <span key={key}>
          {renderVariable(node, context, inheritStyle, highlight)}
        </span>
      )
    return renderStyled(node, context, key, highlight, explain)
  })
}

export interface AbilityTextProps {
  text: string
  level: number
  variables: Record<string, (string | number)[]>
  constants?: Record<string, string>
  scaledVariableNames?: readonly string[]
  /** Scales rarity-affected values; undefined (still loading) shows them as pending. */
  rarity: Rarity | undefined
  unitName?: string
  factionId?: string
  /** Highlight values that depend on the ability level. */
  highlightValues?: boolean
  /** Let the reader open the game's description of each term it describes. */
  explainTerms?: boolean
  className?: string
}

/** Renders an ability / trait description string with its `{[variable]}` tokens resolved for `level`. */
export function AbilityText({
  text,
  level,
  variables,
  constants = {},
  scaledVariableNames = [],
  rarity,
  unitName = "",
  factionId = "",
  highlightValues = false,
  explainTerms = true,
  className = "text-xs leading-relaxed text-muted-foreground",
}: AbilityTextProps) {
  const rarityFactor = useRarityFactor(rarity)
  const ast = useMemo(
    () => parseAbilityText(resolveI2p(text, level, variables)),
    [text, level, variables]
  )
  const scaledSet = useMemo(
    () => new Set(scaledVariableNames),
    [scaledVariableNames]
  )
  const context: AbilityContext = {
    level,
    variables,
    constants,
    scaledVariableNames: scaledSet,
    rarityFactor,
    unitName,
    factionId,
  }
  return (
    <p className={className}>
      {renderNodes(ast, context, "root", false, highlightValues, explainTerms)}
    </p>
  )
}
