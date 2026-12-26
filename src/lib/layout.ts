import {
  forceCollide,
  forceSimulation,
  forceX,
  forceY,
  type SimulationNodeDatum,
} from 'd3-force'

import { yearOf } from './family.ts'
import type { Branch, PersonRecord, RelationshipRecord } from './types.ts'

export type GraphNode = SimulationNodeDatum & {
  id: string
  person: PersonRecord
  radius: number
}

export type GraphLink = {
  source: string | GraphNode
  target: string | GraphNode
  type: RelationshipRecord['type']
  verificationStatus: RelationshipRecord['verificationStatus']
}

const BRANCH_LANE: Record<Branch, number> = {
  far_antilla: -420,
  far_svanberg_warn: -220,
  probant: 0,
  partner: 90,
  mor_morfar: 240,
  mor_mormor: 470,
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
  const nodes: GraphNode[] = people.map((person) => ({
    id: person.id,
    person,
    radius: person.generation <= 1 ? 26 : 18,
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
    const lane = BRANCH_LANE[node.person.branch]
    if (verticalTime) {
      node.x = lane
      node.y = timePos
    } else {
      node.x = timePos
      node.y = lane
    }
  }

  const placed = new Set<string>()
  for (const node of nodes) {
    if (placed.has(node.id)) continue
    const partnerId = (spouses.get(node.id) ?? [])[0]
    const partner = partnerId ? byId.get(partnerId) : undefined
    if (!partner) continue
    const year = Math.round((yearOf(node.person) + yearOf(partner.person)) / 2)
    const timePos = timeToAxis(year, axisLength)
    if (verticalTime) {
      node.y = timePos
      partner.y = timePos
      const mid = ((node.x ?? 0) + (partner.x ?? 0)) / 2
      node.x = mid - 30
      partner.x = mid + 30
    } else {
      node.x = timePos
      partner.x = timePos
      const mid = ((node.y ?? 0) + (partner.y ?? 0)) / 2
      node.y = mid - 30
      partner.y = mid + 30
    }
    placed.add(node.id)
    placed.add(partner.id)
  }

  const simulation = forceSimulation(nodes)
    .force(
      'lane',
      verticalTime
        ? forceX<GraphNode>((node) => node.x ?? 0).strength(0.35)
        : forceY<GraphNode>((node) => node.y ?? 0).strength(0.35),
    )
    .force('collide', forceCollide<GraphNode>((node) => node.radius + 12).iterations(3))
    .stop()

  for (let i = 0; i < 90; i += 1) simulation.tick()

  for (const node of nodes) {
    const timePos = timeToAxis(yearOf(node.person), axisLength)
    if (verticalTime) node.y = timePos
    else node.x = timePos
  }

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
    radius: person.generation <= 1 ? 26 : 18,
    x: Math.cos(index * 0.7) * (180 + person.generation * 28),
    y: Math.sin(index * 0.7) * (180 + person.generation * 28),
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
