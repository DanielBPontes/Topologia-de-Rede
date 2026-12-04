import { memo, type ComponentType } from 'react'
import {
  BaseEdge, EdgeLabelRenderer, Handle, NodeResizer, Position, getBezierPath, getSmoothStepPath, getStraightPath,
  type Edge, type EdgeProps, type Node, type NodeProps,
} from '@xyflow/react'
import { Cable, CircleHelp, Layers3, Lock, MonitorUp, Plug, ShieldQuestion, StickyNote, Usb, Waves, Wifi, Zap, type LucideProps } from 'lucide-react'
import { Hardware } from './Hardware'
import { absolutePlacement, categories, origins, statuses, type Device, type LinkType, type Model, type Note, type Status, type Topology, type Wire, type Zone } from './domain'

export type DeviceData = { device: Device; model: Model; inspected: boolean; status: Status; rmm: boolean; dimmed: boolean }
type DeviceNode = Node<DeviceData, 'device'>
type ZoneNode = Node<{ zone: Zone; count: number; editable: boolean; onResize: (id: string, width: number, height: number, x: number, y: number) => void }, 'zone'>
type NoteNode = Node<{ note: Note }, 'note'>
export type StudioNode = DeviceNode | ZoneNode | NoteNode
type Emphasis = 'active' | 'related' | 'path' | 'none' | 'dim'
type WireEdge = Edge<{ wire: Wire; emphasis: Emphasis; labels: boolean; sourceLabel?: string; targetLabel?: string; route: Route }, 'wire'>

const handles = [Position.Top, Position.Right, Position.Bottom, Position.Left]

/** Conteúdo do nó separado do invólucro: durante o arraste só a posição muda e este bloco não re-renderiza. */
const DeviceBody = memo(function DeviceBody({ data, selected }: { data: DeviceData; selected: boolean }) {
  const { device, model, inspected, status, rmm, dimmed } = data
  return <div className={`device-node ${selected || inspected ? 'is-selected' : ''} kind-${model.kind} state-${status} ${dimmed ? 'is-dimmed' : ''}`} aria-label={device.name} title={`${device.name} · ${statuses[status]}`}>
    {handles.map(side => <Handle key={side} id={side} type="source" position={side} className="device-handle" />)}
    <div className={`node-art art-${model.kind}`}>
      {model.front ? <img src={model.front} alt="" draggable={false} /> : <Hardware kind={model.kind} />}
      <i className={`status-dot status-${status}`} />
    </div>
    <strong title={device.name}>{device.name}</strong>
    <small title={device.ip || categories[model.kind]}>{device.ip || (model.kind === 'rack' ? 'Rack 24U' : categories[model.kind])}</small>
    {rmm && <span className="rmm-chip" title="Vinculado ao RMM"><MonitorUp size={9} /></span>}
  </div>
})
const DeviceNodeView = ({ data, selected }: NodeProps<DeviceNode>) => <DeviceBody data={data} selected={Boolean(selected)} />

const ZoneNodeView = memo(function ZoneNodeView({ id, data, selected }: NodeProps<ZoneNode>) {
  return <div className={`zone-node tone-${data.zone.tone} ${selected ? 'is-selected' : ''}`}>
    <NodeResizer isVisible={selected && data.editable} minWidth={160} minHeight={110} color="var(--accent)" handleClassName="zone-resize-handle" lineClassName="zone-resize-line"
      onResizeEnd={(_, params) => data.onResize(id, params.width, params.height, params.x, params.y)} />
    <div className="zone-heading"><Layers3 size={13} /><span>{data.zone.name}</span><small>{data.count}</small></div>
  </div>
})

const NoteNodeView = memo(function NoteNodeView({ data, selected }: NodeProps<NoteNode>) {
  return <div className={`note-node tone-${data.note.tone} ${selected ? 'is-selected' : ''}`}><StickyNote size={15} /><span>{data.note.text}</span></div>
})

/* ------------------------------- cabos -------------------------------- */
type Icon = ComponentType<LucideProps>
export const mediumStyles: Record<LinkType, { color: string; dash?: string; width: number; round?: boolean; icon?: Icon }> = {
  'Ethernet RJ45': { color: 'var(--cable-eth)', width: 1.6 },
  'Fibra óptica': { color: 'var(--cable-fiber)', width: 2.1, icon: Waves },
  'Wi-Fi': { color: 'var(--cable-wifi)', dash: '0.1 5.5', width: 2.6, round: true, icon: Wifi },
  'Telefonia RJ11': { color: 'var(--cable-phone)', width: 1.3, dash: '12 3' },
  'Telefonia IP': { color: 'var(--cable-phone)', width: 1.6 },
  VPN: { color: 'var(--cable-vpn)', dash: '11 4 2 4', width: 1.7, icon: Lock },
  'Cabo coaxial': { color: 'var(--cable-coax)', width: 2.4 },
  USB: { color: 'var(--cable-usb)', width: 1.4, icon: Usb },
  'Alimentação elétrica': { color: 'var(--cable-power)', width: 1.5, dash: '1 0', icon: Zap },
  Genérica: { color: 'var(--cable-generic)', width: 1.4, icon: Plug },
}
const originDash = { assumed: '7 5', unknown: '2.5 4.5' } as const

/** Posição de um rótulo de porta: ancorado a 8 px da borda do equipamento, sem cobrir a alça. */
function tagTransform(x: number, y: number, side: Position, extra: number) {
  const gap = 9 + extra
  if (side === Position.Top) return `translate(${x}px, ${y - gap}px) translate(-50%, -100%)`
  if (side === Position.Bottom) return `translate(${x}px, ${y + gap}px) translate(-50%, 0)`
  if (side === Position.Left) return `translate(${x - gap}px, ${y}px) translate(-100%, -50%)`
  return `translate(${x + gap}px, ${y}px) translate(0, -50%)`
}

function WireEdgeView({ id, data, selected }: EdgeProps<WireEdge>) {
  const wire = data?.wire
  const route = data?.route
  if (!wire || !route) return null
  const ends = { sourceX: route.sx, sourceY: route.sy, sourcePosition: route.sp, targetX: route.tx, targetY: route.ty, targetPosition: route.tp }
  const [d, labelX, labelY] = wire.style === 'curva' ? getBezierPath(ends) : wire.style === 'reta'
    ? getStraightPath(ends) : getSmoothStepPath({ ...ends, borderRadius: 8, offset: 16, centerX: route.cx, centerY: route.cy })
  const emphasis: Emphasis = selected ? 'active' : data.emphasis
  const look = mediumStyles[wire.medium] ?? mediumStyles['Ethernet RJ45']
  const dash = wire.medium === 'Wi-Fi' || wire.medium === 'VPN' ? look.dash : wire.origin === 'assumed' || wire.origin === 'unknown' ? originDash[wire.origin] : look.dash
  const active = emphasis === 'active'
  const strong = active || emphasis === 'related' || emphasis === 'path'
  const stroke = active ? 'var(--wire-active)' : wire.color || look.color
  // Ícones de energia/USB/genérico só aparecem quando o cabo está em destaque, para não poluir o mapa.
  const quietIcon = wire.medium === 'Alimentação elétrica' || wire.medium === 'USB' || wire.medium === 'Genérica'
  const MediumIcon = quietIcon && !strong && !data.labels ? undefined : look.icon
  const doubtful = wire.origin === 'assumed' || wire.origin === 'unknown'
  const OriginIcon = wire.origin === 'assumed' ? ShieldQuestion : CircleHelp
  const showEnds = data.labels || active
  return <>
    {/* "Halo" com a cor do fundo: separa visualmente cabos que se cruzam ou correm lado a lado. */}
    <path d={d} fill="none" className="wire-halo" strokeWidth={look.width + 3.2} pointerEvents="none" />
    {(active || emphasis === 'path') && <path d={d} fill="none" stroke={active ? 'var(--wire-active)' : 'var(--wire-path)'} strokeWidth={active ? 9 : 7} opacity={active ? 0.2 : 0.16} pointerEvents="none" strokeLinecap="round" strokeLinejoin="round" />}
    <BaseEdge id={id} path={d} interactionWidth={14} className={`wire-path emphasis-${emphasis}`} style={{
      stroke, strokeWidth: look.width + (active ? 1.3 : strong ? 0.7 : 0), strokeDasharray: dash, strokeLinejoin: 'round',
      strokeLinecap: look.round ? 'round' : undefined, opacity: emphasis === 'dim' ? 0.28 : strong ? 1 : 0.85,
    }} />
    {active && wire.medium !== 'Wi-Fi' && <path d={d} fill="none" className="wire-flow" pointerEvents="none" />}
    {active && <><circle cx={route.sx} cy={route.sy} r="3.4" className="wire-end-dot" /><circle cx={route.tx} cy={route.ty} r="3.4" className="wire-end-dot" /></>}
    <EdgeLabelRenderer>
      {active ? <div className="cable-label" style={{ transform: `translate(${labelX}px, ${labelY}px) translate(-50%, -50%)` }}>
        {MediumIcon ? <MediumIcon size={11} strokeWidth={2.3} /> : <Cable size={11} strokeWidth={2.3} />}
        <strong>{wire.cable || wire.medium}</strong>
        {wire.speed && <><i />{wire.speed}</>}
        {doubtful && <><i /><OriginIcon size={11} strokeWidth={2.3} className={`origin-${wire.origin}`} /></>}
      </div> : (MediumIcon || doubtful) && <div className={`edge-badges ${emphasis}`} style={{ transform: `translate(${labelX}px, ${labelY}px) translate(-50%, -50%)` }}>
        {MediumIcon && <span className="edge-badge medium" style={{ color: wire.color || look.color }} title={wire.medium}><MediumIcon size={10} strokeWidth={2.3} /></span>}
        {doubtful && <span className={`edge-badge origin-${wire.origin}`} title={origins[wire.origin]}><OriginIcon size={10} strokeWidth={2.3} /></span>}
      </div>}
      {showEnds && data.sourceLabel && <span className={`port-tag ${active ? 'active' : ''}`} style={{ transform: tagTransform(route.sx, route.sy, route.sp, route.sStagger) }}>{data.sourceLabel}</span>}
      {showEnds && data.targetLabel && <span className={`port-tag ${active ? 'active' : ''}`} style={{ transform: tagTransform(route.tx, route.ty, route.tp, route.tStagger) }}>{data.targetLabel}</span>}
    </EdgeLabelRenderer>
  </>
}
export const nodeTypes = { device: DeviceNodeView, zone: ZoneNodeView, note: NoteNodeView }
export const edgeTypes = { wire: WireEdgeView }

/* ----------------------------- construção ----------------------------- */
const dataCache = new Map<string, DeviceData>()
function deviceData(next: DeviceData): DeviceData {
  // Reaproveita o objeto de dados quando nada mudou, evitando re-renderizar o nó (topologias grandes).
  const previous = dataCache.get(next.device.id)
  if (previous && previous.device === next.device && previous.model === next.model && previous.inspected === next.inspected
    && previous.status === next.status && previous.rmm === next.rmm && previous.dimmed === next.dimmed) return previous
  dataCache.set(next.device.id, next)
  return next
}

export function graphNodes(topology: Topology, models: Map<string, Model>, inspected: string | undefined, status: (id: string) => Status,
  zoneOptions: { editable: boolean; onResize: ZoneNode['data']['onResize'] }, focus?: Set<string>): StudioNode[] {
  const counts = new Map<string, number>()
  for (const device of topology.devices) {
    const group = topology.layout[device.id]?.group
    if (group) counts.set(group, (counts.get(group) ?? 0) + 1)
  }
  const zones: ZoneNode[] = topology.zones.map(zone => ({
    id: zone.id, type: 'zone', position: topology.layout[zone.id], zIndex: 1,
    width: zone.width, height: zone.height, dragHandle: '.zone-heading', data: { zone, count: counts.get(zone.id) ?? 0, ...zoneOptions },
  }))
  const devices: DeviceNode[] = topology.devices.flatMap(device => {
    const model = models.get(device.modelId)
    if (!model) return []
    const placement = topology.layout[device.id] ?? { x: 0, y: 0 }
    return [{
      id: device.id, type: 'device', position: { x: placement.x, y: placement.y }, parentId: placement.group, zIndex: 4,
      data: deviceData({ device, model, inspected: inspected === device.id, status: status(device.id), rmm: Boolean(device.rmmId), dimmed: Boolean(focus && !focus.has(device.id)) }),
      width: model.kind === 'camera' ? 92 : model.width, height: model.height,
    }]
  })
  const notes: NoteNode[] = topology.notes.map(note => ({ id: note.id, type: 'note', position: topology.layout[note.id], zIndex: 5, data: { note } }))
  return [...zones, ...devices, ...notes]
}

/** Caminho (ids de cabos) do equipamento até um provedor de internet, ignorando energia e USB. */
export function upstreamPath(topology: Topology, models: Map<string, Model>, start: string): string[] {
  const kindOf = (id: string) => models.get(topology.devices.find(item => item.id === id)?.modelId ?? '')?.kind
  if (kindOf(start) === 'isp') return []
  const data = topology.wires.filter(wire => wire.medium !== 'Alimentação elétrica' && wire.medium !== 'USB' && wire.medium !== 'VPN')
  const previous = new Map<string, { node: string; wire: string }>([[start, { node: '', wire: '' }]])
  const queue = [start]
  while (queue.length) {
    const current = queue.shift()!
    if (current !== start && kindOf(current) === 'isp') {
      const path: string[] = []
      let step = current
      while (step !== start) { const back = previous.get(step)!; path.push(back.wire); step = back.node }
      return path
    }
    for (const wire of data) {
      const next = wire.source === current ? wire.target : wire.target === current ? wire.source : ''
      if (next && !previous.has(next)) { previous.set(next, { node: current, wire: wire.id }); queue.push(next) }
    }
  }
  return []
}

type Rect = { x: number; y: number; w: number; h: number; parent?: string }
const vertical = (side: Position) => side === Position.Top || side === Position.Bottom

/** Escolha dos lados de saída/entrada (mesma heurística do layout original, agora com posições ao vivo). */
function sides(S: Rect, T: Rect, zone?: Rect): [Position, Position] {
  const dx = T.x - S.x
  const dy = T.y - S.y
  const sameGroup = T.parent && S.parent === T.parent
  if (sameGroup && Math.abs(dy) > 70) return dy > 0 ? [Position.Bottom, Position.Top] : [Position.Top, Position.Bottom]
  if (zone && !sameGroup && dy > 135) return [Position.Bottom, Position.Top]
  if (zone && !sameGroup && dy > 56 && S.y < zone.y && Math.abs(dx) > 170) return [dx > 0 ? Position.Right : Position.Left, Position.Top]
  if (zone && !sameGroup && dx > 250 && T.x - zone.x > 145) return [Position.Right, Position.Top]
  if (Math.abs(dx) * 0.65 > Math.abs(dy)) return dx > 0 ? [Position.Right, Position.Left] : [Position.Left, Position.Right]
  return dy > 0 ? [Position.Bottom, Position.Top] : [Position.Top, Position.Bottom]
}

function anchor(rect: Rect, side: Position, shift: number) {
  if (side === Position.Top) return { x: rect.x + rect.w / 2 + shift, y: rect.y }
  if (side === Position.Bottom) return { x: rect.x + rect.w / 2 + shift, y: rect.y + rect.h }
  if (side === Position.Left) return { x: rect.x, y: rect.y + rect.h / 2 + shift }
  return { x: rect.x + rect.w, y: rect.y + rect.h / 2 + shift }
}

export type Route = { sx: number; sy: number; tx: number; ty: number; sp: Position; tp: Position; cx?: number; cy?: number; sStagger: number; tStagger: number }
type End = { wire: string; end: 's' | 't'; toward: number }

/**
 * Roteamento dos cabos a partir das posições atuais dos nós (inclusive durante o arraste):
 *  1. escolhe o lado de cada extremidade;
 *  2. distribui os cabos que saem do mesmo lado ao longo da borda (sem empilhar no mesmo ponto),
 *     ordenados pela posição do destino para não se cruzarem na saída;
 *  3. escalona a dobra dos cabos de um mesmo "leque", para que os trechos paralelos não se sobreponham.
 */
export function routeWires(topology: Topology, nodes: StudioNode[]): Map<string, Route> {
  const byId = new Map(nodes.map(node => [node.id, node]))
  const rects = new Map<string, Rect>()
  const rectOf = (id: string): Rect | undefined => {
    const cached = rects.get(id)
    if (cached) return cached
    const node = byId.get(id)
    if (!node) return undefined
    const parent = node.parentId ? rectOf(node.parentId) : undefined
    const rect = { x: node.position.x + (parent?.x ?? 0), y: node.position.y + (parent?.y ?? 0), w: node.width ?? node.measured?.width ?? 128, h: node.height ?? node.measured?.height ?? 79, parent: node.parentId }
    rects.set(id, rect)
    return rect
  }
  const chosen = new Map<string, [Position, Position]>()
  const fans = new Map<string, End[]>()
  for (const wire of topology.wires) {
    const S = rectOf(wire.source), T = rectOf(wire.target)
    if (!S || !T) continue
    const pair = sides(S, T, T.parent ? rectOf(T.parent) : undefined)
    chosen.set(wire.id, pair)
    const add = (key: string, item: End) => fans.set(key, [...(fans.get(key) ?? []), item])
    add(`${wire.source}|${pair[0]}`, { wire: wire.id, end: 's', toward: vertical(pair[0]) ? T.x + T.w / 2 : T.y + T.h / 2 })
    add(`${wire.target}|${pair[1]}`, { wire: wire.id, end: 't', toward: vertical(pair[1]) ? S.x + S.w / 2 : S.y + S.h / 2 })
  }
  // Deslocamento ao longo da borda e "fileira" do rótulo da porta.
  const shift = new Map<string, number>()
  const stagger = new Map<string, number>()
  const fanSize = new Map<string, number>()
  for (const [key, items] of fans) {
    const [id, sideText] = key.split('|')
    const side = sideText as Position
    const rect = rects.get(id)!
    items.sort((a, b) => a.toward - b.toward || a.wire.localeCompare(b.wire))
    const length = vertical(side) ? rect.w : rect.h
    const spacing = items.length > 1 ? Math.min(vertical(side) ? 16 : 13, (length - 26) / (items.length - 1)) : 0
    items.forEach((item, index) => {
      shift.set(`${item.wire}|${item.end}`, (index - (items.length - 1) / 2) * spacing)
      stagger.set(`${item.wire}|${item.end}`, vertical(side) && spacing < 34 ? (index % 2) * 17 : 0)
      fanSize.set(`${item.wire}|${item.end}`, items.length)
    })
  }
  const routes = new Map<string, Route>()
  for (const wire of topology.wires) {
    const pair = chosen.get(wire.id)
    if (!pair) continue
    const S = rects.get(wire.source)!, T = rects.get(wire.target)!
    const a = anchor(S, pair[0], shift.get(`${wire.id}|s`) ?? 0)
    const b = anchor(T, pair[1], shift.get(`${wire.id}|t`) ?? 0)
    routes.set(wire.id, { sx: a.x, sy: a.y, tx: b.x, ty: b.y, sp: pair[0], tp: pair[1], sStagger: stagger.get(`${wire.id}|s`) ?? 0, tStagger: stagger.get(`${wire.id}|t`) ?? 0 })
  }
  // Dobras escalonadas: em cada leque, o cabo cujo destino está mais distante dobra primeiro.
  for (const [key, items] of fans) {
    const side = key.split('|')[1] as Position
    const opposite = (route: Route) => (route.sp === Position.Bottom && route.tp === Position.Top) || (route.sp === Position.Top && route.tp === Position.Bottom)
      || (route.sp === Position.Right && route.tp === Position.Left) || (route.sp === Position.Left && route.tp === Position.Right)
    const members = items.filter(item => {
      const route = routes.get(item.wire)
      if (!route || !opposite(route)) return false
      const other = fanSize.get(`${item.wire}|${item.end === 's' ? 't' : 's'}`) ?? 1
      return items.length > other || (items.length === other && item.end === 's')
    })
    if (members.length < 2) continue
    const axis = vertical(side)
    const here = (route: Route, end: 's' | 't') => end === 's' ? (axis ? route.sx : route.sy) : (axis ? route.tx : route.ty)
    const there = (route: Route, end: 's' | 't') => end === 's' ? (axis ? route.tx : route.ty) : (axis ? route.sx : route.sy)
    const before = members.filter(item => { const r = routes.get(item.wire)!; return there(r, item.end) < here(r, item.end) - 2 })
    const after = members.filter(item => { const r = routes.get(item.wire)!; return there(r, item.end) > here(r, item.end) + 2 })
    // As dobras ficam em torno do meio do trajeto mais curto do leque (como o traçado padrão),
    // escalonadas em 10 px: nenhum trecho paralelo se sobrepõe e a ordem evita cruzamentos.
    const span = (item: End) => { const r = routes.get(item.wire)!; return axis ? Math.abs(r.ty - r.sy) : Math.abs(r.tx - r.sx) }
    for (const group of [before, after.reverse()]) {
      if (!group.length) continue
      const base = Math.min(...group.map(span)) / 2
      group.forEach((item, level) => {
        const route = routes.get(item.wire)!
        const length = span(item)
        const distance = Math.max(16, Math.min(length - 16, base + (level - (group.length - 1) / 2) * 10))
        const fromX = item.end === 's' ? route.sx : route.tx, fromY = item.end === 's' ? route.sy : route.ty
        const toX = item.end === 's' ? route.tx : route.sx, toY = item.end === 's' ? route.ty : route.sy
        if (axis) { const direction = Math.sign(toY - fromY); if (direction) route.cy = fromY + direction * distance }
        else { const direction = Math.sign(toX - fromX); if (direction) route.cx = fromX + direction * distance }
      })
    }
  }
  return routes
}

const edgeCache = new Map<string, WireEdge>()
export function graphEdges(topology: Topology, models: Map<string, Model>, nodes: StudioNode[], options: { active?: string; device?: string; path: Set<string>; labels: boolean; focus?: Set<string>; selected: Set<string> }): WireEdge[] {
  const devices = new Map(topology.devices.map(device => [device.id, models.get(device.modelId)]))
  const routes = routeWires(topology, nodes)
  return topology.wires.flatMap(wire => {
    const route = routes.get(wire.id)
    if (!route) return []
    const sourceLabel = devices.get(wire.source)?.ports.find(port => port.id === wire.sourcePort)?.label
    const targetLabel = devices.get(wire.target)?.ports.find(port => port.id === wire.targetPort)?.label
    const emphasis: Emphasis = options.active === wire.id ? 'active'
      : options.path.has(wire.id) ? 'path'
        : options.device && (wire.source === options.device || wire.target === options.device) ? 'related'
          : options.focus && !(options.focus.has(wire.source) && options.focus.has(wire.target)) ? 'dim' : 'none'
    const selected = options.selected.has(wire.id)
    // Reaproveita o objeto quando nada mudou: só os cabos afetados re-renderizam durante o arraste.
    const previous = edgeCache.get(wire.id)
    const p = previous?.data
    if (previous && p && p.wire === wire && p.emphasis === emphasis && p.labels === options.labels && p.sourceLabel === sourceLabel && p.targetLabel === targetLabel
      && Boolean(previous.selected) === selected && previous.source === wire.source && previous.target === wire.target
      && (Object.keys(route) as (keyof Route)[]).every(key => p.route[key] === route[key])) return [previous]
    const edge: WireEdge = {
      id: wire.id, source: wire.source, target: wire.target, sourceHandle: route.sp, targetHandle: route.tp, selected,
      zIndex: emphasis === 'active' ? 3 : 0, type: 'wire', ariaLabel: `${wire.cable || wire.medium}`,
      data: { wire, emphasis, labels: options.labels, sourceLabel, targetLabel, route },
    }
    edgeCache.set(wire.id, edge)
    return [edge]
  })
}

export const miniColor = (node: Node) => {
  if (node.type === 'zone') return 'var(--minimap-zone)'
  if (node.type === 'note') return '#b58855'
  const data = (node as DeviceNode).data
  if (data.inspected) return '#a898fc'
  return data.status === 'offline' ? '#e5707e' : data.status === 'alert' ? '#e8b25f' : '#6883ac'
}
