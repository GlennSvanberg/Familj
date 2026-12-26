import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'

import { matchesQuery } from '../lib/family.ts'
import {
  BRANCHES,
  BRANCH_LABELS,
  VERIFICATION_LABELS,
  VERIFICATION_STATUSES,
  type TreePayload,
} from '../lib/types.ts'
import { savePerson, saveRelationship, saveSource } from '../server/tree.functions.ts'
import { FamilyGraph } from './FamilyGraph.tsx'
import { PersonEditor, RelationshipEditor, SourceEditor } from './EditorModals.tsx'
import { PersonPanel } from './PersonPanel.tsx'

type View = 'time' | 'free' | 'generations' | 'list'

export function Explorer({ payload }: { payload: TreePayload }) {
  const router = useRouter()
  const savePersonFn = useServerFn(savePerson)
  const saveRelationshipFn = useServerFn(saveRelationship)
  const saveSourceFn = useServerFn(saveSource)

  const [view, setView] = useState<View>('time')
  const [query, setQuery] = useState('')
  const [branch, setBranch] = useState('')
  const [generation, setGeneration] = useState('')
  const [status, setStatus] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(
    payload.people.find((person) => person.slug === 'glenn-tomas-svanberg')?.id ?? null,
  )
  const [flyToId, setFlyToId] = useState<string | null>(null)
  const [yearCursor, setYearCursor] = useState<number | null>(null)
  const [yearEnabled, setYearEnabled] = useState(false)
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [editor, setEditor] = useState<'person' | 'edit' | 'relation' | 'source' | null>(
    null,
  )
  const [sheetOpen, setSheetOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [sheetExpanded, setSheetExpanded] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [viewportHeight, setViewportHeight] = useState(812)

  useEffect(() => {
    const media = window.matchMedia('(max-width: 899px)')
    const sync = () => {
      setIsMobile(media.matches)
      setViewportHeight(window.innerHeight)
    }
    sync()
    media.addEventListener('change', sync)
    window.addEventListener('resize', sync)
    return () => {
      media.removeEventListener('change', sync)
      window.removeEventListener('resize', sync)
    }
  }, [])

  const clearFly = useCallback(() => setFlyToId(null), [])

  const filtered = useMemo(() => {
    return payload.people.filter((person) => {
      if (branch && person.branch !== branch) return false
      if (generation && String(person.generation) !== generation) return false
      if (status && person.verificationStatus !== status) return false
      return matchesQuery(person, query, payload)
    })
  }, [payload, branch, generation, status, query])

  const highlightIds = useMemo(() => {
    if (!query && !branch && !generation && !status) return null
    return new Set(filtered.map((person) => person.id))
  }, [filtered, query, branch, generation, status])

  const selected = payload.people.find((person) => person.id === selectedId) ?? null
  const glenn = payload.people.find((person) => person.slug === 'glenn-tomas-svanberg')

  const focusPerson = (id: string) => {
    setSelectedId(id)
    setFlyToId(id)
    setSheetOpen(true)
  }

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.dataset.theme = next
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">familj.glennsvanberg.se</p>
          <h1>Släkten Svanberg</h1>
        </div>
        <div className="topbar-actions">
          <button type="button" onClick={toggleTheme}>
            {theme === 'dark' ? 'Ljust läge' : 'Mörkt läge'}
          </button>
          <button type="button" onClick={() => setEditor('person')}>
            Ny person
          </button>
        </div>
      </header>

      <div className="toolbar">
        <input
          className="search"
          placeholder="Sök namn, gård, yrke eller arkivkod"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          type="button"
          className="filter-toggle"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          Filter
        </button>
        <div className={`filters ${filtersOpen ? 'open' : ''}`}>
          <select value={branch} onChange={(e) => setBranch(e.target.value)}>
            <option value="">Alla grenar</option>
            {BRANCHES.map((item) => (
              <option key={item} value={item}>
                {BRANCH_LABELS[item]}
              </option>
            ))}
          </select>
          <select value={generation} onChange={(e) => setGeneration(e.target.value)}>
            <option value="">Alla generationer</option>
            {Array.from({ length: 11 }, (_, i) => i).map((gen) => (
              <option key={gen} value={String(gen)}>
                Generation {gen}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All status</option>
            {VERIFICATION_STATUSES.map((item) => (
              <option key={item} value={item}>
                {VERIFICATION_LABELS[item]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <nav className="view-toggle">
        <button type="button" className={view === 'time' ? 'active' : ''} onClick={() => setView('time')}>
          Tidsgraf
        </button>
        <button type="button" className={view === 'free' ? 'active' : ''} onClick={() => setView('free')}>
          Fri graf
        </button>
        <button
          type="button"
          className={view === 'generations' ? 'active' : ''}
          onClick={() => setView('generations')}
        >
          Generationsvy
        </button>
        <button type="button" className={view === 'list' ? 'active' : ''} onClick={() => setView('list')}>
          Personlista & källor
        </button>
        {glenn ? (
          <button type="button" onClick={() => focusPerson(glenn.id)}>
            Centrera Glenn
          </button>
        ) : null}
        <button type="button" className="desktop-only" onClick={() => setEditor('relation')}>
          Ny relation
        </button>
        <button type="button" className="desktop-only" onClick={() => setEditor('source')}>
          Ny källa
        </button>
      </nav>

      {view === 'time' ? (
        <div className="year-bar">
          <label className="check">
            <input
              type="checkbox"
              checked={yearEnabled}
              onChange={(e) => {
                setYearEnabled(e.target.checked)
                setYearCursor(e.target.checked ? 1900 : null)
              }}
            />
            Tidsspegel
          </label>
          <input
            type="range"
            min={1720}
            max={2026}
            disabled={!yearEnabled}
            value={yearCursor ?? 1900}
            onChange={(e) => setYearCursor(Number(e.target.value))}
          />
          <span>{yearEnabled ? `År ${yearCursor}` : 'Alla år'}</span>
        </div>
      ) : null}

      <main className="stage">
        {view === 'time' || view === 'free' ? (
          <FamilyGraph
            people={payload.people}
            relationships={payload.relationships}
            selectedId={selectedId}
            highlightIds={highlightIds}
            yearCursor={yearEnabled ? yearCursor : null}
            mode={view === 'time' ? 'time' : 'free'}
            flyToId={flyToId}
            bottomInset={
              isMobile && sheetOpen
                ? Math.round((sheetExpanded ? 0.92 : 0.42) * viewportHeight)
                : 0
            }
            onSelect={(id) => {
              setSelectedId(id)
              setSheetOpen(true)
              setFlyToId(id)
            }}
            onFlyComplete={clearFly}
          />
        ) : null}

        {view === 'generations' ? (
          <div className="generation-view">
            {Array.from(new Set(filtered.map((person) => person.generation)))
              .sort((a, b) => b - a)
              .map((gen) => (
                <section key={gen}>
                  <h2>Generation {gen}</h2>
                  <div className="card-grid">
                    {filtered
                      .filter((person) => person.generation === gen)
                      .map((person) => (
                        <button
                          key={person.id}
                          type="button"
                          className="person-card"
                          onClick={() => focusPerson(person.id)}
                        >
                          <strong>{person.displayName}</strong>
                          <span>
                            {person.birthYear ?? 'okänt'} · {BRANCH_LABELS[person.branch]}
                          </span>
                        </button>
                      ))}
                  </div>
                </section>
              ))}
          </div>
        ) : null}

        {view === 'list' ? (
          <div className="list-view">
            <section>
              <h2>Personlista</h2>
              <ul>
                {filtered.map((person) => (
                  <li key={person.id}>
                    <button type="button" onClick={() => focusPerson(person.id)}>
                      {person.displayName}
                    </button>
                    <span>
                      {person.birthYear ?? '—'} · {VERIFICATION_LABELS[person.verificationStatus]}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h2>Källregister</h2>
              <ul>
                {payload.sources.map((source) => (
                  <li key={source.id}>
                    <strong>{source.title}</strong>
                    <span>{source.archiveCode}</span>
                    {source.url ? (
                      <a href={source.url} target="_blank" rel="noreferrer">
                        Länk
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        ) : null}

        {selected ? (
          <div className={`inspector ${sheetOpen ? 'open' : ''} ${sheetExpanded ? 'expanded' : ''}`}>
            <PersonPanel
              person={selected}
              payload={payload}
              onFocus={focusPerson}
              onEdit={() => setEditor('edit')}
              onClose={() => {
                setSheetOpen(false)
                setSheetExpanded(false)
              }}
              sheetExpanded={sheetExpanded}
              onToggleSheet={() => setSheetExpanded((value) => !value)}
            />
          </div>
        ) : null}
      </main>

      {editor === 'person' || editor === 'edit' ? (
        <PersonEditor
          person={editor === 'edit' ? selected : null}
          onClose={() => setEditor(null)}
          onSave={async (input) => {
            await savePersonFn({ data: input })
            await router.invalidate()
          }}
        />
      ) : null}
      {editor === 'relation' ? (
        <RelationshipEditor
          payload={payload}
          onClose={() => setEditor(null)}
          onSave={async (input) => {
            await saveRelationshipFn({ data: input })
            await router.invalidate()
          }}
        />
      ) : null}
      {editor === 'source' ? (
        <SourceEditor
          onClose={() => setEditor(null)}
          onSave={async (input) => {
            await saveSourceFn({ data: input })
            await router.invalidate()
          }}
        />
      ) : null}
    </div>
  )
}
