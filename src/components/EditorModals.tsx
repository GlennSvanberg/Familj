import { useState } from 'react'

import {
  BRANCHES,
  BRANCH_LABELS,
  GENDERS,
  RELATIONSHIP_TYPES,
  SOURCE_TYPES,
  SOURCE_TYPE_LABELS,
  VERIFICATION_STATUSES,
  VERIFICATION_LABELS,
  type PersonInput,
  type PersonRecord,
  type RelationshipInput,
  type SourceInput,
  type TreePayload,
} from '../lib/types.ts'

export function PersonEditor({
  person,
  onClose,
  onSave,
}: {
  person?: PersonRecord | null
  onClose: () => void
  onSave: (input: { id?: string; person: PersonInput }) => Promise<void>
}) {
  const [form, setForm] = useState<PersonInput>({
    firstName: person?.firstName ?? '',
    middleNames: person?.middleNames ?? '',
    lastName: person?.lastName ?? '',
    birthSurname: person?.birthSurname ?? '',
    displayName: person?.displayName ?? '',
    gender: person?.gender ?? 'unknown',
    generation: person?.generation ?? 1,
    branch: person?.branch ?? 'probant',
    birthDate: person?.birthDate ?? '',
    birthYear: person?.birthYear ?? undefined,
    birthPlace: person?.birthPlace ?? '',
    deathDate: person?.deathDate ?? '',
    deathYear: person?.deathYear ?? undefined,
    deathPlace: person?.deathPlace ?? '',
    burialPlace: person?.burialPlace ?? '',
    graveCode: person?.graveCode ?? '',
    occupation: person?.occupation ?? '',
    summary: person?.summary ?? '',
    biographyMd: person?.biographyMd ?? '',
    openLeadsMd: person?.openLeadsMd ?? '',
    verificationStatus: person?.verificationStatus ?? 'verified',
    isLiving: person?.isLiving ?? false,
    slug: person?.slug,
  })

  return (
    <div className="modal-backdrop">
      <form
        className="modal"
        onSubmit={async (event) => {
          event.preventDefault()
          await onSave({ id: person?.id, person: form })
          onClose()
        }}
      >
        <h2>{person ? 'Redigera person' : 'Ny person'}</h2>
        <label>
          Förnamn
          <input
            required
            value={form.firstName}
            onChange={(e) => setForm({ ...form, firstName: e.target.value })}
          />
        </label>
        <label>
          Mellannamn
          <input
            value={form.middleNames ?? ''}
            onChange={(e) => setForm({ ...form, middleNames: e.target.value })}
          />
        </label>
        <label>
          Efternamn
          <input
            value={form.lastName ?? ''}
            onChange={(e) => setForm({ ...form, lastName: e.target.value })}
          />
        </label>
        <label>
          Generation
          <input
            type="number"
            value={form.generation}
            onChange={(e) => setForm({ ...form, generation: Number(e.target.value) })}
          />
        </label>
        <label>
          Gren
          <select
            value={form.branch}
            onChange={(e) => setForm({ ...form, branch: e.target.value as PersonInput['branch'] })}
          >
            {BRANCHES.map((branch) => (
              <option key={branch} value={branch}>
                {BRANCH_LABELS[branch]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={form.verificationStatus}
            onChange={(e) =>
              setForm({
                ...form,
                verificationStatus: e.target.value as PersonInput['verificationStatus'],
              })
            }
          >
            {VERIFICATION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {VERIFICATION_LABELS[status]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kön
          <select
            value={form.gender}
            onChange={(e) => setForm({ ...form, gender: e.target.value as PersonInput['gender'] })}
          >
            {GENDERS.map((gender) => (
              <option key={gender} value={gender}>
                {gender === 'male' ? 'Man' : gender === 'female' ? 'Kvinna' : 'Okänt'}
              </option>
            ))}
          </select>
        </label>
        <label>
          Födelseår
          <input
            type="number"
            value={form.birthYear ?? ''}
            onChange={(e) =>
              setForm({
                ...form,
                birthYear: e.target.value ? Number(e.target.value) : null,
              })
            }
          />
        </label>
        <label>
          Födelseplats
          <input
            value={form.birthPlace ?? ''}
            onChange={(e) => setForm({ ...form, birthPlace: e.target.value })}
          />
        </label>
        <label>
          Biografi
          <textarea
            rows={4}
            value={form.biographyMd ?? ''}
            onChange={(e) => setForm({ ...form, biographyMd: e.target.value })}
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={form.isLiving}
            onChange={(e) => setForm({ ...form, isLiving: e.target.checked })}
          />
          Levande
        </label>
        <div className="modal-actions">
          <button type="button" onClick={onClose}>
            Avbryt
          </button>
          <button type="submit">Spara</button>
        </div>
      </form>
    </div>
  )
}

export function RelationshipEditor({
  payload,
  onClose,
  onSave,
}: {
  payload: TreePayload
  onClose: () => void
  onSave: (input: RelationshipInput) => Promise<void>
}) {
  const [form, setForm] = useState<RelationshipInput>({
    fromPersonId: payload.people[0]?.id ?? '',
    toPersonId: payload.people[1]?.id ?? '',
    type: 'parent_of',
    verificationStatus: 'verified',
  })

  return (
    <div className="modal-backdrop">
      <form
        className="modal"
        onSubmit={async (event) => {
          event.preventDefault()
          await onSave(form)
          onClose()
        }}
      >
        <h2>Ny relation</h2>
        <label>
          Från
          <select
            value={form.fromPersonId}
            onChange={(e) => setForm({ ...form, fromPersonId: e.target.value })}
          >
            {payload.people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.displayName}
              </option>
            ))}
          </select>
        </label>
        <label>
          Till
          <select
            value={form.toPersonId}
            onChange={(e) => setForm({ ...form, toPersonId: e.target.value })}
          >
            {payload.people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.displayName}
              </option>
            ))}
          </select>
        </label>
        <label>
          Typ
          <select
            value={form.type}
            onChange={(e) =>
              setForm({ ...form, type: e.target.value as RelationshipInput['type'] })
            }
          >
            {RELATIONSHIP_TYPES.map((type) => (
              <option key={type} value={type}>
                {type === 'parent_of' ? 'Förälder till' : type === 'spouse_of' ? 'Gift med' : 'Syskon'}
              </option>
            ))}
          </select>
        </label>
        <label>
          Datum
          <input
            value={form.startDate ?? ''}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
          />
        </label>
        <div className="modal-actions">
          <button type="button" onClick={onClose}>
            Avbryt
          </button>
          <button type="submit">Spara</button>
        </div>
      </form>
    </div>
  )
}

export function SourceEditor({
  onClose,
  onSave,
}: {
  onClose: () => void
  onSave: (input: SourceInput) => Promise<void>
}) {
  const [form, setForm] = useState<SourceInput>({
    title: '',
    sourceType: 'church_book',
  })
  return (
    <div className="modal-backdrop">
      <form
        className="modal"
        onSubmit={async (event) => {
          event.preventDefault()
          await onSave(form)
          onClose()
        }}
      >
        <h2>Ny källa</h2>
        <label>
          Titel
          <input
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </label>
        <label>
          Arkivkod
          <input
            value={form.archiveCode ?? ''}
            onChange={(e) => setForm({ ...form, archiveCode: e.target.value })}
          />
        </label>
        <label>
          Typ
          <select
            value={form.sourceType}
            onChange={(e) =>
              setForm({ ...form, sourceType: e.target.value as SourceInput['sourceType'] })
            }
          >
            {SOURCE_TYPES.map((type) => (
              <option key={type} value={type}>
                {SOURCE_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </label>
        <label>
          URL
          <input
            value={form.url ?? ''}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
          />
        </label>
        <div className="modal-actions">
          <button type="button" onClick={onClose}>
            Avbryt
          </button>
          <button type="submit">Spara</button>
        </div>
      </form>
    </div>
  )
}
