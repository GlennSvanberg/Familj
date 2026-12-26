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
