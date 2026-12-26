import {
  forceCollide,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationNodeDatum,
} from 'd3-force'

import { yearOf } from './family.ts'
import type { Branch, PersonRecord, RelationshipRecord } from './types.ts'

export const CARD_WIDTH = 228
export const CARD_HEIGHT = 74
export const MOBILE_CARD_WIDTH = 156

export type GraphNode = SimulationNodeDatum & {
  id: string
  person: PersonRecord
  radius: number
  width: number
  height: number
}

export type GraphLink = {
  source: string | GraphNode
  target: string | GraphNode
  type: RelationshipRecord['type']
  verificationStatus: RelationshipRecord['verificationStatus']
}

const BRANCH_LANE: Record<Branch, number> = {
  far_antilla: -760,
  far_svanberg_warn: -400,
  probant: 0,
  partner: 210,
  mor_morfar: 430,
  mor_mormor: 800,
}

export const TIME_MIN = 1710
export const TIME_MAX = 2030
export const ERA_MARKS = [1720, 1750, 1800, 1850, 1900, 1950, 2000, 2026]
export const GENERATION_YEARS = [1720, 1750, 1785, 1815, 1845, 1875, 1910, 1945, 1975, 2005]

export function timeToAxis(year: number, length: number) {
  const t = (year - TIME_MIN) / (TIME_MAX - TIME_MIN)
  return 90 + t * Math.max(length - 180, 400)
}

export function buildTimeLayout(
  people: PersonRecord[],
  relationships: RelationshipRecord[],
  axisLength: number,
  verticalTime: boolean,
) {
  const cardWidth = verticalTime ? MOBILE_CARD_WIDTH : CARD_WIDTH
  const nodes: GraphNode[] = people.map((person) => ({
    id: person.id,
    person,
    radius: Math.hypot(cardWidth, CARD_HEIGHT) / 2,
    width: cardWidth,
    height: CARD_HEIGHT,
    x: 0,
    y: 0,
  }))
  const byId = new Map(nodes.map((node) => [node.id, node]))

  const spouses = new Map<string, string[]>()
  for (const rel of relationships) {
    if (rel.type !== 'spouse_of') continue
    spouses.set(rel.fromPersonId, [
      ...(spouses.get(rel.fromPersonId) ?? []),
      rel.toPersonId,
    ])
    spouses.set(rel.toPersonId, [
      ...(spouses.get(rel.toPersonId) ?? []),
      rel.fromPersonId,
    ])
  }

  for (const node of nodes) {
    const timePos = timeToAxis(yearOf(node.person), axisLength)
    const lane = BRANCH_LANE[node.person.branch] * (verticalTime ? 0.38 : 1)
    if (verticalTime) {
      node.x = lane
      node.y = timePos
    } else {
      node.x = timePos
      node.y = lane
    }
  }

  const timeTarget = new Map<string, number>()
  for (const node of nodes) {
    timeTarget.set(node.id, timeToAxis(yearOf(node.person), axisLength))
  }

  const placed = new Set<string>()
  const placePair = (node: GraphNode, partner: GraphNode, timePos: number) => {
    timeTarget.set(node.id, timePos)
    timeTarget.set(partner.id, timePos)
    if (verticalTime) {
      node.y = timePos
      partner.y = timePos
      const mid = ((node.x ?? 0) + (partner.x ?? 0)) / 2
      node.x = mid - (cardWidth / 2 + 12)
      partner.x = mid + (cardWidth / 2 + 12)
    } else {
      node.x = timePos
      partner.x = timePos
      const mid = ((node.y ?? 0) + (partner.y ?? 0)) / 2
      node.y = mid - (CARD_HEIGHT / 2 + 12)
      partner.y = mid + (CARD_HEIGHT / 2 + 12)
    }
    placed.add(node.id)
    placed.add(partner.id)
  }

  for (const node of nodes) {
    if (placed.has(node.id)) continue
    const partnerId = (spouses.get(node.id) ?? []).find((id) => byId.has(id) && !placed.has(id))
    const partner = partnerId ? byId.get(partnerId) : undefined
    if (!partner) continue
    const year = Math.round((yearOf(node.person) + yearOf(partner.person)) / 2)
    placePair(node, partner, timeToAxis(year, axisLength))
  }

  for (const node of nodes) {
    if (placed.has(node.id)) continue
    const partnerId = (spouses.get(node.id) ?? []).find((id) => placed.has(id))
    const partner = partnerId ? byId.get(partnerId) : undefined
    if (!partner) continue
    const timePos = timeTarget.get(partner.id) ?? timeToAxis(yearOf(partner.person), axisLength)
    timeTarget.set(node.id, timePos)
    if (verticalTime) {
      node.y = timePos
      node.x = (partner.x ?? 0) + cardWidth + 24
    } else {
      node.x = timePos
      node.y = (partner.y ?? 0) + CARD_HEIGHT + 24
    }
    placed.add(node.id)
  }

  const laneTarget = new Map(nodes.map((node) => [node.id, verticalTime ? node.x ?? 0 : node.y ?? 0]))

  const simulation = forceSimulation(nodes)
    .force(
      'lane',
      verticalTime
        ? forceX<GraphNode>((node) => laneTarget.get(node.id) ?? 0).strength(0.28)
        : forceY<GraphNode>((node) => laneTarget.get(node.id) ?? 0).strength(0.28),
    )
    .force(
      'time',
      verticalTime
        ? forceY<GraphNode>((node) => timeTarget.get(node.id) ?? 0).strength(1)
        : forceX<GraphNode>((node) => timeTarget.get(node.id) ?? 0).strength(1),
    )
    .force('spread', forceManyBody<GraphNode>().strength(-22))
    .force('collide', forceCollide<GraphNode>((node) => node.radius + 10).iterations(4))
    .stop()

  for (let i = 0; i < 140; i += 1) simulation.tick()

  for (const node of nodes) {
    const timePos = timeTarget.get(node.id) ?? timeToAxis(yearOf(node.person), axisLength)
    if (verticalTime) node.y = timePos
    else node.x = timePos
  }

  separateCards(nodes, verticalTime)

  const links: GraphLink[] = relationships
    .filter((rel) => byId.has(rel.fromPersonId) && byId.has(rel.toPersonId))
    .map((rel) => ({
      source: rel.fromPersonId,
      target: rel.toPersonId,
      type: rel.type,
      verificationStatus: rel.verificationStatus,
    }))

  return { nodes, links }
}

export function buildFreeLayout(
  people: PersonRecord[],
  relationships: RelationshipRecord[],
) {
  const nodes: GraphNode[] = people.map((person, index) => ({
    id: person.id,
    person,
    radius: Math.hypot(CARD_WIDTH, CARD_HEIGHT) / 2,
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    x: Math.cos(index * 0.7) * (220 + person.generation * 36),
    y: Math.sin(index * 0.7) * (220 + person.generation * 36),
  }))

  return {
    nodes,
    links: relationships.map((rel) => ({
      source: rel.fromPersonId,
      target: rel.toPersonId,
      type: rel.type,
      verificationStatus: rel.verificationStatus,
    })),
  }
}

function separateCards(nodes: GraphNode[], verticalTime: boolean) {
  for (let pass = 0; pass < 48; pass += 1) {
    let moved = false
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i]
        const b = nodes[j]
        const dx = (b.x ?? 0) - (a.x ?? 0)
        const dy = (b.y ?? 0) - (a.y ?? 0)
        const overlapX = (a.width + b.width) / 2 + 16 - Math.abs(dx)
        const overlapY = (a.height + b.height) / 2 + 14 - Math.abs(dy)
        if (overlapX <= 0 || overlapY <= 0) continue
        moved = true
        if (verticalTime) {
          const push = overlapX / 2 + 0.5
          const dir = dx === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dx)
          a.x = (a.x ?? 0) - dir * push
          b.x = (b.x ?? 0) + dir * push
        } else {
          const push = overlapY / 2 + 0.5
          const dir = dy === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dy)
          a.y = (a.y ?? 0) - dir * push
          b.y = (b.y ?? 0) + dir * push
        }
      }
    }
    if (!moved) break
  }
}
