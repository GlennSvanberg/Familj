import { eq, sql } from 'drizzle-orm'

import type {
  PersonInput,
  RelationshipInput,
  SourceInput,
  TreePayload,
} from '../lib/types.ts'
import { db } from './index.ts'
import {
  events,
  people,
  personSources,
  relationships,
  sources,
} from './schema.ts'

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export async function getTreePayload(): Promise<TreePayload> {
  const [peopleRows, relationshipRows, sourceRows, personSourceRows, eventRows] =
    await Promise.all([
      db.select().from(people),
      db.select().from(relationships),
      db.select().from(sources),
      db.select().from(personSources),
      db.select().from(events),
    ])

  return {
    people: peopleRows,
    relationships: relationshipRows,
    sources: sourceRows,
    personSources: personSourceRows,
    events: eventRows,
  }
}

export async function pingDatabase() {
  await db.execute(sql`select 1`)
}

export async function createPerson(input: PersonInput) {
  const displayName =
    input.displayName?.trim() ||
    [input.firstName, input.middleNames, input.lastName].filter(Boolean).join(' ')
  const slug = input.slug?.trim() || slugify(displayName)
  const [created] = await db
    .insert(people)
    .values({
      ...input,
      slug,
      displayName,
      middleNames: input.middleNames ?? null,
      lastName: input.lastName ?? null,
      birthSurname: input.birthSurname ?? null,
      birthDate: input.birthDate ?? null,
      birthYear: input.birthYear ?? null,
      birthPlace: input.birthPlace ?? null,
      deathDate: input.deathDate ?? null,
      deathYear: input.deathYear ?? null,
      deathPlace: input.deathPlace ?? null,
      burialPlace: input.burialPlace ?? null,
      graveCode: input.graveCode ?? null,
      occupation: input.occupation ?? null,
      summary: input.summary ?? null,
      biographyMd: input.biographyMd ?? null,
      openLeadsMd: input.openLeadsMd ?? null,
    })
    .returning()
  return created
}

export async function updatePerson(id: string, input: PersonInput) {
  const displayName =
    input.displayName?.trim() ||
    [input.firstName, input.middleNames, input.lastName].filter(Boolean).join(' ')
  const [updated] = await db
    .update(people)
    .set({
      ...input,
      displayName,
      slug: input.slug?.trim() || slugify(displayName),
      updatedAt: new Date(),
    })
    .where(eq(people.id, id))
    .returning()
  return updated
}

export async function createRelationship(input: RelationshipInput) {
  const [created] = await db.insert(relationships).values(input).returning()
  return created
}

export async function createSource(input: SourceInput) {
  const slug = input.slug?.trim() || slugify(input.title)
  const [created] = await db
    .insert(sources)
    .values({
      slug,
      title: input.title,
      archiveCode: input.archiveCode ?? null,
      sourceType: input.sourceType,
      url: input.url ?? null,
      notes: input.notes ?? null,
    })
    .returning()
  return created
}
