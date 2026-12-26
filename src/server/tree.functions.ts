import { createServerFn } from '@tanstack/react-start'

import type {
  PersonInput,
  RelationshipInput,
  SourceInput,
} from '../lib/types.ts'
import {
  createPerson,
  createRelationship,
  createSource,
  getTreePayload,
  updatePerson,
} from '../db/queries.server.ts'

export const fetchTree = createServerFn({ method: 'GET' }).handler(async () => {
  return getTreePayload()
})

export const savePerson = createServerFn({ method: 'POST' })
  .validator((data: { id?: string; person: PersonInput }) => data)
  .handler(async ({ data }) => {
    if (data.id) return updatePerson(data.id, data.person)
    return createPerson(data.person)
  })

export const saveRelationship = createServerFn({ method: 'POST' })
  .validator((data: RelationshipInput) => data)
  .handler(async ({ data }) => createRelationship(data))

export const saveSource = createServerFn({ method: 'POST' })
  .validator((data: SourceInput) => data)
  .handler(async ({ data }) => createSource(data))
