/*
 * Painéis físicos interativos.
 *  - Equipamentos de rede (roteador, switch, firewall, patch panel): painel frontal desenhado a
 *    partir da lista de portas do modelo, na disposição real (ímpares em cima, pares embaixo,
 *    blocos de 12, SFP à direita).
 *  - Demais equipamentos: ilustração frontal + painel traseiro de E/S com as interfaces.
 *  - Modelos personalizados: portas posicionadas pelo usuário (coordenadas relativas à imagem).
 */
import { memo, type CSSProperties } from 'react'
import { Hardware } from './Hardware'
import { faceplateKinds, type Device, type Model, type Port } from './domain'
import { linkLabels, portVisualLabels, type PortTelemetry } from './monitoring'

type Side = 'front' | 'rear'
type PanelProps = {
  model: Model; device?: Device; side: Side; ports: Record<string, PortTelemetry>
  selected?: string; onSelect?: (id: string) => void
}
type Slot = { port: Port; x: number; y: number; w: number; h: number; shape: Shape; label?: { x: number; y: number; text: string; anchor?: 'middle' | 'start' } ; led?: 'top' | 'bottom' }
type Shape = 'rj45' | 'sfp' | 'usb' | 'power' | 'coax' | 'rj11' | 'wifi' | 'console'

type Finish = { body: string; top: string; edge: string; text: string; accent: string; light: boolean }
function finishFor(model: Model): Finish {
  const vendor = model.vendor.toLowerCase()
  if (vendor.includes('mikrotik')) return { body: '#dfe3e6', top: '#f3f5f6', edge: '#aab3ba', text: '#3b434a', accent: '#d8242f', light: true }
  if (vendor.includes('ubiquiti')) return { body: '#e4e8ec', top: '#f6f8fa', edge: '#b2bcc6', text: '#47515c', accent: '#2f8cff', light: true }
  if (vendor.includes('cisco')) return { body: '#323d4b', top: '#3f4b5b', edge: '#566476', text: '#d5dde7', accent: '#30b8e8', light: false }
  if (vendor.includes('intelbras')) return { body: '#2b3138', top: '#363d45', edge: '#4b545e', text: '#d6dde3', accent: '#25b06b', light: false }
  if (vendor.includes('tp-link')) return { body: '#2c333d', top: '#39414c', edge: '#505a67', text: '#cfd6df', accent: '#45c3c9', light: false }
  return { body: '#34404f', top: '#414e5f', edge: '#596779', text: '#d2dbe6', accent: '#8b9cff', light: false }
}

const shapeFor = (port: Port): Shape => port.type === 'SFP' ? 'sfp' : port.type === 'USB' ? 'usb' : port.type === 'Energia' ? 'power'
  : port.type === 'Coaxial' ? 'coax' : port.type === 'RJ11' ? 'rj11' : port.type === 'Wi-Fi' ? 'wifi' : port.type === 'Console' ? 'console' : 'rj45'

const shortLabel = (port: Port) => port.label.replace(/^Porta 0?/, '').replace(/^(ETH|LAN|NIC|SFP\+?|AC|BNC)\s?/, (match) => match.trim() === 'ETH' || match.trim() === 'NIC' ? '' : match)

/** Layout do painel frontal de equipamentos de rede. */
function faceLayout(model: Model) {
  const front = model.ports.filter(item => (item.side ?? 'front') === 'front')
  const copper = front.filter(item => item.type !== 'SFP')
  const fiber = front.filter(item => item.type === 'SFP')
  const twoRows = copper.length > 8
  const rows = twoRows ? 2 : 1
  const columns = twoRows ? Math.ceil(copper.length / 2) : copper.length
  const group = twoRows ? 6 : copper.length > 5 ? 4 : copper.length
  const pw = 20, ph = 15, gap = 3, groupGap = 9
  const left = 54, top = twoRows ? 15 : 19
  const rowGap = 12
  const slots: Slot[] = []
  let x = left
  for (let column = 0; column < columns; column++) {
    if (column && column % group === 0) x += groupGap
    for (let row = 0; row < rows; row++) {
      const index = twoRows ? column * 2 + row : column
      const port = copper[index]
      if (!port) continue
      const y = top + row * (ph + rowGap)
      const dense = columns > 12
      const text = twoRows ? shortLabel(port) : port.label.length <= 5 ? port.label : shortLabel(port)
      slots.push({
        port, x, y, w: pw, h: ph, shape: shapeFor(port), led: row === 0 ? 'top' : 'bottom',
        label: text === undefined || (dense && column % group !== 0 && column % group !== group - 1) ? undefined
          : { x: x + pw / 2, y: row === 0 ? y - 4.5 : y + ph + 8.5, text },
      })
    }
    x += pw + gap
  }
  let width = x + 10
  if (fiber.length) {
    width += 6
    const fRows = rows
    const fCols = Math.ceil(fiber.length / fRows)
    fiber.forEach((port, index) => {
      const column = Math.floor(index / fRows)
      const row = index % fRows
      const sx = width + column * 29
      const sy = top + row * (ph + rowGap) + 2
      slots.push({ port, x: sx, y: sy, w: 25, h: 11, shape: 'sfp', led: row === 0 ? 'top' : 'bottom', label: { x: sx + 12.5, y: row === 0 ? sy - 4.5 : sy + 11 + 8.5, text: shortLabel(port) } })
    })
    width += fCols * 29 + 4
  }
  width += 22
  const height = twoRows ? 15 + 2 * ph + rowGap + 15 : 56
  return { slots, width: Math.max(width, 230), height }
}

/** Layout de painel traseiro / E/S com interfaces de tipos variados. */
function ioLayout(ports: Port[], startX = 18) {
  const slots: Slot[] = []
  let x = startX
  const height = 62
  for (const port of ports) {
    const shape = shapeFor(port)
    const size = { rj45: [20, 15], rj11: [15, 12], sfp: [25, 11], usb: [16, 7], power: [22, 15], coax: [15, 15], wifi: [16, 16], console: [20, 15] }[shape]
    const [w, h] = size
    const y = 26 - h / 2 + 2
    slots.push({ port, x, y, w, h, shape, label: { x: x + w / 2, y: 46, text: port.label }, led: shape === 'rj45' ? 'top' : undefined })
    x += Math.max(w, port.label.length * 4.2) + 12
  }
  return { slots, width: Math.max(x + 74, 230), height }
}

function Port({ slot, total, width, height, telemetry, selected, onSelect }: { slot: Slot; total: number; width: number; height: number; telemetry?: PortTelemetry; selected: boolean; onSelect?: (id: string) => void }) {
  const visual = telemetry?.visual ?? 'free'
  const link = telemetry?.link ?? 'unknown'
  const description = `${slot.port.label} · ${portVisualLabels[visual]}`
  const style: CSSProperties = { left: `${(slot.x / width) * 100}%`, top: `${(slot.y / height) * 100}%`, width: `${(slot.w / width) * 100}%`, height: `${(slot.h / height) * 100}%` }
  return <button type="button" className={`fp-port shape-${slot.shape} ${visual} link-${link} ${selected ? 'active' : ''} ${slot.led ? `led-${slot.led}` : ''} ${total > 30 ? 'dense' : ''}`}
    style={style} aria-label={description} aria-pressed={selected} data-port={slot.port.id}
    title={`${description}\n${slot.port.type}${slot.port.speed ? ` · ${slot.port.speed}` : ''} · ${linkLabels[link]}`}
    onClick={() => onSelect?.(slot.port.id)}>
    <i />
  </button>
}

function Labels({ slots, color }: { slots: Slot[]; color: string }) {
  return <>{slots.map(slot => slot.label && <text key={slot.port.id} x={slot.label.x} y={slot.label.y} textAnchor={slot.label.anchor ?? 'middle'} fontSize="6.4" fontWeight="700" fill={color} fontFamily="Inter Variable, sans-serif">{slot.label.text}</text>)}</>
}

const vents = (x: number, y: number, columns: number, rows: number, color: string) => Array.from({ length: columns * rows }, (_, i) =>
  <rect key={i} x={x + (i % columns) * 5.5} y={y + Math.floor(i / columns) * 5.5} width="3.4" height="3.4" rx="1.7" fill={color} />)

function NetworkFront({ model, ports, selected, onSelect }: PanelProps) {
  const { slots, width, height } = faceLayout(model)
  const f = finishFor(model)
  const copperRows = slots.filter(slot => slot.shape !== 'sfp')
  const portsEnd = Math.max(...slots.map(slot => slot.x + slot.w), 60)
  return <div className="fp-stage" style={{ aspectRatio: `${width} / ${height}`, minWidth: Math.round(width * 0.62) }}>
    <svg className="fp-chassis" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`fp-${model.id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={f.top} /><stop offset=".12" stopColor={f.body} /><stop offset=".9" stopColor={f.body} /><stop offset="1" stopColor={f.edge} /></linearGradient>
      </defs>
      <rect x=".5" y=".5" width={width - 1} height={height - 1} rx="4" fill={`url(#fp-${model.id})`} stroke={f.edge} />
      <rect x="4" y="3" width="4" height={height - 6} rx="1" fill={f.edge} opacity=".55" />
      <rect x={width - 8} y="3" width="4" height={height - 6} rx="1" fill={f.edge} opacity=".55" />
      <text x="13" y={height / 2 - 4} fontSize="7.2" fontWeight="800" fill={f.text} fontFamily="Inter Variable, sans-serif" letterSpacing=".2">{model.vendor === 'Operadora' ? '' : model.vendor}</text>
      <text x="13" y={height / 2 + 5} fontSize="5" fill={f.text} opacity=".75" fontFamily="Cascadia Mono, Consolas, monospace">{model.model.slice(0, 16)}</text>
      <circle cx="16" cy={height - 10} r="2" fill="#41e28e" /><text x="21" y={height - 8} fontSize="4.6" fill={f.text} opacity=".7">PWR</text>
      {copperRows.length > 0 && model.kind === 'switch' && copperRows.length > 8 && <path d={`M52 ${height / 2}h${portsEnd - 50}`} stroke={f.edge} strokeWidth=".6" opacity=".4" />}
      <Labels slots={slots} color={f.text} />
      {!model.ports.some(item => (item.side ?? 'front') === 'front') && <text x={width / 2} y={height / 2} textAnchor="middle" fontSize="7" fill={f.text}>Sem interfaces frontais</text>}
    </svg>
    {slots.map(slot => <Port key={slot.port.id} slot={slot} total={slots.length} width={width} height={height} telemetry={ports[slot.port.id]} selected={selected === slot.port.id} onSelect={onSelect} />)}
  </div>
}

function RearPlate({ model, device, ports, selected, onSelect }: PanelProps) {
  const rear = model.ports.filter(item => (item.side ?? 'front') === 'rear')
  const { slots, width, height } = ioLayout(rear, faceplateKinds.includes(model.kind) ? 70 : 18)
  const f = faceplateKinds.includes(model.kind) ? finishFor(model) : { body: '#3a4554', top: '#465364', edge: '#5d6b7e', text: '#d3dbe5', accent: '#8b9cff', light: false }
  const sticker = Math.max(width - 70, 140)
  const big = ['server', 'nas', 'nvr', 'ups'].includes(model.kind)
  return <div className="fp-stage" style={{ aspectRatio: `${width} / ${height}`, minWidth: Math.round(width * 0.62) }}>
    <svg className="fp-chassis" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <rect x=".5" y=".5" width={width - 1} height={height - 1} rx="4" fill={f.body} stroke={f.edge} />
      <rect x="3" y="3" width={width - 6} height="4" rx="1" fill={f.top} opacity=".6" />
      {faceplateKinds.includes(model.kind) && <>{vents(12, 14, 9, 7, f.light ? '#9aa5ae' : '#1c232c')}</>}
      {big && <>{vents(width - 68, 13, 4, 6, '#1c232c')}<rect x={width - 44} y="12" width="34" height="38" rx="3" fill="#2a323d" stroke={f.edge} /><circle cx={width - 27} cy="31" r="12" fill="#1c232c" stroke="#56657a" /><path d={`M${width - 27} 19v24M${width - 39} 31h24`} stroke="#3a4656" /></>}
      {!big && <g transform={`translate(${sticker - 2} 12)`}>
        <rect width="60" height="34" rx="2" fill={f.light ? '#f9fafb' : '#d9dee5'} stroke={f.edge} />
        <text x="4" y="8" fontSize="4.6" fontWeight="800" fill="#27303a">{model.vendor}</text>
        <text x="4" y="14" fontSize="3.8" fill="#3a4450" fontFamily="Cascadia Mono, Consolas, monospace">{model.model.slice(0, 18)}</text>
        <text x="4" y="21" fontSize="3.6" fill="#3a4450" fontFamily="Cascadia Mono, Consolas, monospace">MAC {device?.mac || '—'}</text>
        {Array.from({ length: 22 }, (_, i) => <rect key={i} x={4 + i * 2.4} y="25" width={i % 3 ? 1 : 1.6} height="6" fill="#27303a" />)}
      </g>}
      {!rear.length && faceplateKinds.includes(model.kind) && <g transform={`translate(${sticker - 50} 20)`}><rect width="18" height="14" rx="3" fill="#1b2129" stroke="#5f6c7c" /><rect x="5" y="4" width="2.4" height="6" fill="#8995a3" /><rect x="10.6" y="4" width="2.4" height="6" fill="#8995a3" /><text x="9" y="22" textAnchor="middle" fontSize="4.6" fill={f.text}>AC IN</text></g>}
      <Labels slots={slots} color={f.text} />
    </svg>
    {slots.map(slot => <Port key={slot.port.id} slot={slot} total={slots.length} width={width} height={height} telemetry={ports[slot.port.id]} selected={selected === slot.port.id} onSelect={onSelect} />)}
  </div>
}

/** Portas posicionadas manualmente sobre a imagem do modelo (modelos personalizados). */
function ManualPanel({ model, side, ports, selected, onSelect }: PanelProps) {
  const image = side === 'front' ? model.front : model.rear
  const shown = model.ports.filter(item => (item.side ?? 'front') === side)
  return <div className="fp-manual" style={{ aspectRatio: `${Math.max(model.width, 80)} / ${Math.max(model.height * 0.75, 30)}` }}>
    {image ? <img src={image} alt={`${model.name}, vista ${side === 'front' ? 'frontal' : 'traseira'}`} draggable={false} /> : <div className="fp-manual-blank"><Hardware kind={model.kind} /></div>}
    {shown.map(port => {
      const telemetry = ports[port.id]
      const visual = telemetry?.visual ?? 'free'
      return <button type="button" key={port.id} className={`fp-port manual shape-${shapeFor(port)} ${visual} link-${telemetry?.link ?? 'unknown'} ${selected === port.id ? 'active' : ''}`}
        style={{ left: `${port.x}%`, top: `${port.y}%` }} aria-label={`${port.label} · ${portVisualLabels[visual]}`} aria-pressed={selected === port.id}
        title={`${port.label} · ${portVisualLabels[visual]}`} onClick={() => onSelect?.(port.id)}><i /></button>
    })}
  </div>
}

export function panelSides(model: Model) {
  const hasFront = faceplateKinds.includes(model.kind) || Boolean(model.front) || model.layout === 'manual' || model.kind !== 'rack'
  const rearPorts = model.ports.some(item => (item.side ?? 'front') === 'rear')
  const hasRear = Boolean(model.rear) || rearPorts || faceplateKinds.includes(model.kind) || ['server', 'nas', 'nvr', 'ups'].includes(model.kind)
  const portSide: Side = model.ports.some(item => (item.side ?? 'front') === 'front') ? 'front' : 'rear'
  return { hasFront, hasRear, portSide }
}

export const PhysicalPanel = memo(function PhysicalPanel(props: PanelProps) {
  const { model, side } = props
  if (model.layout === 'manual' || (side === 'front' ? model.front : model.rear)) return <ManualPanel {...props} />
  if (side === 'rear') return <RearPlate {...props} />
  if (faceplateKinds.includes(model.kind)) return <NetworkFront {...props} />
  return <div className={`fp-illustration kind-${model.kind}`}><Hardware kind={model.kind} /></div>
})
