/*
 * Contratos de integração — preparados para o produto real, implementados aqui de forma SIMULADA.
 *
 * Fontes previstas para descoberta e enriquecimento da topologia:
 *   ARP (gateway), leases DHCP, SNMP (sysDescr / ifTable), LLDP, MNDP (MikroTik), tabelas MAC (bridge FDB),
 *   SSH, API RouterOS e agentes do RMM.
 *
 * Cada fonte devolve "observações" independentes; o correlacionador combina as evidências em candidatos
 * com nível de confiança. Nenhum scan real é executado neste protótipo.
 */
import { rmmDevices, type Kind, type Model, type Topology } from './domain'

export type SourceKind = 'arp' | 'dhcp' | 'snmp' | 'lldp' | 'mndp' | 'mac-table' | 'ssh' | 'mikrotik-api' | 'rmm-agent'

export const sourceInfo: Record<SourceKind, { label: string; detail: string }> = {
  arp: { label: 'Tabela ARP', detail: 'IP ↔ MAC a partir do gateway' },
  dhcp: { label: 'Leases DHCP', detail: 'Hostnames e concessões ativas' },
  snmp: { label: 'SNMP', detail: 'sysDescr, ifTable e fabricante' },
  lldp: { label: 'LLDP', detail: 'Vizinhos diretos por interface' },
  mndp: { label: 'MNDP', detail: 'Descoberta de vizinhos MikroTik' },
  'mac-table': { label: 'Tabelas MAC', detail: 'Porta do switch onde o MAC foi aprendido' },
  ssh: { label: 'SSH', detail: 'Coleta de configuração (desativado)' },
  'mikrotik-api': { label: 'API RouterOS', detail: 'Interfaces, bridges e vizinhos' },
  'rmm-agent': { label: 'Agentes RMM', detail: 'Correspondência com dispositivos gerenciados' },
}

/** Observação bruta de uma fonte. */
export type Observation = { source: SourceKind; ip?: string; mac: string; hostname?: string; vendor?: string; seenOn?: { device: string; port: string } }

export interface DiscoverySource {
  kind: SourceKind
  collect(orgId: string, topology: Topology): Promise<Observation[]>
}

export type Candidate = {
  id: string; name: string; ip: string; mac: string; vendor: string; kind: Kind; modelId: string
  confidence: number; rmmId?: string; evidence: SourceKind[]
  link?: { device: string; port: string; via: SourceKind }
  existing?: string
}

/* ----------------------------- simulação ----------------------------- */
const OUI: Record<string, { vendor: string; kind: Kind; modelId: string }> = {
  'F4:92:BF': { vendor: 'Ubiquiti', kind: 'ap', modelId: 'u6' },
  '24:5A:4C': { vendor: 'Ubiquiti', kind: 'camera', modelId: 'g4' },
  '98:FA:9B': { vendor: 'Lenovo', kind: 'pc', modelId: 'pc' },
  '3C:52:82': { vendor: 'HP', kind: 'printer', modelId: 'officejet' },
  'B8:27:EB': { vendor: 'Raspberry Pi', kind: 'iot', modelId: 'iot' },
  '00:1A:3F': { vendor: 'Intelbras', kind: 'phone', modelId: 'phone' },
  'D4:CA:6D': { vendor: 'MikroTik', kind: 'switch', modelId: 'crs326' },
}

type Script = { mac: string; ipLast: number; hostname?: string; sources: SourceKind[]; seenOn?: { device: string; port: string; via: SourceKind } ; name: string; rmm?: string }
const scripts: Record<string, Script[]> = {
  atlas: [
    { mac: 'F4:92:BF:3A:11:71', ipLast: 71, hostname: 'U6-Reunioes', name: 'AP Sala de Reuniões', sources: ['arp', 'dhcp', 'snmp', 'lldp', 'mac-table'], seenOn: { device: 'core', port: 'p12', via: 'lldp' } },
    { mac: '02:A4:0A:6E:0A:48', ipLast: 72, hostname: 'ATLAS-SUP03', name: 'ATLAS-SUP03', sources: ['arp', 'dhcp', 'rmm-agent', 'mac-table'], seenOn: { device: 'core', port: 'p13', via: 'mac-table' }, rmm: 'rmm-new' },
    { mac: '3C:52:82:90:4E:12', ipLast: 43, hostname: 'HP-OfficeJet-Diretoria', name: 'Multifuncional Diretoria', sources: ['arp', 'dhcp', 'snmp', 'mac-table'], seenOn: { device: 'core', port: 'p17', via: 'mac-table' } },
    { mac: 'B8:27:EB:51:0C:73', ipLast: 73, hostname: 'sensor-datacenter', name: 'Sensor Ambiental', sources: ['arp', 'dhcp'], seenOn: { device: 'gateway', port: '', via: 'arp' } },
    { mac: '02:A4:0A:6E:0C:58', ipLast: 88, hostname: 'ATLAS-NB07', name: 'ATLAS-NB07', sources: ['arp', 'dhcp', 'snmp', 'rmm-agent'], seenOn: { device: 'ap-fin', port: '', via: 'snmp' }, rmm: 'rmm-note' },
    { mac: '02:A4:0A:6E:01:0A', ipLast: 10, hostname: 'ATLAS-SRV01', name: 'ATLAS-SRV01', sources: ['arp', 'rmm-agent', 'mndp'] },
    { mac: '02:A4:0A:6E:00:02', ipLast: 2, hostname: 'USW-24-Core', name: 'Switch Core', sources: ['arp', 'snmp', 'lldp'] },
  ],
  nova: [
    { mac: '02:A4:14:6E:05:28', ipLast: 40, hostname: 'NOVA-NB02', name: 'NOVA-NB02', sources: ['arp', 'dhcp', 'snmp', 'rmm-agent'], seenOn: { device: 'wifi', port: '', via: 'snmp' }, rmm: 'nova-nb' },
    { mac: 'D4:CA:6D:20:AA:05', ipLast: 5, hostname: 'CRS326-Lab', name: 'Switch Laboratório', sources: ['arp', 'mndp', 'mikrotik-api'], seenOn: { device: 'gateway', port: 'p4', via: 'mndp' } },
    { mac: '00:1A:3F:22:19:51', ipLast: 51, hostname: 'TIP425-Recepcao', name: 'Telefone Recepção', sources: ['arp', 'dhcp'], seenOn: { device: 'core', port: 'p6', via: 'mac-table' } },
  ],
  horizonte: [
    { mac: '24:5A:4C:71:08:61', ipLast: 61, hostname: 'G4-Entrada', name: 'Câmera Entrada', sources: ['arp', 'dhcp', 'snmp'], seenOn: { device: 'core', port: 'p6', via: 'mac-table' } },
    { mac: 'B8:27:EB:51:0C:90', ipLast: 90, name: 'Dispositivo desconhecido', sources: ['arp'] },
  ],
}

const subnetOf = (orgId: string) => orgId === 'atlas' ? 10 : orgId === 'nova' ? 20 : 30

/** Fonte simulada genérica: devolve as observações roteirizadas que mencionam a fonte. */
function simulatedSource(kind: SourceKind): DiscoverySource {
  return {
    kind,
    async collect(orgId) {
      return (scripts[orgId] ?? []).filter(item => item.sources.includes(kind)).map(item => ({
        source: kind, mac: item.mac, ip: `192.168.${subnetOf(orgId)}.${item.ipLast}`, hostname: item.hostname,
        vendor: OUI[item.mac.slice(0, 8)]?.vendor, seenOn: item.seenOn && item.seenOn.via === kind ? item.seenOn : undefined,
      }))
    },
  }
}

export const discoverySources: DiscoverySource[] = (['arp', 'dhcp', 'snmp', 'lldp', 'mndp', 'mac-table', 'mikrotik-api', 'rmm-agent'] as SourceKind[]).map(simulatedSource)

const weights: Partial<Record<SourceKind, number>> = { arp: 22, dhcp: 14, snmp: 20, lldp: 26, mndp: 22, 'mac-table': 18, 'mikrotik-api': 18, 'rmm-agent': 30 }

/** Correlaciona observações de várias fontes em candidatos. */
export function correlate(orgId: string, observations: Observation[], topology: Topology, models: Map<string, Model>): Candidate[] {
  const byMac = new Map<string, Observation[]>()
  for (const item of observations) byMac.set(item.mac, [...(byMac.get(item.mac) ?? []), item])
  const result: Candidate[] = []
  for (const [mac, items] of byMac) {
    const script = (scripts[orgId] ?? []).find(item => item.mac === mac)
    const ip = items.find(item => item.ip)?.ip ?? ''
    const existing = topology.devices.find(device => device.mac.toUpperCase() === mac || (ip && device.ip === ip))
    const rmm = rmmDevices.find(device => device.mac === mac && device.org === orgId)
    const oui = OUI[mac.slice(0, 8)]
    const kind: Kind = rmm ? (rmm.model === 'server' ? 'server' : items.some(item => item.hostname?.includes('NB')) ? 'laptop' : 'pc') : existing ? (models.get(existing.modelId)?.kind ?? 'generic') : oui?.kind ?? 'generic'
    const modelId = rmm ? (rmm.model === 'server' ? 'dell' : kind === 'laptop' ? 'laptop' : 'pc') : existing?.modelId ?? oui?.modelId ?? 'generic'
    const evidence = [...new Set(items.map(item => item.source))]
    const confidence = Math.min(99, 18 + evidence.reduce((sum, source) => sum + (weights[source] ?? 10), 0) / 1.6)
    const seen = items.find(item => item.seenOn)?.seenOn
    const linkDevice = seen && topology.devices.some(device => device.id === seen.device) ? seen : undefined
    result.push({
      id: mac, name: script?.name ?? items.find(item => item.hostname)?.hostname ?? mac, ip, mac, vendor: oui?.vendor ?? (rmm ? 'Agente RMM' : 'Desconhecido'),
      kind, modelId, confidence: Math.round(confidence), rmmId: rmm?.id, evidence,
      link: linkDevice ? { device: linkDevice.device, port: linkDevice.port, via: (script?.seenOn?.via ?? 'arp') } : undefined,
      existing: existing?.id,
    })
  }
  return result.sort((a, b) => Number(Boolean(a.existing)) - Number(Boolean(b.existing)) || b.confidence - a.confidence)
}
