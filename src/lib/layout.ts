import { yearOf } from './family.ts'
import {
  ancestorIds,
  buildFamilyIndex,
  familyKey,
  familyKeyForPerson,
  hiddenSiblingsOf,
  visiblePedigreeIds,
  type FamilyIndex,
} from './kinship.ts'
import type { PersonRecord, RelationshipRecord } from './types.ts'

export const CARD_WIDTH = 196
export const CARD_HEIGHT = 70
export const MOBILE_CARD_WIDTH = 152
export const MOBILE_CARD_HEIGHT = 68
export const BADGE_WIDTH = 108
export const BADGE_HEIGHT = 32

export type GraphNode = {
  id: string
  kind: 'person' | 'badge'
  person: PersonRecord
  radius: number
  width: number
  height: number
  x: number
  y: number
  generation: number
  badgeLabel?: string
  familyKey?: string
  hiddenCount?: number
}

export type GraphLink = {
  source: string
  target: string
  type: 'parent_of' | 'spouse_of'
  verificationStatus: RelationshipRecord['verificationStatus']
}

export type GenerationBand = {
  generation: number
  pos: number
  label: string
}

export type TreeLayout = {
  nodes: GraphNode[]
  links: GraphLink[]
  bands: GenerationBand[]
  startIds: string[]
  focusId: string
}

export type TreeLayoutOptions = {
  people: PersonRecord[]
  relationships: RelationshipRecord[]
  verticalTime: boolean
  focusId: string
  scope: 'pedigree' | 'all'
  showSiblings: boolean
  expandedFamilyKeys: string[]
}

const GEN_GAP_X = 118
const GEN_GAP_Y = 96
const CARD_GAP = 18
const DESKTOP_CARD_GAP = 52
const MARGIN = 80

export function cardSize(verticalTime: boolean) {
  return verticalTime
    ? { width: MOBILE_CARD_WIDTH, height: MOBILE_CARD_HEIGHT }
    : { width: CARD_WIDTH, height: CARD_HEIGHT }
}

export function buildTreeLayout(options: TreeLayoutOptions): TreeLayout {
  const index = buildFamilyIndex(options.people, options.relationships)
  const focusId = index.byId.has(options.focusId)
    ? options.focusId
    : (options.people.find((person) => person.slug === 'glenn-tomas-svanberg')?.id ??
      options.people[0]?.id ??
      '')
  const size = cardSize(options.verticalTime)
  const visible =
    options.scope === 'all'
      ? new Set(options.people.map((person) => person.id))
      : visiblePedigreeIds(
          focusId,
          index,
          options.showSiblings,
          options.expandedFamilyKeys,
        )

  const along = new Map<string, number>()
  if (options.scope === 'all') {
    placeAllGenerations(visible, index, along, size, options.verticalTime)
  } else {
    placePedigree(focusId, index, along, size, options.verticalTime)
    placeExpandedSiblings(focusId, visible, index, along, size, options.verticalTime)
    separateGenerations(visible, index, along, size, options.verticalTime)
  }

  const maxGeneration = Math.max(1, ...options.people.map((person) => person.generation))
  const bands = generationBands(options.people, maxGeneration, size, options.verticalTime)
  const nodes: GraphNode[] = []

  for (const id of visible) {
    const person = index.byId.get(id)
    if (!person) continue
    const pos = along.get(id) ?? 0
    const time = timeForGeneration(person.generation, maxGeneration, size, options.verticalTime)
    nodes.push({
      id,
      kind: 'person',
      person,
      radius: Math.hypot(size.width, size.height) / 2,
      width: size.width,
      height: size.height,
      x: options.verticalTime ? pos : time,
      y: options.verticalTime ? time : pos,
      generation: person.generation,
    })
  }

  if (options.scope === 'pedigree') {
    recenterGenerations(nodes, ancestorIds(focusId, index), options.verticalTime)
  }

  if (options.scope === 'pedigree' && !options.showSiblings) {
    const expanded = new Set(options.expandedFamilyKeys)
    const pedigree = ancestorIds(focusId, index)
    for (const id of pedigree) {
      const key = familyKeyForPerson(id, index)
      if (!key || expanded.has(key)) continue
      const hidden = hiddenSiblingsOf(id, visible, index)
      if (hidden.length === 0) continue
      if (nodes.some((node) => node.id === `badge:${key}`)) continue
      const person = index.byId.get(id)
      const host = nodes.find((node) => node.id === id)
      if (!person || !host) continue
      const label = hidden.length === 1 ? '+1 syskon' : `+${hidden.length} syskon`
      nodes.push({
        id: `badge:${key}`,
        kind: 'badge',
        person,
        radius: 20,
        width: BADGE_WIDTH,
        height: BADGE_HEIGHT,
        x: host.x,
        y: host.y + host.height / 2 + BADGE_HEIGHT / 2 + 10,
        generation: person.generation,
        badgeLabel: label,
        familyKey: key,
        hiddenCount: hidden.length,
      })
    }
  }

  const links = buildLinks(visible, options.relationships)
  const startIds = startFrameIds(focusId, index, visible)

  return { nodes, links, bands, startIds, focusId }
}

function generationBands(
  people: PersonRecord[],
  maxGeneration: number,
  size: { width: number; height: number },
  verticalTime: boolean,
): GenerationBand[] {
  const bands: GenerationBand[] = []
  for (let generation = maxGeneration; generation >= 1; generation -= 1) {
    const members = people.filter((person) => person.generation === generation)
    if (members.length === 0) continue
    const years = members.map((person) => yearOf(person)).sort((a, b) => a - b)
    const mid = years[Math.floor(years.length / 2)] ?? 0
    bands.push({
      generation,
      pos: timeForGeneration(generation, maxGeneration, size, verticalTime),
      label: mid ? `Gen ${generation} · ${mid}` : `Gen ${generation}`,
    })
  }
  return bands
}

function timeForGeneration(
  generation: number,
  maxGeneration: number,
  size: { width: number; height: number },
  verticalTime: boolean,
) {
  const step = verticalTime ? size.height + GEN_GAP_Y : size.width + GEN_GAP_X
  const indexFromOld = maxGeneration - generation
  return MARGIN + indexFromOld * step
}

function placePedigree(
  focusId: string,
  index: FamilyIndex,
  along: Map<string, number>,
  size: { width: number; height: number },
  verticalTime: boolean,
) {
  const span = verticalTime ? size.width : size.height
  const gap = verticalTime ? CARD_GAP : DESKTOP_CARD_GAP
  const pedigree = ancestorIds(focusId, index)
  along.set(focusId, 0)

  const byGeneration = new Map<number, string[]>()
  for (const id of pedigree) {
    const generation = index.byId.get(id)?.generation ?? 1
    byGeneration.set(generation, [...(byGeneration.get(generation) ?? []), id])
  }

  const generations = [...byGeneration.keys()].sort((a, b) => a - b)
  for (const generation of generations) {
    const members = [...(byGeneration.get(generation) ?? [])].sort(
      (a, b) => (along.get(a) ?? 0) - (along.get(b) ?? 0) || a.localeCompare(b),
    )
    for (const id of members) {
      const parents = (index.parents.get(id) ?? []).filter((parentId) => pedigree.has(parentId))
      const center = along.get(id) ?? 0
      if (parents.length === 1) along.set(parents[0], center)
      if (parents.length >= 2) {
        along.set(parents[0], center - (span + gap) / 2)
        along.set(parents[1], center + (span + gap) / 2)
      }
    }
    const next = byGeneration.get(generation + 1)
    if (!next) continue
    const ordered = [...next].sort((a, b) => (along.get(a) ?? 0) - (along.get(b) ?? 0) || a.localeCompare(b))
    for (let i = 1; i < ordered.length; i += 1) {
      const prev = along.get(ordered[i - 1]) ?? 0
      const current = along.get(ordered[i]) ?? 0
      const min = prev + span + gap
      if (current < min) along.set(ordered[i], min)
    }
  }
}

function placeExpandedSiblings(
  focusId: string,
  visible: Set<string>,
  index: FamilyIndex,
  along: Map<string, number>,
  size: { width: number; height: number },
  verticalTime: boolean,
) {
  const span = verticalTime ? size.width : size.height
  const pedigree = ancestorIds(focusId, index)

  for (const id of pedigree) {
    const host = along.get(id)
    if (host == null) continue
    const extras = (index.siblings.get(id) ?? []).filter(
      (siblingId) => visible.has(siblingId) && !along.has(siblingId),
    )
    extras.forEach((siblingId, offset) => {
      const direction = offset % 2 === 0 ? 1 : -1
      const step = Math.floor(offset / 2) + 1
      along.set(siblingId, host + direction * step * (span + (verticalTime ? CARD_GAP : DESKTOP_CARD_GAP)))
      const spouses = (index.spouses.get(siblingId) ?? []).filter(
        (spouseId) => visible.has(spouseId) && !along.has(spouseId),
      )
      spouses.forEach((spouseId, spouseOffset) => {
        along.set(
          spouseId,
          (along.get(siblingId) ?? host) + (spouseOffset + 1) * (span + (verticalTime ? CARD_GAP : DESKTOP_CARD_GAP)),
        )
      })
    })
  }
}

function placeAllGenerations(
  visible: Set<string>,
  index: FamilyIndex,
  along: Map<string, number>,
  size: { width: number; height: number },
  verticalTime: boolean,
) {
  const span = verticalTime ? size.width : size.height
  const people = [...visible]
    .map((id) => index.byId.get(id))
    .filter((person): person is PersonRecord => Boolean(person))
  const maxGeneration = Math.max(1, ...people.map((person) => person.generation))

  for (let generation = maxGeneration; generation >= 1; generation -= 1) {
    const members = people.filter((person) => person.generation === generation)
    const groups = new Map<string, PersonRecord[]>()
    for (const person of members) {
      const parents = index.parents.get(person.id) ?? []
      const key = parents.length > 0 ? familyKey(parents) : `solo:${person.id}`
      groups.set(key, [...(groups.get(key) ?? []), person])
    }

    const ordered = [...groups.entries()].sort((a, b) => {
      const parentPos = (group: PersonRecord[]) => {
        const parents = index.parents.get(group[0].id) ?? []
        const values = parents.map((id) => along.get(id)).filter((value): value is number => value != null)
        if (values.length === 0) return Number.POSITIVE_INFINITY
        return values.reduce((sum, value) => sum + value, 0) / values.length
      }
      const delta = parentPos(a[1]) - parentPos(b[1])
      if (Number.isFinite(delta) && delta !== 0) return delta
      return a[0].localeCompare(b[0], 'sv')
    })

    let cursor = 0
    for (const [, group] of ordered) {
      const placed = new Set<string>()
      const sorted = [...group].sort((a, b) => (a.birthYear ?? 9999) - (b.birthYear ?? 9999))
      for (const person of sorted) {
        if (placed.has(person.id)) continue
        along.set(person.id, cursor + span / 2)
        placed.add(person.id)
        cursor += span + CARD_GAP
        for (const spouseId of index.spouses.get(person.id) ?? []) {
          const spouse = index.byId.get(spouseId)
          if (!spouse || spouse.generation !== generation || !visible.has(spouseId) || placed.has(spouseId)) {
            continue
          }
          along.set(spouseId, cursor + span / 2)
          placed.add(spouseId)
          cursor += span + CARD_GAP
        }
      }
      cursor += CARD_GAP
    }
  }
}

function separateGenerations(
  visible: Set<string>,
  index: FamilyIndex,
  along: Map<string, number>,
  size: { width: number; height: number },
  verticalTime: boolean,
) {
  const span = verticalTime ? size.width : size.height
  const gap = verticalTime ? CARD_GAP : DESKTOP_CARD_GAP
  const byGeneration = new Map<number, string[]>()
  for (const id of visible) {
    const generation = index.byId.get(id)?.generation
    if (generation == null) continue
    byGeneration.set(generation, [...(byGeneration.get(generation) ?? []), id])
  }

  for (const ids of byGeneration.values()) {
    ids.sort((a, b) => (along.get(a) ?? 0) - (along.get(b) ?? 0) || a.localeCompare(b))
    for (let i = 1; i < ids.length; i += 1) {
      const prev = along.get(ids[i - 1]) ?? 0
      const current = along.get(ids[i]) ?? 0
      const min = prev + span + gap
      if (current < min) along.set(ids[i], min)
    }
  }
}

function buildLinks(visible: Set<string>, relationships: RelationshipRecord[]): GraphLink[] {
  const links: GraphLink[] = []
  const seenSpouse = new Set<string>()
  for (const rel of relationships) {
    if (rel.type === 'sibling_of') continue
    if (!visible.has(rel.fromPersonId) || !visible.has(rel.toPersonId)) continue
    if (rel.type === 'spouse_of') {
      const key = [rel.fromPersonId, rel.toPersonId].sort().join('|')
      if (seenSpouse.has(key)) continue
      seenSpouse.add(key)
    }
    links.push({
      source: rel.fromPersonId,
      target: rel.toPersonId,
      type: rel.type,
      verificationStatus: rel.verificationStatus,
    })
  }
  return links
}

function recenterGenerations(
  nodes: GraphNode[],
  lineage: Set<string>,
  verticalTime: boolean,
) {
  const byGeneration = new Map<number, GraphNode[]>()
  for (const node of nodes) {
    if (node.kind !== 'person') continue
    byGeneration.set(node.generation, [...(byGeneration.get(node.generation) ?? []), node])
  }
  for (const group of byGeneration.values()) {
    const spine = group.filter((node) => lineage.has(node.id))
    const sample = spine.length > 0 ? spine : group
    const mid =
      sample.reduce((sum, node) => sum + (verticalTime ? node.x : node.y), 0) / sample.length
    for (const node of group) {
      if (verticalTime) node.x -= mid
      else node.y -= mid
    }
  }
}

function startFrameIds(focusId: string, index: FamilyIndex, visible: Set<string>) {
  const ids = new Set<string>()
  if (visible.has(focusId)) ids.add(focusId)
  for (const parentId of index.parents.get(focusId) ?? []) {
    if (visible.has(parentId)) ids.add(parentId)
  }
  for (const parentId of index.parents.get(focusId) ?? []) {
    for (const grandId of index.parents.get(parentId) ?? []) {
      if (visible.has(grandId)) ids.add(grandId)
    }
  }
  return [...ids]
}
