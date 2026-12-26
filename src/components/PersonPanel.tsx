import { useState } from 'react'
import Markdown from 'react-markdown'

import { lifespanLabel, relativesOf } from '../lib/family.ts'
import type { PersonRecord, TreePayload } from '../lib/types.ts'

type Props = {
  person: PersonRecord
  payload: TreePayload
  onFocus: (id: string) => void
  onExplore?: (id: string) => void
  onEdit: () => void
  onClose: () => void
  sheetExpanded?: boolean
  onToggleSheet?: () => void
}

export function PersonPanel({
  person,
  payload,
  onFocus,
  onExplore,
  onEdit,
  onClose,
  sheetExpanded = false,
  onToggleSheet,
}: Props) {
  const relatives = relativesOf(person.id, payload)
  const sourceLinks = payload.personSources.filter((link) => link.personId === person.id)
  const [sourcesOpen, setSourcesOpen] = useState(false)
  const places = [person.birthPlace, person.deathPlace].filter(Boolean).join(' · ')

  return (
    <aside className="person-panel">
      <div className="panel-handle" />
      {onToggleSheet ? (
        <button type="button" className="sheet-expand" onClick={onToggleSheet}>
          {sheetExpanded ? 'Visa mindre' : 'Visa mer'}
        </button>
      ) : null}

      <header className="panel-head">
        <div>
          <h2>{person.displayName}</h2>
          <p className="quiet-line">
            {[lifespanLabel(person), places].filter(Boolean).join(' · ')}
          </p>
          {person.occupation ? <p className="occupation">{person.occupation}</p> : null}
        </div>
        <button type="button" className="text-button" onClick={onClose}>
          Stäng
        </button>
      </header>

      {onExplore ? (
        <button type="button" className="text-button explore-branch" onClick={() => onExplore(person.id)}>
          Utforska den här grenen
        </button>
      ) : null}

      <section>
        <h3>Närmaste familj</h3>
        <RelativeGroup title="Föräldrar" people={relatives.parents} onFocus={onFocus} />
        <RelativeGroup title="Partner" people={relatives.spouses} onFocus={onFocus} />
        <RelativeGroup title="Barn" people={relatives.children} onFocus={onFocus} />
        <RelativeGroup title="Syskon" people={relatives.siblings} onFocus={onFocus} />
        {relatives.parents.length +
          relatives.spouses.length +
          relatives.children.length +
          relatives.siblings.length ===
        0 ? (
          <p className="muted">Inga registrerade släktingar.</p>
        ) : null}
      </section>

      {person.biographyMd || person.summary ? (
        <section>
          <h3>Berättelse</h3>
          <div className="md">
            <Markdown>{person.biographyMd || person.summary || ''}</Markdown>
          </div>
        </section>
      ) : null}

      {sourceLinks.length > 0 ? (
        <section>
          <button
            type="button"
            className="text-button"
            onClick={() => setSourcesOpen((open) => !open)}
          >
            Källor {sourcesOpen ? '−' : '+'}
          </button>
          {sourcesOpen ? (
            <ul className="source-list">
              {sourceLinks.map((link) => {
                const source = payload.sources.find((item) => item.id === link.sourceId)
                if (!source) return null
                return (
                  <li key={`${link.personId}-${link.sourceId}`}>
                    <span>{source.archiveCode || source.title}</span>
                    {source.url ? (
                      <a href={source.url} target="_blank" rel="noreferrer">
                        {source.title}
                      </a>
                    ) : (
                      <span className="muted">{source.title}</span>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : null}
        </section>
      ) : null}

      <button type="button" className="text-button edit-link" onClick={onEdit}>
        Redigera
      </button>
    </aside>
  )
}

function RelativeGroup({
  title,
  people,
  onFocus,
}: {
  title: string
  people: PersonRecord[]
  onFocus: (id: string) => void
}) {
  if (people.length === 0) return null
  return (
    <div className="relative-group">
      <p className="relative-label">{title}</p>
      <ul>
        {people.map((person) => (
          <li key={person.id}>
            <button type="button" onClick={() => onFocus(person.id)}>
              {person.displayName}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
