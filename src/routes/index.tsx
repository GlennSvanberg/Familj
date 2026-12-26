import { createFileRoute } from '@tanstack/react-router'

import { Explorer } from '../components/Explorer.tsx'
import { fetchTree } from '../server/tree.functions.ts'

export const Route = createFileRoute('/')({
  loader: () => fetchTree(),
  component: Home,
})

function Home() {
  const payload = Route.useLoaderData()
  return <Explorer payload={payload} />
}
