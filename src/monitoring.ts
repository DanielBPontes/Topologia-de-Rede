/*
 * Camada de monitoramento — SIMULADA.
 *
 * O estado de disponibilidade e a telemetria NÃO fazem parte da topologia: a topologia guarda
 * o que está documentado (equipamentos, portas, cabos, posições) e esta camada informa o que o
 * RMM "observa" agora. No produto real, `MonitoringProvider` seria implementado por um adaptador
 * que consulta o backend do RMM (agentes, SNMP, ICMP, API MikroTik etc.).
 */
import { rmmDevices, wireAt, type Device, type Model, type Status, type Topology, type Wire } from './domain'

export type TelemetrySource = 'rmm-agent' | 'snmp' | 'icmp' | 'none'
export type LinkState = 'up' | 'down' | 'unknown'
export type PortVisual = 'documented' | 'free' | 'undocumented' | 'fault'

export type PortTelemetry = {
  link: LinkState
  /** Velocidade negociada informada pelo equipamento (somente quando gerenciável). */
  negotiated?: string
  fault: boolean
  documented: boolean
  visual: PortVisual
  wire?: Wire
}

export type DeviceHealth = { status: Status; source: TelemetrySource; simulatedOverride: boolean }

export interface MonitoringProvider {
  /** Estado atual dos equipamentos de uma topologia (chave = id da instância). */
  health(orgId: string, topology: Topology, models: Map<string, Model>, overrides: Record<string, Status>): Map<string, DeviceHealth>
  /** Estado das interfaces físicas de um equipamento. */
  ports(orgId: string, device: Device, model: Model, topology: Topology, health: Map<string, DeviceHealth>): Record<string, PortTelemetry>
}

/** Cenários demonstrativos por organização: o que o "RMM" estaria observando. */
const fixtures: Record<string, { status?: Record<string, Status>; faults?: Record<string, string[]>; undocumentedUp?: Record<string, string[]> }> = {
  atlas: {
    status: { 'wan-backup': 'alert', 'cam-b': 'offline', 'adm-b': 'offline', 'print-fin': 'alert', 'cam-2': 'offline' },
    faults: { gateway: ['p2'], 'sw-security': ['p4'] },
    undocumentedUp: { core: ['p12', 'p13', 'p17'], gateway: [] },
  },
  nova: { status: { print: 'offline' }, undocumentedUp: { gateway: ['p4'] } },
  horizonte: { status: { wifi: 'alert' } },
}

const passive = new Set(['rack', 'patch'])

function sourceFor(device: Device, model: Model): TelemetrySource {
  if (device.rmmId) return 'rmm-agent'
  if (!device.ip || passive.has(model.kind)) return 'none'
  if (model.managed) return 'snmp'
  return 'icmp'
}

export const simulatedMonitoring: MonitoringProvider = {
  health(orgId, topology, models, overrides) {
    const fixture = fixtures[orgId] ?? {}
    const result = new Map<string, DeviceHealth>()
    for (const device of topology.devices) {
      const model = models.get(device.modelId)
      if (!model) continue
      const source = sourceFor(device, model)
      let status: Status = 'unknown'
      if (overrides[device.id]) status = overrides[device.id]
      else if (device.rmmId) {
        const agent = rmmDevices.find(item => item.id === device.rmmId)
        status = agent?.status === 'offline' ? 'offline' : agent?.alerts.length ? 'alert' : 'online'
      } else if (fixture.status?.[device.id]) status = fixture.status[device.id]
      else if (source === 'none') status = model.kind === 'isp' ? 'online' : 'unknown'
      else status = 'online'
      result.set(device.id, { status, source, simulatedOverride: Boolean(overrides[device.id]) })
    }
    return result
  },

  ports(orgId, device, model, topology, health) {
    const fixture = fixtures[orgId] ?? {}
    const own = health.get(device.id)
    const interfaceData = own?.source === 'snmp' || own?.source === 'rmm-agent'
    const result: Record<string, PortTelemetry> = {}
    for (const port of model.ports) {
      const wire = topology.wires.find(item => (item.source === device.id || item.target === device.id) && wireAt(item, device.id).port === port.id)
      const fault = Boolean(fixture.faults?.[device.id]?.includes(port.id))
      const documented = Boolean(wire)
      let link: LinkState = 'unknown'
      if (interfaceData && own?.status !== 'offline' && port.type !== 'Energia') {
        if (fault) link = 'down'
        else if (wire) {
          const peer = health.get(wireAt(wire, device.id).deviceId)
          link = peer?.status === 'offline' ? 'down' : 'up'
        } else link = fixture.undocumentedUp?.[device.id]?.includes(port.id) ? 'up' : 'down'
      }
      const visual: PortVisual = fault ? 'fault' : documented ? 'documented' : link === 'up' ? 'undocumented' : 'free'
      const negotiated = link === 'up' ? (wire?.speed || port.speed || undefined) : undefined
      result[port.id] = { link, fault, documented, visual, wire, negotiated }
    }
    return result
  },
}

export const sourceLabels: Record<TelemetrySource, string> = {
  'rmm-agent': 'Agente RMM', snmp: 'SNMP / API do equipamento', icmp: 'ICMP (ping)', none: 'Sem coleta',
}
export const linkLabels: Record<LinkState, string> = { up: 'Link ativo', down: 'Sem link', unknown: 'Sem dados de link' }
export const portVisualLabels: Record<PortVisual, string> = {
  documented: 'Conexão documentada', free: 'Sem conexão documentada', undocumented: 'Link ativo sem documentação', fault: 'Falha simulada',
}

/* --------------------------- métricas "ao vivo" --------------------------- */
function hash(text: string) {
  let value = 2166136261
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619)
  return (value >>> 0) / 4294967295
}
const wave = (seed: number, t: number) => Math.sin(seed * 12.9 + t * 0.9) * 0.5 + Math.sin(seed * 78.2 + t * 2.3) * 0.3 + Math.sin(t * 5.1 + seed) * 0.2

export type LiveMetrics = { latency: number | null; loss: number; uptime: string; series: number[]; rx: number; tx: number; cpu: number; memory: number; temperature: number | null }

/** Gera métricas determinísticas com pequena variação a cada `tick`, para dar sensação de tempo real. */
export function liveMetrics(device: Device, model: Model, status: Status, tick: number): LiveMetrics {
  const seed = hash(device.id)
  const base = model.kind === 'isp' ? 9 + seed * 10 : 0.4 + seed * 2.2
  const series = Array.from({ length: 32 }, (_, i) => {
    const t = tick - 31 + i
    if (status === 'offline') return 0
    const spike = status === 'alert' && (t % 7 === 3) ? base * 6 : 0
    return Math.max(0.1, +(base + base * 0.45 * wave(seed, t) + spike).toFixed(2))
  })
  const online = status !== 'offline'
  const days = 3 + Math.floor(seed * 60)
  return {
    latency: online && device.ip ? series.at(-1)! : null,
    loss: status === 'alert' ? 4 + Math.round(seed * 8) : status === 'offline' ? 100 : 0,
    uptime: online ? `${days} d ${Math.floor(seed * 23)} h` : '—',
    series,
    rx: online ? Math.round((40 + seed * 380) * (1 + 0.25 * wave(seed + 1, tick))) : 0,
    tx: online ? Math.round((12 + seed * 120) * (1 + 0.25 * wave(seed + 2, tick))) : 0,
    cpu: online ? Math.round(Math.min(96, 8 + seed * 35 + 6 * wave(seed + 3, tick))) : 0,
    memory: online ? Math.round(30 + seed * 40) : 0,
    temperature: model.managed && online ? Math.round(41 + seed * 14 + 2 * wave(seed, tick)) : null,
  }
}
