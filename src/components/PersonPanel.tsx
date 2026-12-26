import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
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
  onExpandSheet?: () => void
  onCollapseSheet?: () => void
  compact?: boolean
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
  onExpandSheet,
  onCollapseSheet,
  compact = false,
}: Props) {
  const relatives = relativesOf(person.id, payload)
  const sourceLinks = payload.personSources.filter((link) => link.personId === person.id)
  const [sourcesOpen, setSourcesOpen] = useState(false)
  const dragStart = useRef<number | null>(null)
  const places = [person.birthPlace, person.deathPlace].filter(Boolean).join(' · ')
  const showDetails = !compact || sheetExpanded

  const finishHandleDrag = (clientY: number) => {
    if (dragStart.current == null) return
    const delta = clientY - dragStart.current
    dragStart.current = null
    if (delta < -24) onExpandSheet?.()
    else if (delta > 32) {
      if (sheetExpanded) onCollapseSheet?.()
      else onClose()
    } else {
      onToggleSheet?.()
    }
  }

  const onHandlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    dragStart.current = event.clientY
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onHandlePointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    finishHandleDrag(event.clientY)
  }

  return (
    <aside className={`person-panel ${compact && !sheetExpanded ? 'compact' : ''}`}>
      {compact ? (
        <button
          type="button"
          className="panel-handle"
          aria-label={sheetExpanded ? 'Visa mindre' : 'Dra upp för mer'}
          onPointerDown={onHandlePointerDown}
          onPointerUp={onHandlePointerUp}
          onPointerCancel={onHandlePointerUp}
        />
      ) : (
        <div className="panel-handle" />
      )}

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

      {compact && !sheetExpanded ? (
        <p className="sheet-hint">Dra upp eller tryck på handtaget för berättelse och källor</p>
      ) : null}

      {showDetails && onExplore ? (
        <button type="button" className="text-button explore-branch" onClick={() => onExplore(person.id)}>
          Visa den här grenen
        </button>
      ) : null}

      {showDetails ? (
        <section>
          <h3>Familj</h3>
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
      ) : null}

      {showDetails && (person.biographyMd || person.summary) ? (
        <section>
          <h3>Berättelse</h3>
          <div className="md">
            <Markdown>{person.biographyMd || person.summary || ''}</Markdown>
          </div>
        </section>
      ) : null}

      {showDetails && sourceLinks.length > 0 ? (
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

      {showDetails ? (
        <button type="button" className="text-button edit-link" onClick={onEdit}>
          Redigera
        </button>
      ) : null}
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
