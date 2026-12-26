import { config } from 'dotenv'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'

config({ path: ['.env.local', '.env'] })

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error('DATABASE_URL saknas.')
}

const pool = new pg.Pool({ connectionString: databaseUrl })
const db = drizzle(pool)

await migrate(db, { migrationsFolder: './drizzle' })
await pool.end()
console.log('Migrering klar.')
