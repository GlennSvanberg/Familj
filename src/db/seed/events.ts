import type { EventType } from '../../lib/types.ts'
import { allSeedPeople } from './index-people.ts'
import { seedRelationships } from './relationships.ts'

export type SeedEvent = {
  personSlug: string
  type: EventType
  date?: string
  year?: number
  place?: string
  title: string
  description?: string
  sourceSlug?: string
}

function yearFrom(date?: string, year?: number) {
  if (year) return year
  if (!date) return undefined
  const match = date.match(/(\d{4})/)
  return match ? Number(match[1]) : undefined
}

export function buildSeedEvents(): SeedEvent[] {
  const events: SeedEvent[] = []

  for (const person of allSeedPeople) {
    if (person.birthDate || person.birthYear || person.birthPlace) {
      events.push({
        personSlug: person.slug,
        type: 'birth',
        date: person.birthDate,
        year: yearFrom(person.birthDate, person.birthYear),
        place: person.birthPlace,
        title: `Födelse – ${person.displayName}`,
        sourceSlug: person.sourceSlugs?.[0],
      })
    }
    if (person.deathDate || person.deathYear || person.deathPlace) {
      events.push({
        personSlug: person.slug,
        type: 'death',
        date: person.deathDate,
        year: yearFrom(person.deathDate, person.deathYear),
        place: person.deathPlace,
        title: `Död – ${person.displayName}`,
        sourceSlug: person.sourceSlugs?.[0],
      })
    }
    if (person.burialPlace || person.graveCode) {
      events.push({
        personSlug: person.slug,
        type: 'burial',
        place: person.burialPlace,
        title: `Gravsättning – ${person.displayName}`,
        description: person.graveCode ? `Grav: ${person.graveCode}` : undefined,
        sourceSlug: person.sourceSlugs?.find((slug) => slug.includes('grav')),
      })
    }
    if (person.occupation) {
      events.push({
        personSlug: person.slug,
        type: 'occupation',
        place: person.birthPlace,
        title: person.occupation,
        sourceSlug: person.sourceSlugs?.[0],
      })
    }
  }

  for (const rel of seedRelationships) {
    if (rel.type !== 'spouse_of' || !rel.startDate) continue
    events.push({
      personSlug: rel.from,
      type: 'marriage',
      date: rel.startDate,
      year: yearFrom(rel.startDate),
      place: rel.place,
      title: 'Vigsel',
      description: rel.notes,
    })
    events.push({
      personSlug: rel.to,
      type: 'marriage',
      date: rel.startDate,
      year: yearFrom(rel.startDate),
      place: rel.place,
      title: 'Vigsel',
      description: rel.notes,
    })
  }

  events.push({
    personSlug: 'glenn-tomas-svanberg',
    type: 'residence',
    place: 'Fjällbacka, Tanums kommun',
    title: 'Uppväxt i Fjällbacka',
  })
  events.push({
    personSlug: 'glenn-tomas-svanberg',
    type: 'residence',
    place: 'Uddevalla (Norra Hamngatan 11 och Göteborgsvägen 8)',
    title: 'Bosatt i Uddevalla',
  })
  events.push({
    personSlug: 'glenn-tomas-svanberg',
    type: 'residence',
    place: 'Länsmansgården, Göteborg',
    title: 'Bosatt i Göteborg',
  })
  events.push({
    personSlug: 'tomas-stefan-svanberg',
    type: 'residence',
    date: '1981-07-03',
    year: 1981,
    place: 'Torp Sörgården 1, Fjällbacka',
    title: 'Bosatt på Torp Sörgården 1',
  })
  events.push({
    personSlug: 'gunilla-agnes-linnea-svanberg',
    type: 'residence',
    place: 'Torp Sörgården 3, Fjällbacka',
    title: 'Bosatt på Torp Sörgården 3',
  })
  events.push({
    personSlug: 'doris-marianne-petersen',
    type: 'burial',
    date: '2021-04-13',
    year: 2021,
    place: 'Kville minneslund',
    title: 'Gravsatt i Kville minneslund',
    sourceSlug: 'doris-petersen-grav',
  })
  events.push({
    personSlug: 'ellen-kristina-larsson',
    type: 'baptism',
    date: '1905-07-02',
    year: 1905,
    place: 'Svarteborg',
    title: 'Dop',
    sourceSlug: 'svarteborg-c8',
  })
  events.push({
    personSlug: 'pehr-hansson',
    type: 'baptism',
    date: '1787-11-04',
    year: 1787,
    place: 'Tanum',
    title: 'Dop',
    sourceSlug: 'tanum-f3',
  })
  events.push({
    personSlug: 'karl-nilsson',
    type: 'probate',
    date: '1888-06-21',
    year: 1888,
    place: 'Tanums häradsrätt',
    title: 'Bouppteckning',
    sourceSlug: 'tanum-bou',
  })
  events.push({
    personSlug: 'anna-katrina-engstrom',
    type: 'probate',
    date: '1890-04-18',
    year: 1890,
    place: 'Tanums häradsrätt',
    title: 'Bouppteckning',
    sourceSlug: 'tanum-bou',
  })

  return events
}
