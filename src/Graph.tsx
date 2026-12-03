import { memo } from 'react'
import {
  BaseEdge, EdgeLabelRenderer, Handle, Position, getBezierPath, getSmoothStepPath, getStraightPath,
  type Edge, type EdgeProps, type Node, type NodeProps,
} from '@xyflow/react'
import { Layers3, StickyNote } from 'lucide-react'
import { Hardware } from './Hardware'
import { absolutePlacement, categories, origins, statuses, type Device, type Model, type Note, type Topology, type Wire, type Zone } from './domain'

type DeviceNode = Node<{ device: Device; model: Model; inspected: boolean }, 'device'>
type ZoneNode = Node<{ zone: Zone; count: number }, 'zone'>
type NoteNode = Node<{ note: Note }, 'note'>
export type StudioNode = DeviceNode | ZoneNode | NoteNode
type WireEdge = Edge<{ wire: Wire; highlighted: boolean; label?: string }, 'wire'>

const handles = [Position.Top, Position.Right, Position.Bottom, Position.Left]

const DeviceNodeView = memo(function DeviceNodeView({ data, selected }: NodeProps<DeviceNode>) {
  const { device, model, inspected } = data
  return <div className={`device-node ${selected || inspected ? 'is-selected' : ''} kind-${model.kind}`} aria-label={device.name}>
    {handles.map(side => <Handle key={side} id={side} type="source" position={side} className="device-handle" />)}
    <div className={`node-art art-${model.kind}`}>
      {model.front ? <img src={model.front} alt="" draggable={false} /> : <Hardware kind={model.kind} />}
      <i className={`status-dot status-${device.status}`} title={statuses[device.status]} />
    </div>
    <strong title={device.name}>{device.name}</strong>
    <small title={device.ip || categories[model.kind]}>{device.ip || (model.kind === 'rack' ? 'Rack 24U' : categories[model.kind])}</small>
  </div>
})

const ZoneNodeView = memo(function ZoneNodeView({ data, selected }: NodeProps<ZoneNode>) {
  return <div className={`zone-node tone-${data.zone.tone} ${selected ? 'is-selected' : ''}`}>
    <div className="zone-heading"><Layers3 size={13} /><span>{data.zone.name}</span><small>{data.count}</small></div>
  </div>
})

const NoteNodeView = memo(function NoteNodeView({ data, selected }: NodeProps<NoteNode>) {
  return <div className={`note-node tone-${data.note.tone} ${selected ? 'is-selected' : ''}`}><StickyNote size={17} /><span>{data.note.text}</span></div>
})

function WireEdgeView({ id, data, selected, ...coordinates }: EdgeProps<WireEdge>) {
  const wire = data?.wire
  if (!wire) return null
  const path = wire.style === 'curva' ? getBezierPath(coordinates) : wire.style === 'reta'
    ? getStraightPath(coordinates) : getSmoothStepPath({ ...coordinates, borderRadius: 9, offset: 11 })
  const [d, labelX, labelY] = path
  const active = selected || data.highlighted
  const dash = wire.origin === 'assumed' ? '6 5' : wire.origin === 'unknown' ? '2 6' : undefined
  return <>
    {active && <path d={d} fill="none" stroke="var(--wire-active)" strokeWidth={9} opacity={0.16} pointerEvents="none" />}
    <BaseEdge id={id} path={d} interactionWidth={12} style={{
      stroke: active ? 'var(--wire-active)' : wire.color || (wire.origin === 'detected' ? 'var(--wire-detected)' : 'var(--wire)'),
      strokeWidth: active ? 2.8 : 1.5, strokeDasharray: dash, opacity: active ? 1 : 0.83,
    }} />
    {active && <><circle cx={coordinates.sourceX} cy={coordinates.sourceY} r="3" fill="var(--wire-active)" /><circle cx={coordinates.targetX} cy={coordinates.targetY} r="3" fill="var(--wire-active)" /></>}
    {data.label && <EdgeLabelRenderer><span className={`edge-label ${active ? 'active' : ''}`} style={{ transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)` }} title={origins[wire.origin]}>{data.label}</span></EdgeLabelRenderer>}
  </>
}
export const nodeTypes = { device: DeviceNodeView, zone: ZoneNodeView, note: NoteNodeView }
export const edgeTypes = { wire: WireEdgeView }

export function graphNodes(topology: Topology, models: Map<string, Model>, inspected?: string): StudioNode[] {
  const counts = new Map<string, number>()
  for (const device of topology.devices) {
    const group = topology.layout[device.id]?.group
    if (group) counts.set(group, (counts.get(group) ?? 0) + 1)
  }
  const zones: ZoneNode[] = topology.zones.map(zone => ({
    id: zone.id, type: 'zone', position: topology.layout[zone.id], zIndex: 0,
    width: zone.width, height: zone.height, dragHandle: '.zone-heading', data: { zone, count: counts.get(zone.id) ?? 0 },
  }))
  const devices: DeviceNode[] = topology.devices.flatMap(device => {
    const model = models.get(device.modelId)
    if (!model) return []
    const placement = topology.layout[device.id] ?? { x: 0, y: 0 }
    return [{
      id: device.id, type: 'device', data: { device, model, inspected: inspected === device.id },
      position: placement, parentId: placement.group, zIndex: 3,
      width: device.id.startsWith('cam-') ? 92 : model.width, height: model.height,
    }]
  })
  const notes: NoteNode[] = topology.notes.map(note => ({
    id: note.id, type: 'note', position: topology.layout[note.id], zIndex: 4, data: { note },
  }))
  return [...zones, ...devices, ...notes]
}

function directions(wire: Wire, topology: Topology): [Position, Position] {
  const source = absolutePlacement(topology, wire.source)
  const target = absolutePlacement(topology, wire.target)
  const dx = target.x - source.x
  const dy = target.y - source.y
  const group = topology.layout[wire.target]?.group
  const sameGroup = group && topology.layout[wire.source]?.group === group
  if (sameGroup && Math.abs(dy) > 70) return dy > 0 ? [Position.Bottom, Position.Top] : [Position.Top, Position.Bottom]
  if (group && !sameGroup && dy > 135) return [Position.Bottom, Position.Top]
  if (group && !sameGroup && dy > 56 && source.y < topology.layout[group].y && Math.abs(dx) > 170) return [dx > 0 ? Position.Right : Position.Left, Position.Top]
  if (group && !sameGroup && dx > 250 && target.x - topology.layout[group].x > 145) return [Position.Right, Position.Top]
  if (Math.abs(dx) * 0.65 > Math.abs(dy)) return dx > 0 ? [Position.Right, Position.Left] : [Position.Left, Position.Right]
  return dy > 0 ? [Position.Bottom, Position.Top] : [Position.Top, Position.Bottom]
}

export function graphEdges(topology: Topology, models: Map<string, Model>, active: string | undefined, labels: boolean): WireEdge[] {
  const devices = new Map(topology.devices.map(device => [device.id, models.get(device.modelId)]))
  return topology.wires.map(wire => {
    const [sourceHandle, targetHandle] = directions(wire, topology)
    const sourceLabel = devices.get(wire.source)?.ports.find(port => port.id === wire.sourcePort)?.label
    const targetLabel = devices.get(wire.target)?.ports.find(port => port.id === wire.targetPort)?.label
    const label = [sourceLabel, targetLabel].filter(Boolean).join(' / ') || wire.cable
    return {
      id: wire.id, source: wire.source, target: wire.target, sourceHandle, targetHandle,
      zIndex: active === wire.id ? 2 : 1, type: 'wire', ariaLabel: wire.cable || wire.medium,
      data: { wire, highlighted: active === wire.id, label: labels || active === wire.id ? label : undefined },
    }
  })
}
export const miniColor = (node: Node) => {
  if (node.type === 'zone') return '#243452'
  if (node.type === 'note') return '#b58855'
  return (node as DeviceNode).data.inspected ? '#a898fc' : '#6883ac'
}
