import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'

import { lifespanShort, matchesQuery } from '../lib/family.ts'
import { BRANCHES, BRANCH_LABELS, type TreePayload } from '../lib/types.ts'
import { savePerson, saveRelationship, saveSource } from '../server/tree.functions.ts'
import { FamilyGraph } from './FamilyGraph.tsx'
import { PersonEditor, RelationshipEditor, SourceEditor } from './EditorModals.tsx'
import { PersonPanel } from './PersonPanel.tsx'

type View = 'tree' | 'people'

export function Explorer({ payload }: { payload: TreePayload }) {
  const router = useRouter()
  const savePersonFn = useServerFn(savePerson)
  const saveRelationshipFn = useServerFn(saveRelationship)
  const saveSourceFn = useServerFn(saveSource)

  const [view, setView] = useState<View>('tree')
  const [query, setQuery] = useState('')
  const [branch, setBranch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [flyToId, setFlyToId] = useState<string | null>(null)
  const [yearCursor, setYearCursor] = useState<number | null>(null)
  const [yearEnabled, setYearEnabled] = useState(false)
  const [editor, setEditor] = useState<'person' | 'edit' | 'relation' | 'source' | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetExpanded, setSheetExpanded] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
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
      return matchesQuery(person, query, payload)
    })
  }, [payload, branch, query])

  const highlightIds = useMemo(() => {
    if (!query && !branch) return null
    return new Set(filtered.map((person) => person.id))
  }, [filtered, query, branch])

  const selected = payload.people.find((person) => person.id === selectedId) ?? null
  const glennId = payload.people.find((person) => person.slug === 'glenn-tomas-svanberg')?.id ?? null

  useEffect(() => {
    if (view !== 'tree') return
    const id = selectedId ?? glennId
    if (id) setFlyToId(id)
  }, [view, selectedId, glennId])

  useEffect(() => {
    if (!addOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAddOpen(false)
    }
    const onPointer = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null
      if (!target?.closest('.add-wrap')) setAddOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [addOpen])

  const focusPerson = (id: string) => {
    setSelectedId(id)
    setFlyToId(id)
    setSheetOpen(true)
    setView('tree')
  }

  const closeInspector = () => {
    setSelectedId(null)
    setSheetOpen(false)
    setSheetExpanded(false)
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <h1>Släkten Svanberg</h1>
        <input
          className="search"
          placeholder="Sök person, gård eller årtal…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="topbar-actions">
          <div className="segmented" role="tablist" aria-label="Vy">
            <button
              type="button"
              className={view === 'tree' ? 'active' : ''}
              onClick={() => setView('tree')}
            >
              Träd
            </button>
            <button
              type="button"
              className={view === 'people' ? 'active' : ''}
              onClick={() => setView('people')}
            >
              Personer
            </button>
          </div>
          <div className="add-wrap">
            <button
              type="button"
              className="add-button"
              aria-expanded={addOpen}
              onClick={() => setAddOpen((open) => !open)}
            >
              + Lägg till
            </button>
            {addOpen ? (
              <div className="menu">
                <button
                  type="button"
                  onClick={() => {
                    setEditor('person')
                    setAddOpen(false)
                  }}
                >
                  Person
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditor('relation')
                    setAddOpen(false)
                  }}
                >
                  Relation
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditor('source')
                    setAddOpen(false)
                  }}
                >
                  Källa
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <main className={`stage ${selected && sheetOpen ? 'with-inspector' : ''}`}>
        {view === 'tree' ? (
          <FamilyGraph
            people={payload.people}
            relationships={payload.relationships}
            selectedId={selectedId}
            highlightIds={highlightIds}
            yearCursor={yearEnabled ? yearCursor : null}
            mode="time"
            flyToId={flyToId}
            bottomInset={
              isMobile && sheetOpen
                ? Math.round((sheetExpanded ? 0.92 : 0.46) * viewportHeight)
                : 0
            }
            onSelect={(id) => {
              setSelectedId(id)
              setSheetOpen(true)
              setFlyToId(id)
            }}
            onFlyComplete={clearFly}
          />
        ) : (
          <div className="people-view">
            <ul>
              {[...filtered]
                .sort((a, b) => a.displayName.localeCompare(b.displayName, 'sv'))
                .map((person) => (
                  <li key={person.id}>
                    <button type="button" onClick={() => focusPerson(person.id)}>
                      <strong>{person.displayName}</strong>
                      <span>{lifespanShort(person) || 'Årtal saknas'}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        )}

        {view === 'tree' ? (
          <div className="filter-dock">
            <button type="button" onClick={() => setFilterOpen((open) => !open)}>
              Filter
            </button>
            {filterOpen ? (
              <div className="filter-pop">
                <label>
                  Gren
                  <select value={branch} onChange={(e) => setBranch(e.target.value)}>
                    <option value="">Alla grenar</option>
                    {BRANCHES.map((item) => (
                      <option key={item} value={item}>
                        {BRANCH_LABELS[item]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={yearEnabled}
                    onChange={(e) => {
                      setYearEnabled(e.target.checked)
                      setYearCursor(e.target.checked ? 1900 : null)
                    }}
                  />
                  Visa vilka som levde ett visst år
                </label>
                <input
                  type="range"
                  min={1720}
                  max={2026}
                  disabled={!yearEnabled}
                  value={yearCursor ?? 1900}
                  onChange={(e) => setYearCursor(Number(e.target.value))}
                />
                <span className="muted">{yearEnabled ? `År ${yearCursor}` : 'Alla år'}</span>
              </div>
            ) : null}
          </div>
        ) : null}

        {selected && sheetOpen ? (
          <div className={`inspector open ${sheetExpanded ? 'expanded' : ''}`}>
            <PersonPanel
              person={selected}
              payload={payload}
              onFocus={focusPerson}
              onEdit={() => setEditor('edit')}
              onClose={closeInspector}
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
