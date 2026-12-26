import type { PersonRecord, RelationshipRecord } from './types.ts'

export type FamilyIndex = {
  byId: Map<string, PersonRecord>
  parents: Map<string, string[]>
  children: Map<string, string[]>
  spouses: Map<string, string[]>
  siblings: Map<string, string[]>
}

export function familyKey(parentIds: string[]) {
  return [...parentIds].sort().join('|')
}

export function buildFamilyIndex(
  people: PersonRecord[],
  relationships: RelationshipRecord[],
): FamilyIndex {
  const byId = new Map(people.map((person) => [person.id, person]))
  const parents = new Map<string, string[]>()
  const children = new Map<string, string[]>()
  const spouses = new Map<string, string[]>()

  const add = (map: Map<string, string[]>, key: string, value: string) => {
    const list = map.get(key) ?? []
    if (!list.includes(value)) list.push(value)
    map.set(key, list)
  }

  for (const rel of relationships) {
    if (!byId.has(rel.fromPersonId) || !byId.has(rel.toPersonId)) continue
    if (rel.type === 'parent_of') {
      add(parents, rel.toPersonId, rel.fromPersonId)
      add(children, rel.fromPersonId, rel.toPersonId)
    }
    if (rel.type === 'spouse_of') {
      add(spouses, rel.fromPersonId, rel.toPersonId)
      add(spouses, rel.toPersonId, rel.fromPersonId)
    }
  }

  const siblings = new Map<string, string[]>()
  const units = new Map<string, string[]>()
  for (const person of people) {
    const parentIds = parents.get(person.id) ?? []
    if (parentIds.length === 0) continue
    const key = familyKey(parentIds)
    units.set(key, [...(units.get(key) ?? []), person.id])
  }
  for (const group of units.values()) {
    for (const id of group) {
      siblings.set(
        id,
        group.filter((other) => other !== id),
      )
    }
  }

  const byBirth = (a: string, b: string) => {
    const left = byId.get(a)
    const right = byId.get(b)
    const year = (left?.birthYear ?? 9999) - (right?.birthYear ?? 9999)
    if (year !== 0) return year
    return (left?.displayName ?? '').localeCompare(right?.displayName ?? '', 'sv')
  }

  for (const map of [parents, children, spouses, siblings]) {
    for (const [key, list] of map) {
      map.set(key, [...list].sort(byBirth))
    }
  }

  for (const [id, list] of parents) {
    parents.set(
      id,
      [...list].sort((a, b) => {
        const rank = (personId: string) => {
          const gender = byId.get(personId)?.gender
          if (gender === 'male') return 0
          if (gender === 'female') return 1
          return 2
        }
        return rank(a) - rank(b) || byBirth(a, b)
      }),
    )
  }

  return { byId, parents, children, spouses, siblings }
}

export function ancestorIds(focusId: string, index: FamilyIndex) {
  const ids = new Set<string>()
  const stack = [focusId]
  while (stack.length > 0) {
    const id = stack.pop()
    if (!id || ids.has(id) || !index.byId.has(id)) continue
    ids.add(id)
    for (const parentId of index.parents.get(id) ?? []) stack.push(parentId)
  }
  return ids
}

export function hiddenSiblingsOf(personId: string, visible: Set<string>, index: FamilyIndex) {
  return (index.siblings.get(personId) ?? []).filter((id) => !visible.has(id))
}

export function familyKeyForPerson(personId: string, index: FamilyIndex) {
  const parentIds = index.parents.get(personId) ?? []
  return parentIds.length > 0 ? familyKey(parentIds) : null
}

export function visiblePedigreeIds(
  focusId: string,
  index: FamilyIndex,
  showSiblings: boolean,
  expandedFamilyKeys: Iterable<string>,
) {
  const visible = ancestorIds(focusId, index)
  const expanded = new Set(expandedFamilyKeys)

  for (const id of [...visible]) {
    for (const spouseId of index.spouses.get(id) ?? []) {
      if (index.byId.has(spouseId) && ancestorIds(focusId, index).has(spouseId)) {
        visible.add(spouseId)
      }
    }
  }

  const pedigree = new Set(visible)
  for (const id of pedigree) {
    const key = familyKeyForPerson(id, index)
    if (!key) continue
    if (!showSiblings && !expanded.has(key)) continue
    for (const siblingId of index.siblings.get(id) ?? []) {
      visible.add(siblingId)
      for (const spouseId of index.spouses.get(siblingId) ?? []) {
        if (index.byId.has(spouseId)) visible.add(spouseId)
      }
    }
  }

  return visible
}

export function closeKinIds(personId: string, index: FamilyIndex) {
  const ids = new Set<string>([personId])
  for (const id of index.parents.get(personId) ?? []) ids.add(id)
  for (const id of index.children.get(personId) ?? []) ids.add(id)
  for (const id of index.spouses.get(personId) ?? []) ids.add(id)
  for (const id of index.siblings.get(personId) ?? []) ids.add(id)
  return ids
}

export type LineageHighlight = {
  personIds: Set<string>
  active: boolean
}

function addParentPair(personId: string, index: FamilyIndex, ids: Set<string>) {
  const parents = index.parents.get(personId) ?? []
  for (const parentId of parents) ids.add(parentId)
  if (parents.length >= 2) {
    for (const parentId of parents) {
      for (const spouseId of index.spouses.get(parentId) ?? []) {
        if (parents.includes(spouseId)) ids.add(spouseId)
      }
    }
  }
}

function addDescendantsOnLine(
  rootId: string,
  focusLine: Set<string>,
  index: FamilyIndex,
  ids: Set<string>,
) {
  const stack = [rootId]
  const seen = new Set<string>()
  while (stack.length > 0) {
    const id = stack.pop()
    if (!id || seen.has(id)) continue
    seen.add(id)
    if (id !== rootId && !focusLine.has(id)) continue
    ids.add(id)
    for (const childId of index.children.get(id) ?? []) {
      if (focusLine.has(childId)) stack.push(childId)
    }
  }
}

function neighborsOf(personId: string, index: FamilyIndex) {
  return [
    ...(index.parents.get(personId) ?? []),
    ...(index.children.get(personId) ?? []),
    ...(index.spouses.get(personId) ?? []),
    ...(index.siblings.get(personId) ?? []),
  ]
}

function pathToFocusLine(selectedId: string, focusLine: Set<string>, index: FamilyIndex) {
  const prev = new Map<string, string | null>([[selectedId, null]])
  const queue = [selectedId]
  let meeting: string | null = null

  while (queue.length > 0) {
    const id = queue.shift()
    if (!id) continue
    if (focusLine.has(id)) {
      meeting = id
      break
    }
    for (const next of neighborsOf(id, index)) {
      if (prev.has(next) || !index.byId.has(next)) continue
      prev.set(next, id)
      queue.push(next)
    }
  }

  if (!meeting) return { meeting: null, climb: [selectedId] }

  const climb: string[] = []
  let cursor: string | null = meeting
  while (cursor) {
    climb.push(cursor)
    cursor = prev.get(cursor) ?? null
  }
  climb.reverse()
  return { meeting, climb }
}

export function lineageToFocus(
  selectedId: string | null,
  focusId: string,
  index: FamilyIndex,
): LineageHighlight {
  const personIds = new Set<string>()
  if (!selectedId || !index.byId.has(selectedId) || !index.byId.has(focusId)) {
    return { personIds, active: false }
  }

  const focusLine = ancestorIds(focusId, index)
  personIds.add(selectedId)

  if (selectedId === focusId) {
    personIds.add(focusId)
    return { personIds, active: true }
  }

  if (focusLine.has(selectedId)) {
    addDescendantsOnLine(selectedId, focusLine, index, personIds)
    personIds.add(focusId)
    return { personIds, active: true }
  }

  const { meeting, climb } = pathToFocusLine(selectedId, focusLine, index)
  for (const id of climb) personIds.add(id)

  addParentPair(selectedId, index, personIds)
  for (const id of climb) {
    if (id === selectedId) continue
    const selectedParents = index.parents.get(selectedId) ?? []
    if (selectedParents.includes(id) || (index.siblings.get(selectedId) ?? []).includes(id)) {
      addParentPair(selectedId, index, personIds)
    }
    if ((index.siblings.get(id) ?? []).some((siblingId) => climb.includes(siblingId) || siblingId === selectedId)) {
      addParentPair(id, index, personIds)
    }
  }

  if (meeting) {
    const meetingParents = index.parents.get(meeting) ?? []
    if (meetingParents.some((parentId) => climb.includes(parentId) || personIds.has(parentId))) {
      addParentPair(meeting, index, personIds)
    }
    if ((index.siblings.get(meeting) ?? []).includes(selectedId)) {
      addParentPair(meeting, index, personIds)
    }
    addDescendantsOnLine(meeting, focusLine, index, personIds)
  }

  for (const id of [...personIds]) {
    const siblingOnLine = (index.siblings.get(id) ?? []).some(
      (siblingId) => focusLine.has(siblingId) && (personIds.has(siblingId) || siblingId === meeting),
    )
    if (siblingOnLine) addParentPair(id, index, personIds)
    if (focusLine.has(id)) {
      const sideSibling = (index.siblings.get(id) ?? []).some(
        (siblingId) => personIds.has(siblingId) && !focusLine.has(siblingId),
      )
      if (sideSibling) addParentPair(id, index, personIds)
    }
  }

  personIds.add(focusId)
  return { personIds, active: true }
}

export function linkOnLineage(sourceId: string, targetId: string, personIds: Set<string>) {
  return personIds.has(sourceId) && personIds.has(targetId)
}
