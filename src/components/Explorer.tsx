import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'

import { lifespanShort, matchesQuery } from '../lib/family.ts'
import { ancestorIds, buildFamilyIndex } from '../lib/kinship.ts'
import { BRANCHES, BRANCH_LABELS, type TreePayload } from '../lib/types.ts'
import { savePerson, saveRelationship, saveSource } from '../server/tree.functions.ts'
import { FamilyGraph } from './FamilyGraph.tsx'
import { PersonEditor, RelationshipEditor, SourceEditor } from './EditorModals.tsx'
import { PersonPanel } from './PersonPanel.tsx'

type View = 'tree' | 'people'
type Scope = 'pedigree' | 'all'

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
  const [flyToGeneration, setFlyToGeneration] = useState<number | null>(null)
  const [yearCursor, setYearCursor] = useState<number | null>(null)
  const [yearEnabled, setYearEnabled] = useState(false)
  const [editor, setEditor] = useState<'person' | 'edit' | 'relation' | 'source' | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetExpanded, setSheetExpanded] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [viewportHeight, setViewportHeight] = useState(812)
  const [scope, setScope] = useState<Scope>('pedigree')
  const [showSiblings, setShowSiblings] = useState(false)
  const [expandedFamilyKeys, setExpandedFamilyKeys] = useState<string[]>([])
  const [recenterToken, setRecenterToken] = useState(0)
  const suppressCanvasClick = useRef(false)

  const glennId = payload.people.find((person) => person.slug === 'glenn-tomas-svanberg')?.id ?? null
  const [focusId, setFocusId] = useState<string | null>(glennId)

  useEffect(() => {
    if (!focusId && glennId) setFocusId(glennId)
  }, [focusId, glennId])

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
  const generations = useMemo(() => {
    return [...new Set(payload.people.map((person) => person.generation))].sort((a, b) => b - a)
  }, [payload.people])

  const index = useMemo(
    () => buildFamilyIndex(payload.people, payload.relationships),
    [payload.people, payload.relationships],
  )

  const graphScope: Scope = query || branch ? 'all' : scope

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

  const exploreBranch = (id: string) => {
    setFocusId(id)
    setScope('pedigree')
    setShowSiblings(false)
    setExpandedFamilyKeys([])
    setSelectedId(id)
    setFlyToId(id)
    setSheetOpen(true)
    setView('tree')
    setRecenterToken((value) => value + 1)
  }

  const focusPerson = (id: string) => {
    const currentFocus = focusId ?? glennId
    const inPedigree = currentFocus ? ancestorIds(currentFocus, index).has(id) : false
    if (!inPedigree) {
      exploreBranch(id)
      return
    }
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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (filterOpen) {
        setFilterOpen(false)
        return
      }
      if (sheetOpen) closeInspector()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [filterOpen, sheetOpen])

  useEffect(() => {
    if (!filterOpen) return
    const onPointer = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null
      if (!target?.closest('.filter-wrap')) {
        suppressCanvasClick.current = true
        setFilterOpen(false)
      }
    }
    window.addEventListener('pointerdown', onPointer)
    return () => window.removeEventListener('pointerdown', onPointer)
  }, [filterOpen])

  const clearCameraTargets = useCallback(() => {
    setFlyToId(null)
    setFlyToGeneration(null)
  }, [])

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
              onClick={() => {
                setView('tree')
                setFlyToId(null)
                setFlyToGeneration(null)
                setRecenterToken((value) => value + 1)
              }}
            >
              Träd
            </button>
            <button
              type="button"
              className={view === 'people' ? 'active' : ''}
              onClick={() => {
                setView('people')
                setFlyToId(null)
                setFlyToGeneration(null)
                setSheetOpen(false)
                setSheetExpanded(false)
              }}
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

      <main
        className={`stage ${selected && sheetOpen ? 'with-inspector' : ''} ${
          selected && sheetOpen && isMobile ? (sheetExpanded ? 'sheet-expanded' : 'sheet-compact') : ''
        }`}
      >
        {view === 'tree' ? (
          <>
            <div className="tree-toolbar">
              <div className="segmented" role="tablist" aria-label="Trädvy">
                <button
                  type="button"
                  className={graphScope === 'pedigree' ? 'active' : ''}
                  onClick={() => {
                    setScope('pedigree')
                    setFlyToId(null)
                    setFlyToGeneration(null)
                    setRecenterToken((value) => value + 1)
                  }}
                >
                  Antavla
                </button>
                <button
                  type="button"
                  className={graphScope === 'all' ? 'active' : ''}
                  onClick={() => {
                    setScope('all')
                    setFlyToId(null)
                    setFlyToGeneration(null)
                    setRecenterToken((value) => value + 1)
                  }}
                >
                  Hela släkten
                </button>
              </div>
              <button
                type="button"
                className={`chip ${showSiblings ? 'active' : ''}`}
                onClick={() => {
                  setShowSiblings((value) => !value)
                  setFlyToId(null)
                  setFlyToGeneration(null)
                  setRecenterToken((value) => value + 1)
                }}
              >
                Syskon
              </button>
              <div className="filter-wrap">
                <button
                  type="button"
                  className={`chip ${filterOpen ? 'active' : ''}`}
                  aria-expanded={filterOpen}
                  onClick={() => setFilterOpen((open) => !open)}
                >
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
              <div className="generation-rail" aria-label="Hoppa till generation">
                {generations.map((generation) => (
                  <button
                    key={generation}
                    type="button"
                    onClick={() => {
                      setFlyToId(null)
                      setFlyToGeneration(generation)
                    }}
                  >
                    {generation}
                  </button>
                ))}
              </div>
            </div>
            <FamilyGraph
              people={payload.people}
              relationships={payload.relationships}
              selectedId={selectedId}
              highlightIds={highlightIds}
              yearCursor={yearEnabled ? yearCursor : null}
              focusId={focusId ?? glennId ?? payload.people[0]?.id ?? ''}
              scope={graphScope}
              showSiblings={showSiblings || graphScope === 'all'}
              expandedFamilyKeys={expandedFamilyKeys}
              flyToId={flyToId}
              flyToGeneration={flyToGeneration}
              recenterToken={recenterToken}
              bottomInset={
                isMobile && sheetOpen
                  ? sheetExpanded
                    ? Math.round(0.88 * viewportHeight)
                    : 148
                  : 0
              }
              onSelect={(id) => {
                if (suppressCanvasClick.current) {
                  suppressCanvasClick.current = false
                  return
                }
                setSelectedId(id)
                setSheetOpen(true)
                setSheetExpanded(false)
                setFlyToId(null)
              }}
              onClear={() => {
                if (suppressCanvasClick.current) {
                  suppressCanvasClick.current = false
                  return
                }
                closeInspector()
              }}
              onExpandFamily={(key) => {
                setExpandedFamilyKeys((keys) => (keys.includes(key) ? keys : [...keys, key]))
              }}
              onCameraSettled={clearCameraTargets}
            />
          </>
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

        {selected && sheetOpen ? (
          <div className={`inspector open ${sheetExpanded ? 'expanded' : ''}`}>
            <PersonPanel
              person={selected}
              payload={payload}
              onFocus={focusPerson}
              onExplore={exploreBranch}
              onEdit={() => setEditor('edit')}
              onClose={closeInspector}
              compact={isMobile}
              sheetExpanded={sheetExpanded}
              onToggleSheet={() => setSheetExpanded((value) => !value)}
              onExpandSheet={() => setSheetExpanded(true)}
              onCollapseSheet={() => setSheetExpanded(false)}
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
