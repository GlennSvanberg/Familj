import { select } from 'd3-selection'
import { zoom, zoomIdentity, type ZoomTransform } from 'd3-zoom'
import { useEffect, useMemo, useRef } from 'react'

import { isAliveInYear, lifespanShort } from '../lib/family.ts'
import { ancestorIds, buildFamilyIndex, closeKinIds } from '../lib/kinship.ts'
import {
  buildTreeLayout,
  type GenerationBand,
  type GraphLink,
  type GraphNode,
} from '../lib/layout.ts'
import { BRANCH_COLORS, type PersonRecord, type RelationshipRecord } from '../lib/types.ts'

type Props = {
  people: PersonRecord[]
  relationships: RelationshipRecord[]
  selectedId: string | null
  highlightIds: Set<string> | null
  yearCursor: number | null
  focusId: string
  scope: 'pedigree' | 'all'
  showSiblings: boolean
  expandedFamilyKeys: string[]
  flyToId: string | null
  flyToGeneration: number | null
  recenterToken: number
  bottomInset?: number
  onSelect: (id: string) => void
  onExpandFamily: (familyKey: string) => void
}

export function FamilyGraph({
  people,
  relationships,
  selectedId,
  highlightIds,
  yearCursor,
  focusId,
  scope,
  showSiblings,
  expandedFamilyKeys,
  flyToId,
  flyToGeneration,
  recenterToken,
  bottomInset = 0,
  onSelect,
  onExpandFamily,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const transformRef = useRef<ZoomTransform>(zoomIdentity)
  const nodesRef = useRef<GraphNode[]>([])
  const linksRef = useRef<GraphLink[]>([])
  const bandsRef = useRef<GenerationBand[]>([])
  const startIdsRef = useRef<string[]>([])
  const hoverRef = useRef<string | null>(null)
  const pointersRef = useRef(new Map<number, { x: number; y: number }>())
  const pinchRef = useRef<{ dist: number; transform: ZoomTransform } | null>(null)
  const fittedRef = useRef(false)
  const cameraKeyRef = useRef('')
  const flyToIdRef = useRef(flyToId)
  const flyToGenerationRef = useRef(flyToGeneration)
  flyToIdRef.current = flyToId
  flyToGenerationRef.current = flyToGeneration

  const index = useMemo(
    () => buildFamilyIndex(people, relationships),
    [people, relationships],
  )

  const neighborhood = useMemo(() => {
    if (!selectedId) return null
    return closeKinIds(selectedId, index)
  }, [selectedId, index])

  const onSelectRef = useRef(onSelect)
  const onExpandRef = useRef(onExpandFamily)
  const selectedIdRef = useRef(selectedId)
  const bottomInsetRef = useRef(bottomInset)
  const yearCursorRef = useRef(yearCursor)
  const highlightIdsRef = useRef(highlightIds)
  const neighborhoodRef = useRef(neighborhood)
  onSelectRef.current = onSelect
  onExpandRef.current = onExpandFamily
  selectedIdRef.current = selectedId
  bottomInsetRef.current = bottomInset
  yearCursorRef.current = yearCursor
  highlightIdsRef.current = highlightIds
  neighborhoodRef.current = neighborhood

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    const verticalTime = wrap.clientWidth < 768
    const layout = buildTreeLayout({
      people,
      relationships,
      verticalTime,
      focusId,
      scope,
      showSiblings,
      expandedFamilyKeys,
    })

    nodesRef.current = layout.nodes
    linksRef.current = layout.links
    bandsRef.current = layout.bands
    startIdsRef.current = layout.startIds

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      canvas.width = wrap.clientWidth * dpr
      canvas.height = wrap.clientHeight * dpr
      canvas.style.width = `${wrap.clientWidth}px`
      canvas.style.height = `${wrap.clientHeight}px`
      draw()
    }

    const nodeById = () => new Map(nodesRef.current.map((node) => [node.id, node]))

    const draw = () => {
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const dpr = window.devicePixelRatio || 1
      const width = wrap.clientWidth
      const height = wrap.clientHeight
      const transform = transformRef.current
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = '#FAF8F4'
      ctx.fillRect(0, 0, width, height)

      ctx.save()
      ctx.translate(transform.x, transform.y)
      ctx.scale(transform.k, transform.k)
      drawGenerationGuides(ctx, bandsRef.current, verticalTime, nodesRef.current)

      const lookup = nodeById()
      const activeNeighborhood = neighborhoodRef.current
      const activeYear = yearCursorRef.current
      const activeHighlights = highlightIdsRef.current
      const activeSelected = selectedIdRef.current

      for (const link of linksRef.current) {
        const source = lookup.get(link.source)
        const target = lookup.get(link.target)
        if (!source || !target) continue
        const family =
          activeSelected != null &&
          activeNeighborhood != null &&
          activeNeighborhood.has(source.id) &&
          activeNeighborhood.has(target.id) &&
          (source.id === activeSelected || target.id === activeSelected)
        const dim =
          (activeYear == null &&
            activeNeighborhood != null &&
            !(activeNeighborhood.has(source.id) && activeNeighborhood.has(target.id))) ||
          (activeHighlights != null &&
            !(activeHighlights.has(source.id) && activeHighlights.has(target.id)))
        drawLink(ctx, source, target, link.type, family, Boolean(dim), verticalTime)
      }

      for (const node of nodesRef.current) {
        if (node.kind === 'badge') {
          drawBadge(ctx, node, node.id === hoverRef.current)
          continue
        }
        const alive = activeYear == null ? true : isAliveInYear(node.person, activeYear)
        const dim =
          (!alive && activeYear != null) ||
          (activeYear == null &&
            activeNeighborhood != null &&
            !activeNeighborhood.has(node.id)) ||
          (activeHighlights != null && !activeHighlights.has(node.id))
        drawCard(ctx, node, node.id === activeSelected, node.id === hoverRef.current, dim)
      }

      ctx.restore()
      drawGenerationLabels(ctx, bandsRef.current, verticalTime, transform, width, height)
    }

    const hitTest = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect()
      const transform = transformRef.current
      const x = (clientX - rect.left - transform.x) / transform.k
      const y = (clientY - rect.top - transform.y) / transform.k
      for (let i = nodesRef.current.length - 1; i >= 0; i -= 1) {
        const node = nodesRef.current[i]
        const left = node.x - node.width / 2
        const top = node.y - node.height / 2
        if (x >= left && x <= left + node.width && y >= top && y <= top + node.height) {
          return node
        }
      }
      return null
    }

    const zoomBehavior = zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([0.28, 2.4])
      .filter((event) => {
        if (event.type === 'wheel') return true
        return !event.ctrlKey || event.type === 'wheel'
      })
      .on('zoom', (event) => {
        transformRef.current = event.transform
        draw()
      })

    const selection = select(canvas)
    selection.call(zoomBehavior)
    selection.on('dblclick.zoom', null)

    const frameNodes = (ids: string[], padding: number, maxScale: number) => {
      const framed = nodesRef.current.filter((node) => ids.includes(node.id) && node.kind === 'person')
      const nodes =
        framed.length > 0
          ? framed
          : nodesRef.current.filter((node) => node.kind === 'person' && node.generation <= 2)
      if (nodes.length === 0) return
      const xs = nodes.flatMap((node) => [node.x - node.width / 2, node.x + node.width / 2])
      const ys = nodes.flatMap((node) => [node.y - node.height / 2, node.y + node.height / 2])
      const minX = Math.min(...xs) - padding
      const maxX = Math.max(...xs) + padding
      const minY = Math.min(...ys) - padding - 36
      const maxY = Math.max(...ys) + padding
      const width = wrap.clientWidth
      const height = wrap.clientHeight
      const inset = Math.max(bottomInsetRef.current, 88)
      const scale = Math.min(
        maxScale,
        (width - 20) / Math.max(maxX - minX, 1),
        (height - inset - 20) / Math.max(maxY - minY, 1),
      )
      const tx = width / 2 - scale * ((minX + maxX) / 2)
      const ty = (height - inset) / 2 - scale * ((minY + maxY) / 2)
      selection.call(zoomBehavior.transform, zoomIdentity.translate(tx, ty).scale(scale))
    }

    const fitStart = () => {
      const width = wrap.clientWidth
      const maxGeneration = width < 768 ? 2 : 3
      const nearby = nodesRef.current
        .filter((node) => node.kind === 'person' && node.generation <= maxGeneration)
        .map((node) => node.id)
      const fallback = startIdsRef.current.filter((id) =>
        nodesRef.current.some((node) => node.id === id),
      )
      frameNodes(nearby.length > 0 ? nearby : fallback, width < 768 ? 28 : 48, 1)
    }

    const flyTo = (id: string) => {
      const node = nodesRef.current.find((item) => item.id === id)
      if (!node) return
      const nearby = closeKinIds(id, index)
      const framed = nodesRef.current
        .filter((item) => item.kind === 'person' && (item.id === id || nearby.has(item.id)))
        .map((item) => item.id)
      frameNodes(framed.length > 0 ? framed : [id], 36, 1)
    }

    const flyToBand = (generation: number) => {
      const nodes = nodesRef.current.filter(
        (node) => node.kind === 'person' && node.generation === generation,
      )
      if (nodes.length === 0) return
      const lineage = ancestorIds(focusId, index)
      const spine = nodes.filter((node) => lineage.has(node.id))
      const pool = spine.length > 0 ? spine : nodes
      const focus =
        pool.find((node) => node.id === focusId) ??
        pool.slice().sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]
      const reach = wrap.clientWidth < 768 ? 220 : 360
      const nearby = pool
        .filter((node) => Math.hypot(node.x - focus.x, node.y - focus.y) <= reach)
        .map((node) => node.id)
      frameNodes(nearby.length > 0 ? nearby : [focus.id], 36, 1)
      if (transformRef.current.k < 0.72) frameNodes([focus.id], 48, 1)
    }

    const zoomBy = (factor: number) => {
      const width = wrap.clientWidth
      const height = wrap.clientHeight
      const current = transformRef.current
      const k = Math.min(2.4, Math.max(0.28, current.k * factor))
      const next = zoomIdentity
        .translate(width / 2 - ((width / 2 - current.x) * k) / current.k, height / 2 - ((height / 2 - current.y) * k) / current.k)
        .scale(k)
      selection.call(zoomBehavior.transform, next)
    }

    const onPointerDown = (event: PointerEvent) => {
      canvas.setPointerCapture(event.pointerId)
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (pointersRef.current.size === 2) {
        const pts = [...pointersRef.current.values()]
        pinchRef.current = {
          dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
          transform: transformRef.current,
        }
      }
    }

    const onPointerMove = (event: PointerEvent) => {
      if (pointersRef.current.has(event.pointerId)) {
        pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
      }
      if (pinchRef.current && pointersRef.current.size === 2) {
        const pts = [...pointersRef.current.values()]
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
        const factor = dist / pinchRef.current.dist
        const start = pinchRef.current.transform
        const midX = (pts[0].x + pts[1].x) / 2 - canvas.getBoundingClientRect().left
        const midY = (pts[0].y + pts[1].y) / 2 - canvas.getBoundingClientRect().top
        const k = Math.min(2.4, Math.max(0.28, start.k * factor))
        selection.call(
          zoomBehavior.transform,
          zoomIdentity
            .translate(midX - ((midX - start.x) * k) / start.k, midY - ((midY - start.y) * k) / start.k)
            .scale(k),
        )
        return
      }
      const node = hitTest(event.clientX, event.clientY)
      hoverRef.current = node?.id ?? null
      canvas.style.cursor = node ? 'pointer' : 'grab'
      draw()
    }

    const onPointerUp = (event: PointerEvent) => {
      const start = pointersRef.current.get(event.pointerId)
      pointersRef.current.delete(event.pointerId)
      if (pointersRef.current.size < 2) pinchRef.current = null
      if (!start) return
      const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8
      if (moved || pointersRef.current.size > 0) return
      const node = hitTest(event.clientX, event.clientY)
      if (!node) return
      if (node.kind === 'badge' && node.familyKey) {
        onExpandRef.current(node.familyKey)
        flyToIdRef.current = node.person.id
        flyToGenerationRef.current = null
        flyTo(node.person.id)
        return
      }
      onSelectRef.current(node.id)
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerUp)
    window.addEventListener('resize', resize)

    resize()
    const cameraKey = `${focusId}|${scope}|${showSiblings ? '1' : '0'}`
    if (flyToGenerationRef.current != null) {
      flyToBand(flyToGenerationRef.current)
    } else if (flyToIdRef.current) {
      flyTo(flyToIdRef.current)
    } else if (!fittedRef.current || cameraKeyRef.current !== cameraKey) {
      fitStart()
    } else {
      selection.call(zoomBehavior.transform, transformRef.current)
    }
    fittedRef.current = true
    cameraKeyRef.current = cameraKey

    const api = { fit: fitStart, flyTo, flyToBand, draw, zoomBy }
    ;(wrap as HTMLDivElement & { graphApi?: typeof api }).graphApi = api

    return () => {
      selection.on('.zoom', null)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
      window.removeEventListener('resize', resize)
    }
  }, [people, relationships, focusId, scope, showSiblings, expandedFamilyKeys, index])

  useEffect(() => {
    const wrap = wrapRef.current as
      | (HTMLDivElement & { graphApi?: { draw: () => void } })
      | null
    wrap?.graphApi?.draw()
  }, [selectedId, highlightIds, yearCursor, neighborhood])

  useEffect(() => {
    if (!flyToId) return
    const wrap = wrapRef.current as
      | (HTMLDivElement & { graphApi?: { flyTo: (id: string) => void } })
      | null
    wrap?.graphApi?.flyTo(flyToId)
  }, [flyToId])

  useEffect(() => {
    if (flyToGeneration == null) return
    const wrap = wrapRef.current as
      | (HTMLDivElement & { graphApi?: { flyToBand: (generation: number) => void } })
      | null
    wrap?.graphApi?.flyToBand(flyToGeneration)
  }, [flyToGeneration])

  useEffect(() => {
    const wrap = wrapRef.current as
      | (HTMLDivElement & { graphApi?: { fit: () => void } })
      | null
    wrap?.graphApi?.fit()
  }, [recenterToken])

  useEffect(() => {
    if (!selectedId || bottomInset <= 0) return
    const wrap = wrapRef.current as
      | (HTMLDivElement & { graphApi?: { flyTo: (id: string) => void } })
      | null
    wrap?.graphApi?.flyTo(selectedId)
  }, [bottomInset, selectedId])

  const callApi = (method: 'fit' | 'zoomIn' | 'zoomOut') => {
    const wrap = wrapRef.current as
      | (HTMLDivElement & {
          graphApi?: { fit: () => void; zoomBy: (factor: number) => void }
        })
      | null
    if (method === 'fit') {
      flyToIdRef.current = null
      flyToGenerationRef.current = null
      wrap?.graphApi?.fit()
    }
    if (method === 'zoomIn') wrap?.graphApi?.zoomBy(1.18)
    if (method === 'zoomOut') wrap?.graphApi?.zoomBy(1 / 1.18)
  }

  return (
    <div ref={wrapRef} className="graph-wrap">
      <canvas ref={canvasRef} className="graph-canvas" />
      <div className="graph-tools">
        <button type="button" aria-label="Zooma in" onClick={() => callApi('zoomIn')}>
          +
        </button>
        <button type="button" aria-label="Zooma ut" onClick={() => callApi('zoomOut')}>
          −
        </button>
        <button type="button" onClick={() => callApi('fit')}>
          Centrera
        </button>
      </div>
    </div>
  )
}

function drawGenerationGuides(
  ctx: CanvasRenderingContext2D,
  bands: GenerationBand[],
  verticalTime: boolean,
  nodes: GraphNode[],
) {
  if (nodes.length === 0) return
  const xs = nodes.map((node) => node.x)
  const ys = nodes.map((node) => node.y)
  const minX = Math.min(...xs) - 220
  const maxX = Math.max(...xs) + 220
  const minY = Math.min(...ys) - 220
  const maxY = Math.max(...ys) + 220
  ctx.save()
  ctx.strokeStyle = '#E4DDD0'
  ctx.lineWidth = 1
  for (const band of bands) {
    ctx.beginPath()
    if (verticalTime) {
      ctx.moveTo(minX, band.pos)
      ctx.lineTo(maxX, band.pos)
    } else {
      ctx.moveTo(band.pos, minY)
      ctx.lineTo(band.pos, maxY)
    }
    ctx.stroke()
  }
  ctx.restore()
}

function drawGenerationLabels(
  ctx: CanvasRenderingContext2D,
  bands: GenerationBand[],
  verticalTime: boolean,
  transform: ZoomTransform,
  width: number,
  height: number,
) {
  ctx.save()
  ctx.font = '12px Inter, ui-sans-serif, system-ui'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  for (const band of bands) {
    const text = band.label
    const textWidth = ctx.measureText(text).width
    if (verticalTime) {
      const y = transform.y + (band.pos - 52) * transform.k
      if (y < 14 || y > height - 14) continue
      ctx.fillStyle = 'rgba(250, 248, 244, 0.94)'
      ctx.fillRect(8, y - 12, textWidth + 10, 16)
      ctx.fillStyle = '#6E675E'
      ctx.fillText(text, 12, y)
    } else {
      const x = transform.x + band.pos * transform.k
      if (x < 8 || x > width - 24) continue
      ctx.fillStyle = 'rgba(250, 248, 244, 0.94)'
      ctx.fillRect(x - textWidth / 2 - 5, 8, textWidth + 10, 16)
      ctx.fillStyle = '#6E675E'
      ctx.fillText(text, x - textWidth / 2, 20)
    }
  }
  ctx.restore()
}

function drawLink(
  ctx: CanvasRenderingContext2D,
  source: GraphNode,
  target: GraphNode,
  type: GraphLink['type'],
  family: boolean,
  dim: boolean,
  verticalTime: boolean,
) {
  ctx.save()
  ctx.globalAlpha = dim ? 0.16 : 1
  ctx.strokeStyle = family ? '#2F523E' : '#CFC6B6'
  ctx.lineWidth = family ? 1.7 : 1.15
  ctx.beginPath()
  if (type === 'spouse_of') {
    if (verticalTime) {
      const left = source.x < target.x ? source : target
      const right = source.x < target.x ? target : source
      ctx.moveTo(left.x + left.width / 2, left.y)
      ctx.lineTo(right.x - right.width / 2, right.y)
    } else {
      const top = source.y < target.y ? source : target
      const bottom = source.y < target.y ? target : source
      ctx.moveTo(top.x, top.y + top.height / 2)
      ctx.lineTo(bottom.x, bottom.y - bottom.height / 2)
    }
  } else if (verticalTime) {
    const parent = source.y < target.y ? source : target
    const child = source.y < target.y ? target : source
    const startY = parent.y + parent.height / 2
    const endY = child.y - child.height / 2
    const midY = (startY + endY) / 2
    ctx.moveTo(parent.x, startY)
    ctx.lineTo(parent.x, midY)
    ctx.lineTo(child.x, midY)
    ctx.lineTo(child.x, endY)
  } else {
    const parent = source.x < target.x ? source : target
    const child = source.x < target.x ? target : source
    const startX = parent.x + parent.width / 2
    const endX = child.x - child.width / 2
    const midX = (startX + endX) / 2
    ctx.moveTo(startX, parent.y)
    ctx.lineTo(midX, parent.y)
    ctx.lineTo(midX, child.y)
    ctx.lineTo(endX, child.y)
  }
  ctx.stroke()
  ctx.restore()
}

function drawBadge(ctx: CanvasRenderingContext2D, node: GraphNode, hover: boolean) {
  const x = node.x - node.width / 2
  const y = node.y - node.height / 2
  ctx.save()
  roundRect(ctx, x, y, node.width, node.height, 16)
  ctx.fillStyle = hover ? '#F2EDE4' : '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#C9BBA6'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = '#2F523E'
  ctx.font = '600 12px Inter, ui-sans-serif, system-ui'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(node.badgeLabel ?? 'Syskon', node.x, node.y + 0.5)
  ctx.restore()
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  node: GraphNode,
  selected: boolean,
  hover: boolean,
  dim: boolean,
) {
  const x = node.x - node.width / 2
  const y = node.y - node.height / 2
  ctx.save()
  ctx.globalAlpha = dim ? 0.28 : 1
  roundRect(ctx, x, y, node.width, node.height, 10)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.lineWidth = selected ? 1.6 : 1
  ctx.strokeStyle = selected ? '#2F523E' : hover ? '#C9BBA6' : '#E4DDD0'
  ctx.stroke()

  ctx.fillStyle = BRANCH_COLORS[node.person.branch]
  ctx.fillRect(x, y + 8, 3, node.height - 16)

  ctx.fillStyle = '#1E1C19'
  ctx.font = '600 13px Newsreader, Georgia, serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  const lines = wrapName(ctx, node.person.displayName, node.width - 26)
  ctx.fillText(lines[0], x + 14, y + 22)
  if (lines[1]) ctx.fillText(lines[1], x + 14, y + 38)

  const years = lifespanShort(node.person)
  if (years) {
    ctx.fillStyle = '#6E675E'
    ctx.font = '12px Inter, ui-sans-serif, system-ui'
    ctx.fillText(years, x + 14, y + (lines[1] ? 56 : 46))
  }
  ctx.restore()
}

function wrapName(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return [text]
  const words = text.split(' ')
  let first = ''
  let index = 0
  while (index < words.length) {
    const next = first ? `${first} ${words[index]}` : words[index]
    if (ctx.measureText(next).width > maxWidth) break
    first = next
    index += 1
  }
  if (!first) return [fitText(ctx, text, maxWidth)]
  const rest = words.slice(index).join(' ')
  return [first, fitText(ctx, rest, maxWidth)]
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text
  let next = text
  while (next.length > 1 && ctx.measureText(`${next}…`).width > maxWidth) {
    next = next.slice(0, -1)
  }
  return `${next}…`
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}
