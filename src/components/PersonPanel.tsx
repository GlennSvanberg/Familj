import Markdown from 'react-markdown'

import { lifespanLabel, relativesOf } from '../lib/family.ts'
import {
  BRANCH_LABELS,
  EVENT_TYPE_LABELS,
  SOURCE_TYPE_LABELS,
  VERIFICATION_LABELS,
  type PersonRecord,
  type TreePayload,
} from '../lib/types.ts'

type Props = {
  person: PersonRecord
  payload: TreePayload
  onFocus: (id: string) => void
  onEdit: () => void
  onClose: () => void
  sheetExpanded?: boolean
  onToggleSheet?: () => void
}

export function PersonPanel({
  person,
  payload,
  onFocus,
  onEdit,
  onClose,
  sheetExpanded = false,
  onToggleSheet,
}: Props) {
  const relatives = relativesOf(person.id, payload)
  const events = payload.events
    .filter((event) => event.personId === person.id)
    .sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || (a.date ?? '').localeCompare(b.date ?? ''))
  const sourceLinks = payload.personSources.filter((link) => link.personId === person.id)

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
          <p className="eyebrow">Generation {person.generation}</p>
          <h2>{person.displayName}</h2>
          <p className="muted">{lifespanLabel(person)}</p>
        </div>
        <div className="panel-actions">
          <button type="button" onClick={onEdit}>
            Redigera
          </button>
          <button type="button" onClick={onClose} aria-label="Stäng">
            Stäng
          </button>
        </div>
      </header>

      <div className="badge-row">
        <span className={`badge branch-${person.branch}`}>{BRANCH_LABELS[person.branch]}</span>
        <span className={`badge status-${person.verificationStatus}`}>
          {VERIFICATION_LABELS[person.verificationStatus]}
        </span>
        {person.isLiving ? <span className="badge">Levande</span> : null}
      </div>

      <dl className="fact-grid">
        {person.birthSurname ? (
          <>
            <dt>Födelsenamn</dt>
            <dd>{person.birthSurname}</dd>
          </>
        ) : null}
        {person.birthPlace ? (
          <>
            <dt>Födelseplats</dt>
            <dd>{person.birthPlace}</dd>
          </>
        ) : null}
        {person.occupation ? (
          <>
            <dt>Yrke</dt>
            <dd>{person.occupation}</dd>
          </>
        ) : null}
        {person.burialPlace ? (
          <>
            <dt>Grav</dt>
            <dd>
              {person.burialPlace}
              {person.graveCode ? ` · ${person.graveCode}` : ''}
            </dd>
          </>
        ) : null}
      </dl>

      <RelativeGroup title="Föräldrar" people={relatives.parents} onFocus={onFocus} />
      <RelativeGroup title="Makar" people={relatives.spouses} onFocus={onFocus} />
      <RelativeGroup title="Barn" people={relatives.children} onFocus={onFocus} />
      <RelativeGroup title="Syskon" people={relatives.siblings} onFocus={onFocus} />

      {person.biographyMd ? (
        <section>
          <h3>Biografi</h3>
          <div className="md">
            <Markdown>{person.biographyMd}</Markdown>
          </div>
        </section>
      ) : null}

      {events.length > 0 ? (
        <section>
          <h3>Livshändelser</h3>
          <ol className="timeline">
            {events.map((event) => (
              <li key={event.id}>
                <strong>{EVENT_TYPE_LABELS[event.type]}</strong>
                <span>
                  {[event.date, event.place].filter(Boolean).join(' · ') || event.title}
                </span>
                {event.description ? <em>{event.description}</em> : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {sourceLinks.length > 0 ? (
        <section>
          <h3>Källreferenser</h3>
          <ul className="source-list">
            {sourceLinks.map((link) => {
              const source = payload.sources.find((item) => item.id === link.sourceId)
              if (!source) return null
              return (
                <li key={`${link.personId}-${link.sourceId}`}>
                  <strong>{source.title}</strong>
                  <span>
                    {SOURCE_TYPE_LABELS[source.sourceType]}
                    {source.archiveCode ? ` · ${source.archiveCode}` : ''}
                  </span>
                  {source.url ? (
                    <a href={source.url} target="_blank" rel="noreferrer">
                      Öppna källa
                    </a>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {person.openLeadsMd ? (
        <section className="leads">
          <h3>Öppna spår</h3>
          <div className="md">
            <Markdown>{person.openLeadsMd}</Markdown>
          </div>
        </section>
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
    <section>
      <h3>{title}</h3>
      <div className="chip-row">
        {people.map((person) => (
          <button key={person.id} type="button" className="chip" onClick={() => onFocus(person.id)}>
            {person.displayName}
          </button>
        ))}
      </div>
    </section>
  )
}
