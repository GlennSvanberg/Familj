import { select } from 'd3-selection'
import { zoom, zoomIdentity, type ZoomTransform } from 'd3-zoom'
import { useEffect, useMemo, useRef, useState } from 'react'

import { isAliveInYear, lifespanShort } from '../lib/family.ts'
import { ancestorIds, buildFamilyIndex, lineageToFocus, linkOnLineage } from '../lib/kinship.ts'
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
  onClear?: () => void
  onExpandFamily: (familyKey: string) => void
  onCameraSettled?: () => void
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
  onClear,
  onExpandFamily,
  onCameraSettled,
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
  const pointerStartsRef = useRef(new Map<number, { x: number; y: number }>())
  const pinchRef = useRef<{ dist: number; transform: ZoomTransform } | null>(null)
  const fittedRef = useRef(false)
  const cameraKeyRef = useRef('')
  const flyToIdRef = useRef(flyToId)
  const flyToGenerationRef = useRef(flyToGeneration)
  flyToIdRef.current = flyToId
  flyToGenerationRef.current = flyToGeneration

  const [compact, setCompact] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  )

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const sync = () => setCompact(wrap.clientWidth < 768)
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(wrap)
    return () => observer.disconnect()
  }, [])

  const index = useMemo(
    () => buildFamilyIndex(people, relationships),
    [people, relationships],
  )

  const lineage = useMemo(
    () => lineageToFocus(selectedId, focusId, index),
    [selectedId, focusId, index],
  )

  const onSelectRef = useRef(onSelect)
  const onClearRef = useRef(onClear)
  const onExpandRef = useRef(onExpandFamily)
  const onCameraSettledRef = useRef(onCameraSettled)
  const selectedIdRef = useRef(selectedId)
  const bottomInsetRef = useRef(bottomInset)
  const yearCursorRef = useRef(yearCursor)
  const highlightIdsRef = useRef(highlightIds)
  const lineageRef = useRef(lineage)
  onSelectRef.current = onSelect
  onClearRef.current = onClear
  onExpandRef.current = onExpandFamily
  onCameraSettledRef.current = onCameraSettled
  selectedIdRef.current = selectedId
  bottomInsetRef.current = bottomInset
  yearCursorRef.current = yearCursor
  highlightIdsRef.current = highlightIds
  lineageRef.current = lineage

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    const layout = buildTreeLayout({
      people,
      relationships,
      compact,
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
      drawGenerationGuides(ctx, bandsRef.current, nodesRef.current)

      const lookup = nodeById()
      const activeLineage = lineageRef.current
      const activeYear = yearCursorRef.current
      const activeHighlights = highlightIdsRef.current
      const activeSelected = selectedIdRef.current
      const lineageOn = activeLineage.active

      for (const link of linksRef.current) {
        const source = lookup.get(link.source)
        const target = lookup.get(link.target)
        if (!source || !target) continue
        const onLine = lineageOn && linkOnLineage(source.id, target.id, activeLineage.personIds)
        const dim =
          (lineageOn && !onLine) ||
          (!lineageOn &&
            activeHighlights != null &&
            !(activeHighlights.has(source.id) && activeHighlights.has(target.id)))
        drawLink(ctx, source, target, link.type, onLine, Boolean(dim))
      }

      for (const node of nodesRef.current) {
        if (node.kind === 'badge') {
          drawBadge(ctx, node, node.id === hoverRef.current, lineageOn)
          continue
        }
        const alive = activeYear == null ? true : isAliveInYear(node.person, activeYear)
        const onLine = lineageOn && activeLineage.personIds.has(node.id)
        const dim =
          (!alive && activeYear != null) ||
          (lineageOn && !onLine) ||
          (!lineageOn && activeHighlights != null && !activeHighlights.has(node.id))
        drawCard(
          ctx,
          node,
          node.id === activeSelected,
          node.id === hoverRef.current,
          dim,
          onLine,
        )
      }

      ctx.restore()
      drawGenerationLabels(ctx, bandsRef.current, transform, height)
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
      .scaleExtent([0.18, 2.4])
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

    const viewMetrics = () => {
      const width = wrap.clientWidth
      const height = wrap.clientHeight
      const inset = Math.max(bottomInsetRef.current, compact ? 72 : 88)
      const topPad = 28
      return { width, height, inset, topPad }
    }

    const applyTransform = (tx: number, ty: number, scale: number) => {
      selection.call(zoomBehavior.transform, zoomIdentity.translate(tx, ty).scale(scale))
    }

    const avoidClippedCards = (keepGeneration?: number) => {
      const { height, inset, topPad } = viewMetrics()
      const transform = transformRef.current
      let shift = 0
      for (const node of nodesRef.current) {
        const top = transform.y + (node.y - node.height / 2) * transform.k
        const bottom = transform.y + (node.y + node.height / 2) * transform.k
        if (bottom <= 0 || top >= height - inset) continue
        if (top < topPad && bottom > 0) {
          if (keepGeneration != null && node.generation === keepGeneration) {
            shift = Math.max(shift, topPad - top)
          } else {
            shift = Math.min(shift, -bottom - 10)
          }
        }
      }
      if (Math.abs(shift) > 0.5) {
        applyTransform(transform.x, transform.y + shift, transform.k)
      }
    }

    const frameNodes = (
      ids: string[],
      padding: number,
      maxScale: number,
      anchor: 'center' | 'lower' = 'center',
    ) => {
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
      const maxY = Math.max(...ys) + padding + 20
      const { width, height, inset, topPad } = viewMetrics()
      const scale = Math.max(
        0.18,
        Math.min(
          maxScale,
          (width - 28) / Math.max(maxX - minX, 1),
          (height - inset - topPad - 16) / Math.max(maxY - minY, 1),
        ),
      )
      const tx = width / 2 - scale * ((minX + maxX) / 2)
      let ty = (height - inset) / 2 - scale * ((minY + maxY) / 2)
      if (anchor === 'lower') {
        const focus =
          nodes.find((node) => node.id === focusId) ??
          nodes.slice().sort((a, b) => b.y - a.y)[0]
        const desired = height - inset - 28 - scale * (focus.height / 2)
        const shifted = desired - scale * focus.y
        const topAfter = shifted + scale * minY
        ty = topAfter < topPad ? topPad - scale * minY : shifted
      }
      applyTransform(tx, ty, scale)
      avoidClippedCards(anchor === 'lower' ? undefined : nodes[0]?.generation)
    }

    const fitStart = () => {
      const maxGeneration = compact || scope === 'all' ? 2 : 3
      const nearby = startIdsRef.current.filter((id) => {
        const node = nodesRef.current.find((item) => item.id === id && item.kind === 'person')
        return Boolean(node && node.generation <= maxGeneration)
      })
      const fallback = nodesRef.current
        .filter(
          (node) =>
            node.kind === 'person' &&
            node.generation <= maxGeneration &&
            (node.id === focusId || node.generation === 2),
        )
        .map((node) => node.id)
      frameNodes(nearby.length > 0 ? nearby : fallback, compact ? 24 : 48, 1, 'lower')
    }

    const flyTo = (id: string) => {
      const node = nodesRef.current.find((item) => item.id === id)
      if (!node) return
      const { width, height, inset, topPad } = viewMetrics()
      const transform = transformRef.current
      const left = transform.x + (node.x - node.width / 2) * transform.k
      const right = transform.x + (node.x + node.width / 2) * transform.k
      const top = transform.y + (node.y - node.height / 2) * transform.k
      const bottom = transform.y + (node.y + node.height / 2) * transform.k
      const visible =
        left >= 12 &&
        right <= width - 12 &&
        top >= topPad &&
        bottom <= height - inset - 12
      if (visible) return
      const scale = transform.k
      const tx = width / 2 - scale * node.x
      const ty = (height - inset) / 2 - scale * node.y
      applyTransform(tx, ty, scale)
    }

    const frameLineage = () => {
      const ids = [...lineageRef.current.personIds]
      const nodes = nodesRef.current.filter((node) => ids.includes(node.id) && node.kind === 'person')
      if (nodes.length === 0) return
      const selected =
        nodes.find((node) => node.id === selectedIdRef.current) ??
        nodes.slice().sort((a, b) => a.y - b.y)[0]
      const xs = nodes.flatMap((node) => [node.x - node.width / 2, node.x + node.width / 2])
      const ys = nodes.flatMap((node) => [node.y - node.height / 2, node.y + node.height / 2])
      const minX = Math.min(...xs)
      const maxX = Math.max(...xs)
      const minY = Math.min(...ys)
      const maxY = Math.max(...ys)
      const { width, height, inset, topPad } = viewMetrics()
      const fitScale = Math.min(
        compact ? 0.95 : 1,
        (width - 36) / Math.max(maxX - minX + 48, 1),
        (height - inset - topPad - 24) / Math.max(maxY - minY + 56, 1),
      )
      const readable = compact ? 0.62 : 0.68
      if (fitScale >= readable) {
        frameNodes(ids, compact ? 18 : 36, compact ? 0.95 : 1)
        return
      }
      const scale = readable
      let tx = width / 2 - scale * selected.x
      const selectedLeft = tx + scale * (selected.x - selected.width / 2)
      const selectedRight = tx + scale * (selected.x + selected.width / 2)
      if (selectedLeft < 16) tx += 16 - selectedLeft
      if (selectedRight > width - 16) tx -= selectedRight - (width - 16)
      const selectedTop = selected.y - selected.height / 2
      const ty = topPad + 28 - scale * selectedTop
      applyTransform(tx, ty, scale)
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
        pool.slice().sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0]
      const { width, height, inset, topPad } = viewMetrics()
      const scale = 1
      const bandY = focus.y
      const targetScreenY = Math.min(
        height - inset - 80,
        Math.max(topPad + 90, (height - inset) * 0.38),
      )
      const tx = width / 2 - scale * focus.x
      const ty = targetScreenY - scale * bandY
      applyTransform(tx, ty, scale)
      avoidClippedCards(generation)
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
      const point = { x: event.clientX, y: event.clientY }
      pointersRef.current.set(event.pointerId, point)
      pointerStartsRef.current.set(event.pointerId, point)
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
      const start = pointerStartsRef.current.get(event.pointerId)
      pointersRef.current.delete(event.pointerId)
      pointerStartsRef.current.delete(event.pointerId)
      if (pointersRef.current.size < 2) pinchRef.current = null
      if (!start) return
      if (event.type === 'pointercancel') return
      const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8
      if (moved || pointersRef.current.size > 0) return
      const node = hitTest(event.clientX, event.clientY)
      if (!node) {
        onClearRef.current?.()
        return
      }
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
    const cameraKey = `${focusId}|${scope}|${showSiblings ? '1' : '0'}|${compact ? 'c' : 'd'}`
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
    flyToIdRef.current = null
    flyToGenerationRef.current = null
    onCameraSettledRef.current?.()

    const api = { fit: fitStart, flyTo, flyToBand, frameLineage, draw, zoomBy }
    ;(wrap as HTMLDivElement & { graphApi?: typeof api }).graphApi = api

    return () => {
      selection.on('.zoom', null)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
      window.removeEventListener('resize', resize)
    }
  }, [people, relationships, focusId, scope, showSiblings, expandedFamilyKeys, index, compact])

  useEffect(() => {
    const wrap = wrapRef.current as
      | (HTMLDivElement & { graphApi?: { draw: () => void } })
      | null
    wrap?.graphApi?.draw()
  }, [selectedId, highlightIds, yearCursor, lineage])

  useEffect(() => {
    if (!flyToId) return
    const wrap = wrapRef.current as
      | (HTMLDivElement & { graphApi?: { flyTo: (id: string) => void } })
      | null
    wrap?.graphApi?.flyTo(flyToId)
    onCameraSettled?.()
  }, [flyToId, onCameraSettled])

  useEffect(() => {
    if (flyToGeneration == null) return
    const wrap = wrapRef.current as
      | (HTMLDivElement & { graphApi?: { flyToBand: (generation: number) => void } })
      | null
    wrap?.graphApi?.flyToBand(flyToGeneration)
    onCameraSettled?.()
  }, [flyToGeneration, onCameraSettled])

  useEffect(() => {
    const wrap = wrapRef.current as
      | (HTMLDivElement & { graphApi?: { fit: () => void } })
      | null
    wrap?.graphApi?.fit()
    onCameraSettled?.()
  }, [recenterToken, onCameraSettled])

  useEffect(() => {
    if (!selectedId) return
    const wrap = wrapRef.current as
      | (HTMLDivElement & { graphApi?: { frameLineage: () => void } })
      | null
    wrap?.graphApi?.frameLineage()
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
    <div ref={wrapRef} className={`graph-wrap ${bottomInset > 0 ? 'with-sheet' : ''}`}>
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
  nodes: GraphNode[],
) {
  if (nodes.length === 0) return
  const xs = nodes.map((node) => node.x)
  const minX = Math.min(...xs) - 280
  const maxX = Math.max(...xs) + 280
  ctx.save()
  ctx.strokeStyle = '#E4DDD0'
  ctx.lineWidth = 1
  for (const band of bands) {
    ctx.beginPath()
    ctx.moveTo(minX, band.pos)
    ctx.lineTo(maxX, band.pos)
    ctx.stroke()
  }
  ctx.restore()
}

function drawGenerationLabels(
  ctx: CanvasRenderingContext2D,
  bands: GenerationBand[],
  transform: ZoomTransform,
  height: number,
) {
  ctx.save()
  ctx.font = '12px Inter, ui-sans-serif, system-ui'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  for (const band of bands) {
    const text = band.label
    const textWidth = ctx.measureText(text).width
    const y = transform.y + (band.pos - 52) * transform.k
    if (y < 16 || y > height - 16) continue
    ctx.fillStyle = 'rgba(250, 248, 244, 0.94)'
    ctx.fillRect(8, y - 12, textWidth + 10, 16)
    ctx.fillStyle = '#6E675E'
    ctx.fillText(text, 12, y)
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
) {
  ctx.save()
  ctx.globalAlpha = dim ? 0.14 : 1
  ctx.strokeStyle = family ? '#2F523E' : '#CFC6B6'
  ctx.lineWidth = family ? 2.6 : 1.15
  ctx.beginPath()
  if (type === 'spouse_of') {
    const left = source.x < target.x ? source : target
    const right = source.x < target.x ? target : source
    ctx.moveTo(left.x + left.width / 2, left.y)
    ctx.lineTo(right.x - right.width / 2, right.y)
  } else {
    const parent = source.y < target.y ? source : target
    const child = source.y < target.y ? target : source
    const startY = parent.y + parent.height / 2
    const endY = child.y - child.height / 2
    const midY = (startY + endY) / 2
    ctx.moveTo(parent.x, startY)
    ctx.lineTo(parent.x, midY)
    ctx.lineTo(child.x, midY)
    ctx.lineTo(child.x, endY)
  }
  ctx.stroke()
  ctx.restore()
}

function drawBadge(
  ctx: CanvasRenderingContext2D,
  node: GraphNode,
  hover: boolean,
  dimmed: boolean,
) {
  const x = node.x - node.width / 2
  const y = node.y - node.height / 2
  ctx.save()
  ctx.globalAlpha = dimmed ? 0.28 : 1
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
  onLine: boolean,
) {
  const x = node.x - node.width / 2
  const y = node.y - node.height / 2
  ctx.save()
  ctx.globalAlpha = dim ? 0.26 : 1
  roundRect(ctx, x, y, node.width, node.height, 10)
  ctx.fillStyle = onLine ? '#F7F6F1' : '#FFFFFF'
  ctx.fill()
  ctx.lineWidth = onLine || selected ? 2.1 : 1
  ctx.strokeStyle = onLine || selected ? '#2F523E' : hover ? '#C9BBA6' : '#E4DDD0'
  ctx.stroke()

  ctx.fillStyle = onLine ? '#2F523E' : BRANCH_COLORS[node.person.branch]
  ctx.fillRect(x, y + 8, onLine ? 4 : 3, node.height - 16)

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
