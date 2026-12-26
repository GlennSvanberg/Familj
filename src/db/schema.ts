import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

export const genderEnum = pgEnum('gender', ['male', 'female', 'unknown'])
export const branchEnum = pgEnum('family_branch', [
  'probant',
  'far_antilla',
  'far_svanberg_warn',
  'mor_morfar',
  'mor_mormor',
  'partner',
])
export const verificationStatusEnum = pgEnum('verification_status', [
  'verified',
  'partial',
  'lead',
])
export const relationshipTypeEnum = pgEnum('relationship_type', [
  'parent_of',
  'spouse_of',
  'sibling_of',
])
export const sourceTypeEnum = pgEnum('source_type', [
  'church_book',
  'grave_register',
  'museum',
  'family_oral',
  'probate',
  'census',
  'other',
])
export const eventTypeEnum = pgEnum('event_type', [
  'birth',
  'baptism',
  'marriage',
  'occupation',
  'residence',
  'death',
  'burial',
  'probate',
])

export const people = pgTable(
  'people',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    firstName: text('first_name').notNull(),
    middleNames: text('middle_names'),
    lastName: text('last_name'),
    birthSurname: text('birth_surname'),
    displayName: text('display_name').notNull(),
    gender: genderEnum('gender').notNull().default('unknown'),
    generation: integer('generation').notNull(),
    branch: branchEnum('branch').notNull(),
    birthDate: text('birth_date'),
    birthYear: integer('birth_year'),
    birthPlace: text('birth_place'),
    deathDate: text('death_date'),
    deathYear: integer('death_year'),
    deathPlace: text('death_place'),
    burialPlace: text('burial_place'),
    graveCode: text('grave_code'),
    occupation: text('occupation'),
    summary: text('summary'),
    biographyMd: text('biography_md'),
    openLeadsMd: text('open_leads_md'),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('verified'),
    isLiving: boolean('is_living').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex('people_slug_idx').on(table.slug)],
)

export const relationships = pgTable('relationships', {
  id: uuid('id').defaultRandom().primaryKey(),
  fromPersonId: uuid('from_person_id')
    .notNull()
    .references(() => people.id, { onDelete: 'cascade' }),
  toPersonId: uuid('to_person_id')
    .notNull()
    .references(() => people.id, { onDelete: 'cascade' }),
  type: relationshipTypeEnum('type').notNull(),
  startDate: text('start_date'),
  place: text('place'),
  notes: text('notes'),
  verificationStatus: verificationStatusEnum('verification_status')
    .notNull()
    .default('verified'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
})

export const sources = pgTable(
  'sources',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    archiveCode: text('archive_code'),
    sourceType: sourceTypeEnum('source_type').notNull().default('other'),
    url: text('url'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex('sources_slug_idx').on(table.slug)],
)

export const personSources = pgTable(
  'person_sources',
  {
    personId: uuid('person_id')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' }),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => sources.id, { onDelete: 'cascade' }),
    claim: text('claim'),
    excerpt: text('excerpt'),
  },
  (table) => [primaryKey({ columns: [table.personId, table.sourceId] })],
)

export const events = pgTable('events', {
  id: uuid('id').defaultRandom().primaryKey(),
  personId: uuid('person_id')
    .notNull()
    .references(() => people.id, { onDelete: 'cascade' }),
  type: eventTypeEnum('type').notNull(),
  date: text('date'),
  year: integer('year'),
  place: text('place'),
  title: text('title').notNull(),
  description: text('description'),
  sourceId: uuid('source_id').references(() => sources.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
})

export type Person = typeof people.$inferSelect
export type NewPerson = typeof people.$inferInsert
export type Relationship = typeof relationships.$inferSelect
export type Source = typeof sources.$inferSelect
export type PersonSource = typeof personSources.$inferSelect
export type LifeEvent = typeof events.$inferSelect
