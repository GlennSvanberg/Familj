import { forceCenter, forceLink, forceManyBody, forceSimulation } from 'd3-force'
import { select } from 'd3-selection'
import { zoom, zoomIdentity, type ZoomTransform } from 'd3-zoom'
import { useEffect, useMemo, useRef } from 'react'

import { isAliveInYear, neighborhoodIds } from '../lib/family.ts'
import {
  ERA_MARKS,
  GENERATION_YEARS,
  buildFreeLayout,
  buildTimeLayout,
  timeToAxis,
  type GraphLink,
  type GraphNode,
} from '../lib/layout.ts'
import {
  BRANCH_COLORS,
  RELATIONSHIP_LABELS,
  type PersonRecord,
  type RelationshipRecord,
} from '../lib/types.ts'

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
  const dragNodeRef = useRef<GraphNode | null>(null)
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
    const axisLength = mode === 'time' ? (verticalTime ? 2200 : 2800) : 900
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
            .distance((link) => (link.type === 'spouse_of' ? 70 : 110))
            .strength(0.35),
        )
        .force('charge', forceManyBody().strength(-220))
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
      const dark = document.documentElement.dataset.theme !== 'light'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = dark ? '#0b1220' : '#eef3f8'
      ctx.fillRect(0, 0, width, height)

      ctx.save()
      ctx.translate(transform.x, transform.y)
      ctx.scale(transform.k, transform.k)

      if (mode === 'time') {
        drawTimeBands(ctx, axisLength, verticalTime, dark)
      }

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
        const dim =
          activeNeighborhood &&
          !(activeNeighborhood.has(source.id) && activeNeighborhood.has(target.id))
        drawLink(ctx, source, target, link, Boolean(dim), dark)
      }

      for (const node of nodesRef.current) {
        const alive = activeYear == null ? true : isAliveInYear(node.person, activeYear)
        const dim =
          (!alive && activeYear != null) ||
          (activeYear == null &&
            activeNeighborhood != null &&
            !activeNeighborhood.has(node.id)) ||
          (activeHighlights != null && !activeHighlights.has(node.id))
        drawNode(
          ctx,
          node,
          node.id === activeSelected,
          node.id === hoverRef.current,
          dim,
          dark,
        )
      }

      ctx.restore()

      if (mode === 'time') {
        drawEraLabels(ctx, axisLength, verticalTime, transform, width, height, dark)
      }
    }

    const hitTest = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect()
      const transform = transformRef.current
      const x = (clientX - rect.left - transform.x) / transform.k
      const y = (clientY - rect.top - transform.y) / transform.k
      for (let i = nodesRef.current.length - 1; i >= 0; i -= 1) {
        const node = nodesRef.current[i]
        const dx = (node.x ?? 0) - x
        const dy = (node.y ?? 0) - y
        if (dx * dx + dy * dy <= (node.radius + 8) ** 2) return node
      }
      return null
    }

    const zoomBehavior = zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([0.15, 4])
      .filter((event) => {
        if (event.type === 'wheel') return true
        if (event.type === 'mousedown' && hitTest(event.clientX, event.clientY)) {
          return false
        }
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
      const xs = nodes.map((node) => node.x ?? 0)
      const ys = nodes.map((node) => node.y ?? 0)
      let minX = Math.min(...xs) - (verticalTime ? 56 : 80)
      let maxX = Math.max(...xs) + 80
      let minY = Math.min(...ys) - (verticalTime ? 80 : 48)
      let maxY = Math.max(...ys) + 80
      if (mode === 'time') {
        const start = timeToAxis(ERA_MARKS[0], axisLength)
        const end = timeToAxis(ERA_MARKS[ERA_MARKS.length - 1], axisLength)
        if (verticalTime) {
          minY = Math.min(minY, start - 28)
          maxY = Math.max(maxY, end + 28)
        } else {
          minX = Math.min(minX, start - 28)
          maxX = Math.max(maxX, end + 48)
        }
      }
      const width = wrap.clientWidth
      const height = wrap.clientHeight
      const inset = bottomInsetRef.current
      const scale = Math.min(
        1.15,
        0.92 / Math.max((maxX - minX) / width, (maxY - minY) / Math.max(height - inset, 120)),
      )
      const tx = width / 2 - scale * ((minX + maxX) / 2)
      const ty = (height - inset) / 2 - scale * ((minY + maxY) / 2)
      const next = zoomIdentity.translate(tx, ty).scale(scale)
      selection.call(zoomBehavior.transform, next)
    }

    const flyTo = (id: string) => {
      const node = nodesRef.current.find((item) => item.id === id)
      if (!node) return
      const width = wrap.clientWidth
      const height = wrap.clientHeight
      const inset = bottomInsetRef.current
      const scale = Math.max(transformRef.current.k, 0.9)
      const next = zoomIdentity
        .translate(
          width / 2 - scale * (node.x ?? 0),
          (height - inset) / 2 - scale * (node.y ?? 0),
        )
        .scale(scale)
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
        dragNodeRef.current = null
        return
      }
      const node = hitTest(event.clientX, event.clientY)
      if (node) {
        dragNodeRef.current = node
        node.fx = node.x
        node.fy = node.y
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
        const k = Math.min(4, Math.max(0.15, start.k * factor))
        const next = zoomIdentity
          .translate(midX - ((midX - start.x) * k) / start.k, midY - ((midY - start.y) * k) / start.k)
          .scale(k)
        selection.call(zoomBehavior.transform, next)
        return
      }
      const node = hitTest(event.clientX, event.clientY)
      hoverRef.current = node?.id ?? null
      canvas.style.cursor = node ? 'pointer' : 'grab'
      if (dragNodeRef.current) {
        const rect = canvas.getBoundingClientRect()
        const transform = transformRef.current
        dragNodeRef.current.fx =
          (event.clientX - rect.left - transform.x) / transform.k
        dragNodeRef.current.fy =
          (event.clientY - rect.top - transform.y) / transform.k
        dragNodeRef.current.x = dragNodeRef.current.fx
        dragNodeRef.current.y = dragNodeRef.current.fy
        simulation?.alpha(0.3).restart()
        draw()
      }
    }

    const onPointerUp = (event: PointerEvent) => {
      pointersRef.current.delete(event.pointerId)
      if (pointersRef.current.size < 2) pinchRef.current = null
      const dragged = dragNodeRef.current
      if (dragged) {
        const moved =
          Math.hypot(
            (dragged.fx ?? 0) - (dragged.x ?? 0),
            (dragged.fy ?? 0) - (dragged.y ?? 0),
          ) < 1
        dragged.fx = null
        dragged.fy = null
        dragNodeRef.current = null
        const node = hitTest(event.clientX, event.clientY)
        if (node && moved) onSelectRef.current(node.id)
        else if (node && !moved) onSelectRef.current(node.id)
      } else if (pointersRef.current.size === 0) {
        const node = hitTest(event.clientX, event.clientY)
        if (node) onSelectRef.current(node.id)
      }
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerUp)
    window.addEventListener('resize', resize)

    simulation?.on('tick', draw)
    resize()
    fit()

    const api = { fit, flyTo, draw }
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
      | (HTMLDivElement & { graphApi?: { draw: () => void; flyTo: (id: string) => void } })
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

  return (
    <div ref={wrapRef} className="graph-wrap">
      <canvas ref={canvasRef} className="graph-canvas" />
      <div className="graph-tools">
        <button
          type="button"
          onClick={() => {
            const wrap = wrapRef.current as
              | (HTMLDivElement & { graphApi?: { fit: () => void } })
              | null
            wrap?.graphApi?.fit()
          }}
        >
          Visa allt
        </button>
      </div>
    </div>
  )
}

function drawTimeBands(
  ctx: CanvasRenderingContext2D,
  axisLength: number,
  verticalTime: boolean,
  dark: boolean,
) {
  ctx.save()
  ctx.setLineDash([4, 8])
  ctx.strokeStyle = dark ? 'rgba(148,163,184,0.1)' : 'rgba(51,65,85,0.1)'
  ctx.lineWidth = 1
  for (const year of GENERATION_YEARS) {
    if (ERA_MARKS.includes(year)) continue
    const pos = timeToAxis(year, axisLength)
    ctx.beginPath()
    if (verticalTime) {
      ctx.moveTo(-700, pos)
      ctx.lineTo(700, pos)
    } else {
      ctx.moveTo(pos, -700)
      ctx.lineTo(pos, 700)
    }
    ctx.stroke()
  }
  ctx.restore()

  for (let i = 0; i < ERA_MARKS.length; i += 1) {
    const year = ERA_MARKS[i]
    const pos = timeToAxis(year, axisLength)
    if (i < ERA_MARKS.length - 1) {
      const next = timeToAxis(ERA_MARKS[i + 1], axisLength)
      ctx.fillStyle =
        i % 2 === 0
          ? dark
            ? 'rgba(56,189,248,0.035)'
            : 'rgba(3,105,161,0.04)'
          : dark
            ? 'rgba(148,163,184,0.03)'
            : 'rgba(15,23,42,0.03)'
      if (verticalTime) ctx.fillRect(-700, pos, 1400, next - pos)
      else ctx.fillRect(pos, -700, next - pos, 1400)
    }
    ctx.strokeStyle = dark ? 'rgba(148,163,184,0.22)' : 'rgba(51,65,85,0.2)'
    ctx.lineWidth = 1
    ctx.beginPath()
    if (verticalTime) {
      ctx.moveTo(-700, pos)
      ctx.lineTo(700, pos)
    } else {
      ctx.moveTo(pos, -700)
      ctx.lineTo(pos, 700)
    }
    ctx.stroke()
  }
}

function drawEraLabels(
  ctx: CanvasRenderingContext2D,
  axisLength: number,
  verticalTime: boolean,
  transform: ZoomTransform,
  width: number,
  height: number,
  dark: boolean,
) {
  ctx.save()
  ctx.font = '12px ui-sans-serif, system-ui'
  ctx.fillStyle = dark ? 'rgba(226,232,240,0.92)' : 'rgba(15,23,42,0.88)'
  for (const year of ERA_MARKS) {
    const pos = timeToAxis(year, axisLength)
    if (verticalTime) {
      const y = transform.y + pos * transform.k
      if (y < -8 || y > height + 8) continue
      ctx.fillText(String(year), 8, Math.min(height - 6, Math.max(14, y - 4)))
    } else {
      const x = transform.x + pos * transform.k
      if (x < -28 || x > width + 8) continue
      ctx.fillText(String(year), Math.min(width - 40, Math.max(6, x + 4)), 16)
    }
  }
  ctx.restore()
}

function drawLink(
  ctx: CanvasRenderingContext2D,
  source: GraphNode,
  target: GraphNode,
  link: GraphLink,
  dim: boolean,
  dark: boolean,
) {
  const sx = source.x ?? 0
  const sy = source.y ?? 0
  const tx = target.x ?? 0
  const ty = target.y ?? 0
  ctx.save()
  ctx.globalAlpha = dim ? 0.08 : 0.7
  ctx.strokeStyle =
    link.type === 'parent_of'
      ? dark
        ? '#94a3b8'
        : '#475569'
      : link.type === 'spouse_of'
        ? '#f472b6'
        : '#38bdf8'
  ctx.lineWidth = link.type === 'parent_of' ? 1.6 : 1.3
  if (link.verificationStatus !== 'verified') ctx.setLineDash([5, 4])
  ctx.beginPath()
  const mx = (sx + tx) / 2
  const my = (sy + ty) / 2
  ctx.moveTo(sx, sy)
  ctx.quadraticCurveTo(mx + (ty - sy) * 0.08, my - (tx - sx) * 0.08, tx, ty)
  ctx.stroke()

  if (link.type === 'parent_of') {
    const angle = Math.atan2(ty - sy, tx - sx)
    ctx.fillStyle = ctx.strokeStyle
    ctx.beginPath()
    ctx.moveTo(tx, ty)
    ctx.lineTo(tx - 8 * Math.cos(angle - 0.4), ty - 8 * Math.sin(angle - 0.4))
    ctx.lineTo(tx - 8 * Math.cos(angle + 0.4), ty - 8 * Math.sin(angle + 0.4))
    ctx.closePath()
    ctx.fill()
  }

  if (!dim) {
    ctx.fillStyle = dark ? 'rgba(226,232,240,0.7)' : 'rgba(15,23,42,0.7)'
    ctx.font = '10px ui-sans-serif, system-ui'
    ctx.fillText(RELATIONSHIP_LABELS[link.type], mx + 4, my - 4)
  }
  ctx.restore()
}

function drawNode(
  ctx: CanvasRenderingContext2D,
  node: GraphNode,
  selected: boolean,
  hover: boolean,
  dim: boolean,
  dark: boolean,
) {
  const x = node.x ?? 0
  const y = node.y ?? 0
  const color = BRANCH_COLORS[node.person.branch]
  ctx.save()
  ctx.globalAlpha = dim ? 0.16 : 1
  if (selected || hover) {
    ctx.beginPath()
    ctx.fillStyle = `${color}55`
    ctx.arc(x, y, node.radius + 10, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.fillStyle = color
  ctx.arc(x, y, node.radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = selected ? 3 : 2
  ctx.strokeStyle = dark ? '#f8fafc' : '#0f172a'
  if (node.person.verificationStatus !== 'verified') ctx.setLineDash([4, 3])
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = dark ? '#e2e8f0' : '#0f172a'
  ctx.font = `${selected ? 13 : 12}px ui-sans-serif, system-ui`
  ctx.textAlign = 'center'
  ctx.fillText(node.person.firstName, x, y + node.radius + 14)
  ctx.fillStyle = dark ? 'rgba(226,232,240,0.65)' : 'rgba(15,23,42,0.6)'
  ctx.font = '11px ui-sans-serif, system-ui'
  if (node.person.birthYear) {
    ctx.fillText(String(node.person.birthYear), x, y + 4)
  }
  ctx.restore()
}
