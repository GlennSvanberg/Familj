import { createFileRoute } from '@tanstack/react-router'

import { pingDatabase } from '../../db/queries.server.ts'

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: async () => {
        try {
          await pingDatabase()
          return Response.json({
            ok: true,
            service: 'slakten-svanberg',
            domain: 'familj.glennsvanberg.se',
            database: 'up',
          })
        } catch (error) {
          return Response.json(
            {
              ok: false,
              service: 'slakten-svanberg',
              database: 'down',
              error: error instanceof Error ? error.message : 'unknown',
            },
            { status: 503 },
          )
        }
      },
    },
  },
})
