import type {
  PersonRecord,
  RelationshipRecord,
  TreePayload,
} from './types.ts'

export function yearOf(person: PersonRecord) {
  if (person.birthYear) return person.birthYear
  if (person.birthDate) {
    const match = person.birthDate.match(/(\d{4})/)
    if (match) return Number(match[1])
  }
  if (person.generation <= 0) return 2019
  return 2026 - person.generation * 28
}

export function deathYearOf(person: PersonRecord) {
  if (person.isLiving) return 2026
  if (person.deathYear) return person.deathYear
  if (person.deathDate) {
    const match = person.deathDate.match(/(\d{4})/)
    if (match) return Number(match[1])
  }
  return yearOf(person) + 70
}

export function isAliveInYear(person: PersonRecord, year: number) {
  return yearOf(person) <= year && deathYearOf(person) >= year
}

export function lifespanLabel(person: PersonRecord) {
  const birth = person.birthDate || person.birthYear || '?'
  if (person.isLiving) return `${birth} –`
  const death = person.deathDate || person.deathYear
  return death ? `${birth} – ${death}` : String(birth)
}

export function lifespanShort(person: PersonRecord) {
  const birth = person.birthYear ?? (person.birthDate?.match(/(\d{4})/)?.[1] ?? '')
  if (!birth) return ''
  if (person.isLiving) return `${birth}–`
  const death = person.deathYear ?? person.deathDate?.match(/(\d{4})/)?.[1]
  return death ? `${birth}–${death}` : String(birth)
}

export function relativesOf(
  personId: string,
  payload: TreePayload,
): {
  parents: PersonRecord[]
  children: PersonRecord[]
  spouses: PersonRecord[]
  siblings: PersonRecord[]
} {
  const byId = new Map(payload.people.map((person) => [person.id, person]))
  const parents: PersonRecord[] = []
  const children: PersonRecord[] = []
  const spouses: PersonRecord[] = []
  const siblings: PersonRecord[] = []

  for (const rel of payload.relationships) {
    if (rel.type === 'parent_of') {
      if (rel.toPersonId === personId) {
        const parent = byId.get(rel.fromPersonId)
        if (parent) parents.push(parent)
      }
      if (rel.fromPersonId === personId) {
        const child = byId.get(rel.toPersonId)
        if (child) children.push(child)
      }
    }
    if (rel.type === 'spouse_of') {
      if (rel.fromPersonId === personId) {
        const spouse = byId.get(rel.toPersonId)
        if (spouse) spouses.push(spouse)
      } else if (rel.toPersonId === personId) {
        const spouse = byId.get(rel.fromPersonId)
        if (spouse) spouses.push(spouse)
      }
    }
    if (rel.type === 'sibling_of') {
      if (rel.fromPersonId === personId) {
        const sibling = byId.get(rel.toPersonId)
        if (sibling) siblings.push(sibling)
      } else if (rel.toPersonId === personId) {
        const sibling = byId.get(rel.fromPersonId)
        if (sibling) siblings.push(sibling)
      }
    }
  }

  return { parents, children, spouses, siblings }
}

export function neighborhoodIds(
  personId: string,
  relationships: RelationshipRecord[],
) {
  const ids = new Set<string>([personId])
  for (const rel of relationships) {
    if (rel.fromPersonId === personId) ids.add(rel.toPersonId)
    if (rel.toPersonId === personId) ids.add(rel.fromPersonId)
  }
  return ids
}

export function matchesQuery(
  person: PersonRecord,
  query: string,
  payload: TreePayload,
) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const sourceBits = payload.personSources
    .filter((link) => link.personId === person.id)
    .map((link) => payload.sources.find((source) => source.id === link.sourceId))
    .filter(Boolean)
    .flatMap((source) => [source?.title, source?.archiveCode, source?.notes])

  const haystack = [
    person.displayName,
    person.firstName,
    person.middleNames,
    person.lastName,
    person.birthSurname,
    person.birthPlace,
    person.deathPlace,
    person.burialPlace,
    person.graveCode,
    person.occupation,
    person.summary,
    person.biographyMd,
    ...sourceBits,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()

  return haystack.includes(q)
}
