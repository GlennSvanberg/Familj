import { seedAncestorPeople } from './people-ancestors.ts'
import { seedOlderPeople } from './people-older.ts'
import { seedOldestPeople } from './people-oldest.ts'
import { seedPeople } from './people.ts'

export const allSeedPeople = [
  ...seedPeople,
  ...seedAncestorPeople,
  ...seedOlderPeople,
  ...seedOldestPeople,
]
