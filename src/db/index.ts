import { config } from 'dotenv'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'

import * as schema from './schema.ts'

config({ path: ['.env.local', '.env'] })

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL saknas. Ange anslutningen till PostgreSQL.')
}

const globalForDb = globalThis as unknown as {
  svanbergPool?: pg.Pool
}

export const pool =
  globalForDb.svanbergPool ??
  new pg.Pool({
    connectionString,
    max: 10,
  })

if (process.env.NODE_ENV !== 'production') {
  globalForDb.svanbergPool = pool
}

export const db = drizzle(pool, { schema })
