export const BRANCHES = [
  'probant',
  'far_antilla',
  'far_svanberg_warn',
  'mor_morfar',
  'mor_mormor',
  'partner',
] as const

export const VERIFICATION_STATUSES = ['verified', 'partial', 'lead'] as const
export const GENDERS = ['male', 'female', 'unknown'] as const
export const RELATIONSHIP_TYPES = ['parent_of', 'spouse_of', 'sibling_of'] as const
export const SOURCE_TYPES = [
  'church_book',
  'grave_register',
  'museum',
  'family_oral',
  'probate',
  'census',
  'other',
] as const
export const EVENT_TYPES = [
  'birth',
  'baptism',
  'marriage',
  'occupation',
  'residence',
  'death',
  'burial',
  'probate',
] as const

export type Branch = (typeof BRANCHES)[number]
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number]
export type Gender = (typeof GENDERS)[number]
export type RelationshipType = (typeof RELATIONSHIP_TYPES)[number]
export type SourceType = (typeof SOURCE_TYPES)[number]
export type EventType = (typeof EVENT_TYPES)[number]

export const BRANCH_LABELS: Record<Branch, string> = {
  probant: 'Probant',
  far_antilla: 'Far · Antilla',
  far_svanberg_warn: 'Far · Svanberg, Sjöman & Wärn',
  mor_morfar: 'Mor · Morfar (Träsvall & Torp)',
  mor_mormor: 'Mor · Mormor (Duesgård, Tanum & Svarteborg)',
  partner: 'Partner & ingifta',
}

export const BRANCH_COLORS: Record<Branch, string> = {
  probant: '#f5c542',
  far_antilla: '#4cc9f0',
  far_svanberg_warn: '#2dd4bf',
  mor_morfar: '#fb923c',
  mor_mormor: '#f472b6',
  partner: '#a78bfa',
}

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  verified: 'Verifierat',
  partial: 'Delvis belagt',
  lead: 'Öppet spår',
}

export const RELATIONSHIP_LABELS: Record<RelationshipType, string> = {
  parent_of: 'Förälder',
  spouse_of: 'Gift',
  sibling_of: 'Syskon',
}

export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  church_book: 'Kyrkbok',
  grave_register: 'Gravregister',
  museum: 'Museum',
  family_oral: 'Familj / muntligt',
  probate: 'Bouppteckning',
  census: 'Husförhör / folkräkning',
  other: 'Övrigt',
}

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  birth: 'Födelse',
  baptism: 'Dop',
  marriage: 'Vigsel',
  occupation: 'Yrke',
  residence: 'Bosättning',
  death: 'Död',
  burial: 'Gravsättning',
  probate: 'Bouppteckning',
}

export type PersonRecord = {
  id: string
  slug: string
  firstName: string
  middleNames: string | null
  lastName: string | null
  birthSurname: string | null
  displayName: string
  gender: Gender
  generation: number
  branch: Branch
  birthDate: string | null
  birthYear: number | null
  birthPlace: string | null
  deathDate: string | null
  deathYear: number | null
  deathPlace: string | null
  burialPlace: string | null
  graveCode: string | null
  occupation: string | null
  summary: string | null
  biographyMd: string | null
  openLeadsMd: string | null
  verificationStatus: VerificationStatus
  isLiving: boolean
}

export type RelationshipRecord = {
  id: string
  fromPersonId: string
  toPersonId: string
  type: RelationshipType
  startDate: string | null
  place: string | null
  notes: string | null
  verificationStatus: VerificationStatus
}

export type SourceRecord = {
  id: string
  slug: string
  title: string
  archiveCode: string | null
  sourceType: SourceType
  url: string | null
  notes: string | null
}

export type PersonSourceRecord = {
  personId: string
  sourceId: string
  claim: string | null
  excerpt: string | null
}

export type EventRecord = {
  id: string
  personId: string
  type: EventType
  date: string | null
  year: number | null
  place: string | null
  title: string
  description: string | null
  sourceId: string | null
}

export type TreePayload = {
  people: PersonRecord[]
  relationships: RelationshipRecord[]
  sources: SourceRecord[]
  personSources: PersonSourceRecord[]
  events: EventRecord[]
}

export type PersonInput = {
  slug?: string
  firstName: string
  middleNames?: string | null
  lastName?: string | null
  birthSurname?: string | null
  displayName?: string
  gender: Gender
  generation: number
  branch: Branch
  birthDate?: string | null
  birthYear?: number | null
  birthPlace?: string | null
  deathDate?: string | null
  deathYear?: number | null
  deathPlace?: string | null
  burialPlace?: string | null
  graveCode?: string | null
  occupation?: string | null
  summary?: string | null
  biographyMd?: string | null
  openLeadsMd?: string | null
  verificationStatus: VerificationStatus
  isLiving: boolean
}

export type RelationshipInput = {
  fromPersonId: string
  toPersonId: string
  type: RelationshipType
  startDate?: string | null
  place?: string | null
  notes?: string | null
  verificationStatus: VerificationStatus
}

export type SourceInput = {
  slug?: string
  title: string
  archiveCode?: string | null
  sourceType: SourceType
  url?: string | null
  notes?: string | null
}
