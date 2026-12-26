import { config } from 'dotenv'
import { eq, like, or } from 'drizzle-orm'

import { db, pool } from './index.ts'
import { events, people, personSources, relationships, sources } from './schema.ts'
import { buildSeedEvents } from './seed/events.ts'
import { allSeedPeople } from './seed/index-people.ts'
import { seedRelationships } from './seed/relationships.ts'
import { seedSources } from './seed/sources.ts'

config({ path: ['.env.local', '.env'] })

async function removeRetiredPeople() {
  const retired = await db
    .select({ id: people.id, slug: people.slug })
    .from(people)
    .where(or(like(people.slug, 'weronika%'), like(people.slug, 'leia%')))

  for (const person of retired) {
    await db.delete(people).where(eq(people.id, person.id))
  }

  if (retired.length > 0) {
    console.log(
      `Tog bort ${retired.length} tidigare personer: ${retired.map((person) => person.slug).join(', ')}`,
    )
  }
}

async function seed() {
  await removeRetiredPeople()

  const sourceIds = new Map<string, string>()
  for (const source of seedSources) {
    const existing = await db.query.sources.findFirst({
      where: eq(sources.slug, source.slug),
    })
    if (existing) {
      await db
        .update(sources)
        .set({
          title: source.title,
          archiveCode: source.archiveCode ?? null,
          sourceType: source.sourceType,
          url: source.url ?? null,
          notes: source.notes ?? null,
          updatedAt: new Date(),
        })
        .where(eq(sources.id, existing.id))
      sourceIds.set(source.slug, existing.id)
    } else {
      const [created] = await db
        .insert(sources)
        .values({
          slug: source.slug,
          title: source.title,
          archiveCode: source.archiveCode ?? null,
          sourceType: source.sourceType,
          url: source.url ?? null,
          notes: source.notes ?? null,
        })
        .returning()
      sourceIds.set(source.slug, created.id)
    }
  }

  const personIds = new Map<string, string>()
  for (const person of allSeedPeople) {
    const values = {
      slug: person.slug,
      firstName: person.firstName,
      middleNames: person.middleNames ?? null,
      lastName: person.lastName ?? null,
      birthSurname: person.birthSurname ?? null,
      displayName: person.displayName,
      gender: person.gender,
      generation: person.generation,
      branch: person.branch,
      birthDate: person.birthDate ?? null,
      birthYear: person.birthYear ?? null,
      birthPlace: person.birthPlace ?? null,
      deathDate: person.deathDate ?? null,
      deathYear: person.deathYear ?? null,
      deathPlace: person.deathPlace ?? null,
      burialPlace: person.burialPlace ?? null,
      graveCode: person.graveCode ?? null,
      occupation: person.occupation ?? null,
      summary: person.summary ?? null,
      biographyMd: person.biographyMd ?? person.summary ?? null,
      openLeadsMd: person.openLeadsMd ?? null,
      verificationStatus: person.verificationStatus,
      isLiving: person.isLiving,
      updatedAt: new Date(),
    }

    const existing = await db.query.people.findFirst({
      where: eq(people.slug, person.slug),
    })
    if (existing) {
      await db.update(people).set(values).where(eq(people.id, existing.id))
      personIds.set(person.slug, existing.id)
    } else {
      const [created] = await db.insert(people).values(values).returning()
      personIds.set(person.slug, created.id)
    }
  }

  const seededPersonIds = [...personIds.values()]
  if (seededPersonIds.length > 0) {
    await db.delete(relationships)
    await db.delete(events)
    await db.delete(personSources)
  }

  for (const person of allSeedPeople) {
    const personId = personIds.get(person.slug)
    if (!personId) continue
    for (const sourceSlug of person.sourceSlugs ?? []) {
      const sourceId = sourceIds.get(sourceSlug)
      if (!sourceId) continue
      await db.insert(personSources).values({
        personId,
        sourceId,
        claim: person.summary ?? person.displayName,
      })
    }
  }

  for (const rel of seedRelationships) {
    const fromPersonId = personIds.get(rel.from)
    const toPersonId = personIds.get(rel.to)
    if (!fromPersonId || !toPersonId) {
      throw new Error(`Saknad person i relation: ${rel.from} -> ${rel.to}`)
    }
    await db.insert(relationships).values({
      fromPersonId,
      toPersonId,
      type: rel.type,
      startDate: rel.startDate ?? null,
      place: rel.place ?? null,
      notes: rel.notes ?? null,
      verificationStatus: rel.verificationStatus ?? 'verified',
    })
  }

  for (const event of buildSeedEvents()) {
    const personId = personIds.get(event.personSlug)
    if (!personId) continue
    await db.insert(events).values({
      personId,
      type: event.type,
      date: event.date ?? null,
      year: event.year ?? null,
      place: event.place ?? null,
      title: event.title,
      description: event.description ?? null,
      sourceId: event.sourceSlug ? (sourceIds.get(event.sourceSlug) ?? null) : null,
    })
  }

  console.log(
    `Seed klar: ${allSeedPeople.length} personer, ${seedRelationships.length} relationer, ${seedSources.length} källor.`,
  )
}

await seed()
await pool.end()
