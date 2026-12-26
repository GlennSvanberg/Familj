import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation } from 'd3-force'
import { select } from 'd3-selection'
import { zoom, zoomIdentity, type ZoomTransform } from 'd3-zoom'
import { useEffect, useMemo, useRef } from 'react'

import { isAliveInYear, lifespanShort, neighborhoodIds } from '../lib/family.ts'
import {
  buildFreeLayout,
  buildTimeLayout,
  timeToAxis,
  type GraphLink,
  type GraphNode,
} from '../lib/layout.ts'
import { BRANCH_COLORS, type PersonRecord, type RelationshipRecord } from '../lib/types.ts'

type ViewMode = 'time' | 'free'

type Props = {
  people: PersonRecord[]
  relationships: RelationshipRecord[]
  selectedId: string | null
  highlightIds: Set<string> | null
  yearCursor: number | null
  mode: ViewMode
  flyToId: string | null
  bottomInset?: number
  onSelect: (id: string) => void
  onFlyComplete: () => void
}

const CENTURY_MARKS = [
  { year: 1700, label: '1700-tal' },
  { year: 1800, label: '1800-tal' },
  { year: 1900, label: '1900-tal' },
  { year: 2000, label: '2000-tal' },
]

export function FamilyGraph({
  people,
  relationships,
  selectedId,
  highlightIds,
  yearCursor,
  mode,
  flyToId,
  bottomInset = 0,
  onSelect,
  onFlyComplete,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const transformRef = useRef<ZoomTransform>(zoomIdentity)
  const nodesRef = useRef<GraphNode[]>([])
  const linksRef = useRef<GraphLink[]>([])
  const hoverRef = useRef<string | null>(null)
  const pointersRef = useRef(new Map<number, { x: number; y: number }>())
  const pinchRef = useRef<{ dist: number; transform: ZoomTransform } | null>(null)

  const neighborhood = useMemo(() => {
    if (!selectedId) return null
    return neighborhoodIds(selectedId, relationships)
  }, [selectedId, relationships])

  const onSelectRef = useRef(onSelect)
  const selectedIdRef = useRef(selectedId)
  const bottomInsetRef = useRef(bottomInset)
  const yearCursorRef = useRef(yearCursor)
  const highlightIdsRef = useRef(highlightIds)
  const neighborhoodRef = useRef(neighborhood)
  onSelectRef.current = onSelect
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
    const axisLength = mode === 'time' ? (verticalTime ? 2800 : 3400) : 1100
    const layout =
      mode === 'time'
        ? buildTimeLayout(people, relationships, axisLength, verticalTime)
        : buildFreeLayout(people, relationships)

    nodesRef.current = layout.nodes
    linksRef.current = layout.links

    let simulation: ReturnType<typeof forceSimulation<GraphNode>> | null = null
    if (mode === 'free') {
      simulation = forceSimulation(layout.nodes)
        .force(
          'link',
          forceLink<GraphNode, GraphLink>(layout.links)
            .id((node) => node.id)
            .distance((link) => (link.type === 'spouse_of' ? 190 : 230))
            .strength(0.28),
        )
        .force('charge', forceManyBody().strength(-420))
        .force('collide', forceCollide<GraphNode>((node) => node.radius + 8).iterations(3))
        .force('center', forceCenter(0, 0))
        .alpha(0.9)
    }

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

      if (mode === 'time') drawCenturyGuides(ctx, axisLength, verticalTime)

      const lookup = nodeById()
      const activeNeighborhood = neighborhoodRef.current
      const activeYear = yearCursorRef.current
      const activeHighlights = highlightIdsRef.current
      const activeSelected = selectedIdRef.current

      for (const link of linksRef.current) {
        const source =
          typeof link.source === 'string' ? lookup.get(link.source) : link.source
        const target =
          typeof link.target === 'string' ? lookup.get(link.target) : link.target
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
        drawLink(ctx, source, target, family, Boolean(dim))
      }

      for (const node of nodesRef.current) {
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

      if (mode === 'time') drawCenturyLabels(ctx, axisLength, verticalTime, transform, width, height)
    }

    const hitTest = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect()
      const transform = transformRef.current
      const x = (clientX - rect.left - transform.x) / transform.k
      const y = (clientY - rect.top - transform.y) / transform.k
      for (let i = nodesRef.current.length - 1; i >= 0; i -= 1) {
        const node = nodesRef.current[i]
        const left = (node.x ?? 0) - node.width / 2
        const top = (node.y ?? 0) - node.height / 2
        if (x >= left && x <= left + node.width && y >= top && y <= top + node.height) {
          return node
        }
      }
      return null
    }

    const zoomBehavior = zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([0.18, 2.4])
      .filter((event) => {
        if (event.type === 'wheel') return true
        if (event.type === 'mousedown' && hitTest(event.clientX, event.clientY)) return false
        return !event.ctrlKey || event.type === 'wheel'
      })
      .on('zoom', (event) => {
        transformRef.current = event.transform
        draw()
      })

    const selection = select(canvas)
    selection.call(zoomBehavior)
    selection.on('dblclick.zoom', null)

    const fit = () => {
      const nodes = nodesRef.current
      if (nodes.length === 0) return
      const xs = nodes.flatMap((node) => [
        (node.x ?? 0) - node.width / 2,
        (node.x ?? 0) + node.width / 2,
      ])
      const ys = nodes.flatMap((node) => [
        (node.y ?? 0) - node.height / 2,
        (node.y ?? 0) + node.height / 2,
      ])
      let minX = Math.min(...xs) - 48
      let maxX = Math.max(...xs) + 48
      let minY = Math.min(...ys) - 48
      let maxY = Math.max(...ys) + 48
      if (mode === 'time') {
        const start = timeToAxis(1700, axisLength)
        const end = timeToAxis(2026, axisLength)
        if (verticalTime) {
          minY = Math.min(minY, start - 36)
          maxY = Math.max(maxY, end + 36)
        } else {
          minX = Math.min(minX, start - 36)
          maxX = Math.max(maxX, end + 36)
        }
      }
      const width = wrap.clientWidth
      const height = wrap.clientHeight
      const inset = bottomInsetRef.current
      const scale = Math.min(
        1,
        0.9 / Math.max((maxX - minX) / width, (maxY - minY) / Math.max(height - inset, 120)),
      )
      const tx = width / 2 - scale * ((minX + maxX) / 2)
      const ty = (height - inset) / 2 - scale * ((minY + maxY) / 2)
      selection.call(zoomBehavior.transform, zoomIdentity.translate(tx, ty).scale(scale))
    }

    const flyTo = (id: string) => {
      const node = nodesRef.current.find((item) => item.id === id)
      if (!node) return
      const width = wrap.clientWidth
      const height = wrap.clientHeight
      const inset = bottomInsetRef.current
      const nearby = neighborhoodIds(id, relationships)
      const framed = nodesRef.current.filter((item) => nearby.has(item.id))
      const xs = framed.flatMap((item) => [
        (item.x ?? 0) - item.width / 2,
        (item.x ?? 0) + item.width / 2,
      ])
      const ys = framed.flatMap((item) => [
        (item.y ?? 0) - item.height / 2,
        (item.y ?? 0) + item.height / 2,
      ])
      const minX = Math.min(...xs) - 28
      const maxX = Math.max(...xs) + 28
      const minY = Math.min(...ys) - 28
      const maxY = Math.max(...ys) + 28
      const fitted = Math.min(
        1,
        (width - 24) / Math.max(maxX - minX, 1),
        (height - inset - 24) / Math.max(maxY - minY, 1),
      )
      const scale = fitted
      const focusX = (minX + maxX) / 2
      const focusY = (minY + maxY) / 2
      selection.call(
        zoomBehavior.transform,
        zoomIdentity
          .translate(width / 2 - scale * focusX, (height - inset) / 2 - scale * focusY)
          .scale(scale),
      )
    }

    const zoomBy = (factor: number) => {
      const width = wrap.clientWidth
      const height = wrap.clientHeight
      const current = transformRef.current
      const k = Math.min(2.4, Math.max(0.18, current.k * factor))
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
        const k = Math.min(2.4, Math.max(0.18, start.k * factor))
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
      const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6
      if (moved || pointersRef.current.size > 0) return
      const node = hitTest(event.clientX, event.clientY)
      if (node) onSelectRef.current(node.id)
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerUp)
    window.addEventListener('resize', resize)

    simulation?.on('tick', draw)
    resize()
    fit()

    const api = { fit, flyTo, draw, zoomBy }
    ;(wrap as HTMLDivElement & { graphApi?: typeof api }).graphApi = api

    return () => {
      simulation?.stop()
      selection.on('.zoom', null)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
      window.removeEventListener('resize', resize)
    }
  }, [people, relationships, mode])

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
    onFlyComplete()
  }, [flyToId, onFlyComplete])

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
    if (method === 'fit') wrap?.graphApi?.fit()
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

function drawCenturyGuides(
  ctx: CanvasRenderingContext2D,
  axisLength: number,
  verticalTime: boolean,
) {
  ctx.save()
  ctx.strokeStyle = '#E4DDD0'
  ctx.lineWidth = 1
  for (const mark of CENTURY_MARKS) {
    const pos = timeToAxis(mark.year, axisLength)
    ctx.beginPath()
    if (verticalTime) {
      ctx.moveTo(-1400, pos)
      ctx.lineTo(1400, pos)
    } else {
      ctx.moveTo(pos, -1400)
      ctx.lineTo(pos, 1400)
    }
    ctx.stroke()
  }
  ctx.restore()
}

function drawCenturyLabels(
  ctx: CanvasRenderingContext2D,
  axisLength: number,
  verticalTime: boolean,
  transform: ZoomTransform,
  width: number,
  height: number,
) {
  ctx.save()
  ctx.font = '12px Inter, ui-sans-serif, system-ui'
  ctx.fillStyle = '#6E675E'
  for (const mark of CENTURY_MARKS) {
    const pos = timeToAxis(mark.year, axisLength)
    if (verticalTime) {
      const y = transform.y + pos * transform.k
      if (y < 8 || y > height - 8) continue
      ctx.fillText(mark.label, 12, y - 6)
    } else {
      const x = transform.x + pos * transform.k
      if (x < 4 || x > width - 64) continue
      ctx.fillText(mark.label, x + 8, 18)
    }
  }
  ctx.restore()
}

function drawLink(
  ctx: CanvasRenderingContext2D,
  source: GraphNode,
  target: GraphNode,
  family: boolean,
  dim: boolean,
) {
  const sx = source.x ?? 0
  const sy = source.y ?? 0
  const tx = target.x ?? 0
  const ty = target.y ?? 0
  ctx.save()
  ctx.globalAlpha = dim ? 0.18 : 1
  ctx.strokeStyle = family ? '#2F523E' : '#CFC6B6'
  ctx.lineWidth = family ? 1.6 : 1
  ctx.beginPath()
  const mx = (sx + tx) / 2
  const my = (sy + ty) / 2
  ctx.moveTo(sx, sy)
  ctx.quadraticCurveTo(mx, my, tx, ty)
  ctx.stroke()
  ctx.restore()
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  node: GraphNode,
  selected: boolean,
  hover: boolean,
  dim: boolean,
) {
  const x = (node.x ?? 0) - node.width / 2
  const y = (node.y ?? 0) - node.height / 2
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
    ctx.fillText(years, x + 14, y + (lines[1] ? 58 : 46))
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
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + width, y, x + width, y + height, radius)
  ctx.arcTo(x + width, y + height, x, y + height, radius)
  ctx.arcTo(x, y + height, x, y, radius)
  ctx.arcTo(x, y, x + width, y, radius)
  ctx.closePath()
}
