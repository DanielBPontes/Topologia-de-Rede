export type Kind = 'isp' | 'router' | 'switch' | 'firewall' | 'pc' | 'laptop' | 'server' | 'printer' | 'ap' | 'phone' | 'pbx' | 'camera' | 'nvr' | 'ups' | 'rack' | 'patch' | 'nas' | 'iot' | 'generic'
export type Status = 'online' | 'offline' | 'alert' | 'unknown'
export type PortType = 'RJ45' | 'SFP' | 'RJ11' | 'Coaxial' | 'USB' | 'Energia' | 'Wi-Fi' | 'Outro'
export type Port = { id: string; label: string; type: PortType; speed: string; x: number; y: number; side?: 'front' | 'rear'; notes?: string }
export type Model = { id: string; name: string; vendor: string; model: string; kind: Kind; managed: boolean; ports: Port[]; front?: string; rear?: string; width: number; height: number; notes?: string }
export type Device = { id: string; modelId: string; name: string; ip: string; mac: string; location: string; status: Status; notes: string; rmmId?: string; failedPorts?: string[] }
export type LinkType = 'Ethernet RJ45' | 'Fibra óptica' | 'Wi-Fi' | 'Telefonia RJ11' | 'Telefonia IP' | 'VPN' | 'Cabo coaxial' | 'USB' | 'Alimentação elétrica' | 'Genérica'
export type Origin = 'detected' | 'manual' | 'assumed' | 'unknown'
export type Wire = { id: string; source: string; target: string; sourcePort: string; targetPort: string; medium: LinkType; origin: Origin; color: string; cable: string; speed: string; notes: string; style: 'ortogonal' | 'curva' | 'reta' }
export type Point = { x: number; y: number }
export type Placement = Point & { group?: string }
export type Zone = { id: string; name: string; tone: string; width: number; height: number }
export type Note = { id: string; text: string; tone: string }
export type Topology = { devices: Device[]; wires: Wire[]; zones: Zone[]; notes: Note[]; layout: Record<string, Placement> }

export const categories: Record<Kind, string> = {
  isp: 'Provedor de internet', router: 'Roteador', switch: 'Switch', firewall: 'Firewall', pc: 'Computador',
  laptop: 'Notebook', server: 'Servidor', printer: 'Impressora', ap: 'Access point', phone: 'Telefone IP',
  pbx: 'PABX', camera: 'Câmera IP', nvr: 'Gravador de vídeo', ups: 'Nobreak', rack: 'Rack',
  patch: 'Patch panel', nas: 'NAS', iot: 'IoT', generic: 'Equipamento genérico',
}

export const groups: { name: string; kinds: Kind[] }[] = [
  { name: 'Rede', kinds: ['router', 'switch', 'firewall', 'ap', 'isp'] },
  { name: 'Computação', kinds: ['pc', 'laptop', 'server', 'nas', 'printer'] },
  { name: 'Voz e segurança', kinds: ['phone', 'pbx', 'camera', 'nvr'] },
  { name: 'Infraestrutura', kinds: ['ups', 'rack', 'patch', 'iot', 'generic'] },
]

export const statuses: Record<Status, string> = { online: 'Online', offline: 'Offline', alert: 'Atenção', unknown: 'Sem monitoramento' }
export const origins: Record<Origin, string> = {
  detected: 'Detectada automaticamente', manual: 'Confirmada manualmente',
  assumed: 'Presumida · aguardando confirmação', unknown: 'Não identificada',
}
export const mediums: LinkType[] = ['Ethernet RJ45', 'Fibra óptica', 'Wi-Fi', 'Telefonia RJ11', 'Telefonia IP', 'VPN', 'Cabo coaxial', 'USB', 'Alimentação elétrica', 'Genérica']
export const portTypes: PortType[] = ['RJ45', 'SFP', 'RJ11', 'Coaxial', 'USB', 'Energia', 'Wi-Fi', 'Outro']
export const orgs = [
  { id: 'atlas', name: 'Grupo Atlas', site: 'Matriz · São Paulo', initials: 'GA' },
  { id: 'nova', name: 'Novais Digital', site: 'Escritório · Campinas', initials: 'ND' },
  { id: 'horizonte', name: 'Horizonte Saúde', site: 'Unidade · Curitiba', initials: 'HS' },
]
export const ports = (count: number, prefix = 'PORT', type: PortType = 'RJ45', speed = '1 Gbps'): Port[] => {
  const columns = count > 12 ? count / 2 : count
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`, label: prefix === 'PORT' ? `Porta ${String(i + 1).padStart(2, '0')}` : `${prefix}${i + 1}`,
    type, speed, x: 12 + 76 * ((i % columns) + 0.5) / columns,
    y: count > 12 ? (i < columns ? 40 : 65) : 53,
  }))
}
function model(id: string, name: string, vendor: string, product: string, kind: Kind, interfaces: Port[], managed = true): Model {
  return { id, name, vendor, model: product, kind, managed, ports: interfaces, width: 128, height: 79 }
}
export const builtInModels: Model[] = [
  model('rb750', 'MikroTik hEX', 'MikroTik', 'RB750Gr3', 'router', ports(5, 'ETH')),
  model('sw24', 'Switch 24 portas', 'Ubiquiti', 'UniFi USW-24-PoE', 'switch', ports(24)),
  model('sw8', 'Switch 8 portas', 'TP-Link', 'TL-SG108', 'switch', ports(8), false),
  model('sw16', 'Switch 16 portas', 'TP-Link', 'TL-SG116', 'switch', ports(16), false),
  model('sw48', 'Switch 48 portas', 'Cisco', 'Catalyst C1000-48', 'switch', ports(48)),
  model('fw', 'Firewall Cisco', 'Cisco', 'Firepower 1010', 'firewall', ports(8, 'ETH')),
  model('u6', 'Access point U6', 'Ubiquiti', 'UniFi U6 Lite', 'ap', ports(1, 'ETH')),
  model('isp', 'Provedor de internet', 'Operadora', 'Link de internet', 'isp', ports(1, 'WAN'), false),
  model('pc', 'Desktop ThinkCentre', 'Lenovo', 'ThinkCentre M70s', 'pc', ports(1, 'LAN')),
  model('laptop', 'Notebook ThinkPad', 'Lenovo', 'ThinkPad E14', 'laptop', ports(1, 'LAN')),
  model('dell', 'Dell PowerEdge', 'Dell', 'PowerEdge R550', 'server', ports(4, 'NIC')),
  model('nas', 'NAS Synology', 'Synology', 'DiskStation DS923+', 'nas', ports(2, 'LAN')),
  model('printer', 'Impressora LaserJet', 'HP', 'LaserJet Pro M404', 'printer', ports(1, 'LAN')),
  model('phone', 'Telefone IP Intelbras', 'Intelbras', 'TIP 425', 'phone', ports(2, 'LAN')),
  model('pbx', 'Central PABX', 'Intelbras', 'Impacta 68i', 'pbx', [
    { id: 'p1', label: 'LAN1', type: 'RJ45', speed: '1 Gbps', x: 24, y: 53 },
    { id: 'p2', label: 'FXS1', type: 'RJ11', speed: '', x: 50, y: 53 },
    { id: 'p3', label: 'SIP1', type: 'RJ45', speed: '100 Mbps', x: 76, y: 53 },
  ]),
  model('cam', 'Câmera IP Intelbras', 'Intelbras', 'VIP 3430 B', 'camera', ports(1, 'LAN')),
  model('nvr', 'Gravador NVR', 'Intelbras', 'NVD 1308', 'nvr', ports(4, 'LAN')),
  model('ups', 'Nobreak APC', 'APC', 'Smart-UPS 1500', 'ups', ports(4, 'AC', 'Energia', ''), false),
  model('rack', 'Rack 24U', 'Furukawa', 'Rack piso 24U', 'rack', [], false),
  model('patch', 'Patch panel 24 portas', 'Furukawa', 'Cat.6 24 portas', 'patch', ports(24), false),
  model('iot', 'Dispositivo IoT', 'Intelbras', 'Smart Sensor', 'iot', ports(1, 'LAN')),
  model('generic', 'Equipamento genérico', 'Genérico', 'Personalizável', 'generic', ports(1, 'ETH'), false),
]

export const rmmDevices = [
  { id: 'rmm-admin', name: 'ATLAS-ADM01', model: 'pc', os: 'Windows 11 Pro', ip: '192.168.10.21', mac: '02:A4:10:00:00:21', status: 'online', seen: 'Há 2 minutos', cpu: 28, memory: 54, storage: 61, alerts: [] },
  { id: 'rmm-fin', name: 'ATLAS-FIN01', model: 'pc', os: 'Windows 11 Pro', ip: '192.168.10.30', mac: '02:A4:10:00:00:30', status: 'online', seen: 'Há 1 minuto', cpu: 16, memory: 38, storage: 43, alerts: [] },
  { id: 'rmm-finoff', name: 'ATLAS-FIN02', model: 'pc', os: 'Windows 11 Pro', ip: '192.168.10.31', mac: '02:A4:10:00:00:31', status: 'offline', seen: 'Há 38 minutos', cpu: 38, memory: 64, storage: 77, alerts: ['Equipamento sem comunicação'] },
  { id: 'rmm-server', name: 'ATLAS-SRV01', model: 'server', os: 'Windows Server 2022', ip: '192.168.10.10', mac: '02:A4:10:00:00:10', status: 'online', seen: 'Há 40 segundos', cpu: 42, memory: 69, storage: 76, alerts: [] },
  { id: 'rmm-new', name: 'ATLAS-SUP03', model: 'pc', os: 'Windows 11 Pro', ip: '192.168.10.72', mac: '02:A4:10:00:00:72', status: 'online', seen: 'Há 24 segundos', cpu: 12, memory: 32, storage: 40, alerts: [] },
  { id: 'rmm-linux', name: 'ATLAS-LNX02', model: 'server', os: 'Ubuntu Server 24.04', ip: '192.168.10.75', mac: '02:A4:10:00:00:75', status: 'online', seen: 'Há 26 segundos', cpu: 35, memory: 56, storage: 32, alerts: [] },
  { id: 'nova-pc', name: 'NOVA-ADM01', model: 'pc', os: 'Windows 11 Pro', ip: '192.168.20.12', mac: '02:A4:20:00:00:12', status: 'online', seen: 'Há 28 segundos', cpu: 19, memory: 36, storage: 41, alerts: [] },
  { id: 'nova-srv', name: 'NOVA-SRV01', model: 'server', os: 'Ubuntu Server 24.04', ip: '192.168.20.22', mac: '02:A4:20:00:00:22', status: 'online', seen: 'Há 48 segundos', cpu: 41, memory: 51, storage: 67, alerts: [] },
  { id: 'horizonte-pc', name: 'HOR-REC01', model: 'pc', os: 'Windows 11 Pro', ip: '192.168.30.12', mac: '02:A4:30:00:00:12', status: 'online', seen: 'Há 36 segundos', cpu: 15, memory: 32, storage: 47, alerts: [] },
  { id: 'horizonte-srv', name: 'HOR-SRV01', model: 'server', os: 'Windows Server 2022', ip: '192.168.30.22', mac: '02:A4:30:00:00:22', status: 'offline', seen: 'Há 12 minutos', cpu: 36, memory: 55, storage: 85, alerts: ['Equipamento sem comunicação'] },
] as const

export function agentsFor(orgId: string, kind: Kind) {
  if (kind !== 'pc' && kind !== 'laptop' && kind !== 'server') return []
  const prefix = orgId === 'atlas' ? 'rmm-' : `${orgId}-`
  const category = kind === 'server' ? 'server' : 'pc'
  return rmmDevices.filter(item => item.id.startsWith(prefix) && item.model === category)
}

export const makeId = () => crypto.randomUUID()
export const wireDefaults = {
  sourcePort: '', targetPort: '', medium: 'Ethernet RJ45', origin: 'manual', color: '',
  cable: '', speed: '1 Gbps', notes: '', style: 'ortogonal',
} satisfies Omit<Wire, 'id' | 'source' | 'target'>

export function wireAt(wire: Wire, deviceId: string) {
  return wire.source === deviceId
    ? { deviceId: wire.target, port: wire.sourcePort, peerPort: wire.targetPort }
    : { deviceId: wire.source, port: wire.targetPort, peerPort: wire.sourcePort }
}

export function validateWire(wire: Wire, topology: Topology, models: Map<string, Model>): string {
  if (wire.source === wire.target) return 'Selecione dois equipamentos diferentes.'
  const ends = [[wire.source, wire.sourcePort], [wire.target, wire.targetPort]]
  for (const [deviceId, port] of ends) {
    const device = topology.devices.find(item => item.id === deviceId)
    if (!device) return 'Selecione um equipamento válido.'
    if (port && !models.get(device.modelId)?.ports.some(item => item.id === port)) return 'Selecione uma porta válida.'
    if (port && topology.wires.some(other => other.id !== wire.id && (
      (other.source === deviceId && other.sourcePort === port) || (other.target === deviceId && other.targetPort === port)
    ))) return 'Uma das portas já está em uso.'
  }
  const duplicate = topology.wires.some(other => other.id !== wire.id && (
    (other.source === wire.source && other.target === wire.target && other.sourcePort === wire.sourcePort && other.targetPort === wire.targetPort) ||
    (other.source === wire.target && other.target === wire.source && other.sourcePort === wire.targetPort && other.targetPort === wire.sourcePort)
  ))
  return duplicate ? 'Esta conexão já está no mapa.' : ''
}

export function absolutePlacement(topology: Topology, id: string): Point {
  const placement = topology.layout[id] ?? { x: 0, y: 0 }
  const parent = placement.group ? topology.layout[placement.group] : undefined
  return { x: placement.x + (parent?.x ?? 0), y: placement.y + (parent?.y ?? 0) }
}

export function demoTopology(orgId: string): Topology {
  const topology: Topology = { devices: [], wires: [], zones: [], notes: [], layout: {} }
  const add = (id: string, modelId: string, name: string, last: number, x: number, y: number, group?: string, status: Status = 'online', rmmId?: string) => {
    const zone = topology.zones.find(item => item.id === group)
    const rmm = rmmDevices.find(item => item.id === rmmId)
    topology.devices.push({
      id, modelId, name, ip: rmm?.ip ?? (last ? `192.168.${orgId === 'atlas' ? 10 : orgId === 'nova' ? 20 : 30}.${last}` : ''),
      mac: rmm?.mac ?? (last ? `02:A4:10:00:00:${String(last).padStart(2, '0')}` : ''),
      location: zone?.name ?? (modelId === 'isp' ? 'Demarcação de operadora' : 'Infraestrutura · Rack 01'),
      status, notes: id === 'gateway' ? 'Gateway de borda com dois links de internet. O link secundário fornece redundância.' : '',
      rmmId, failedPorts: id === 'gateway' ? ['p2'] : id === 'sw-security' ? ['p4'] : undefined,
    })
    topology.layout[id] = { x, y, group }
  }
  const zone = (id: string, name: string, tone: string, x: number, y: number, width: number, height: number) => {
    topology.zones.push({ id, name, tone, width, height })
    topology.layout[id] = { x, y }
  }
  const link = (source: string, target: string, src: number, dst: number, extra: Partial<Wire> = {}) => {
    const index = topology.wires.length + 1
    topology.wires.push({
      ...wireDefaults, id: `link-${index}`, source, target, sourcePort: src ? `p${src}` : '',
      targetPort: dst ? `p${dst}` : '', cable: `CAB-${String(index).padStart(3, '0')}`, ...extra,
    })
  }

  if (orgId !== 'atlas') {
    zone('office', orgId === 'nova' ? 'ESCRITÓRIO' : 'ATENDIMENTO', 'blue', 33, 307, 542, 171)
    add('wan', 'isp', 'Internet', 0, 238, 4)
    add('gateway', 'rb750', 'Roteador principal', 1, 238, 105)
    add('core', 'sw8', 'Switch principal', 2, 238, 207)
    add('desk', 'pc', 'Estação 01', 12, 28, 60, 'office', 'online', `${orgId}-pc`)
    add('wifi', 'u6', 'Wi-Fi escritório', 18, 207, 60, 'office')
    add('print', 'printer', 'Impressora', 29, 385, 60, 'office', 'offline')
    link('wan', 'gateway', 1, 1)
    link('gateway', 'core', 3, 1)
    link('core', 'desk', 2, 1)
    link('core', 'wifi', 3, 1, { origin: 'detected' })
    link('core', 'print', 4, 1, { origin: 'assumed' })
    return topology
  }

  zone('infra', 'INFRAESTRUTURA', 'blue', 4, 178, 318, 232)
  zone('recepcao', 'RECEPÇÃO', 'teal', 680, 139, 326, 330)
  zone('admin', 'ADMINISTRATIVO', 'blue', 4, 461, 318, 244)
  zone('fin', 'FINANCEIRO', 'violet', 342, 461, 318, 244)
  zone('security', 'SEGURANÇA', 'amber', 680, 484, 326, 221)
  add('wan-main', 'isp', 'Vivo Fibra', 0, 335, 5)
  add('wan-backup', 'isp', 'Claro Backup', 0, 548, 5, undefined, 'alert')
  add('gateway', 'rb750', 'MikroTik hEX', 1, 441, 120)
  add('core', 'sw24', 'Switch Core', 2, 441, 282)
  add('server', 'dell', 'Dell PowerEdge', 10, 19, 43, 'infra', 'online', 'rmm-server')
  add('nas', 'nas', 'NAS Backup', 11, 172, 43, 'infra')
  add('ups', 'ups', 'Nobreak APC', 12, 19, 137, 'infra')
  add('rack', 'rack', 'Rack 01', 0, 172, 137, 'infra', 'unknown')
  add('sw-admin', 'sw8', 'Switch ADM', 3, 19, 48, 'admin')
  add('print-admin', 'printer', 'Impressora ADM', 40, 171, 48, 'admin')
  add('adm-a', 'pc', 'PC ADM 01', 21, 19, 150, 'admin', 'online', 'rmm-admin')
  add('adm-b', 'pc', 'PC ADM 02', 22, 171, 150, 'admin')
  add('ap-fin', 'u6', 'AP Financeiro', 45, 19, 48, 'fin')
  add('print-fin', 'printer', 'Impressora FIN', 41, 172, 48, 'fin')
  add('fin-a', 'pc', 'PC Financeiro 01', 30, 19, 150, 'fin', 'online', 'rmm-fin')
  add('fin-b', 'pc', 'PC Financeiro 02', 31, 172, 150, 'fin', 'offline', 'rmm-finoff')
  add('ap-rec', 'u6', 'AP Recepção', 46, 19, 44, 'recepcao')
  add('phone', 'phone', 'Telefone IP', 51, 176, 44, 'recepcao')
  add('rec-a', 'pc', 'PC Recepção 01', 23, 19, 140, 'recepcao')
  add('rec-b', 'pc', 'PC Recepção 02', 24, 176, 140, 'recepcao')
  add('pbx', 'pbx', 'PABX Intelbras', 52, 19, 235, 'recepcao')
  add('sw-security', 'sw8', 'Switch CFTV', 4, 19, 39, 'security')
  add('nvr', 'nvr', 'NVR Segurança', 60, 178, 39, 'security')
  add('cam-a', 'cam', 'Câmera Hall', 61, 12, 129, 'security')
  add('cam-b', 'cam', 'Câm. Pátio', 62, 119, 129, 'security', 'offline')
  add('cam-c', 'cam', 'Câm. Portão', 63, 226, 129, 'security')
  topology.devices[0].ip = '198.51.100.10'
  topology.devices[1].ip = '203.0.113.20'
  link('wan-main', 'gateway', 1, 1, { origin: 'detected', notes: 'Conexão Ethernet com o terminal óptico da operadora. Detecção simulada.' })
  link('wan-backup', 'gateway', 1, 2, { origin: 'assumed', speed: '500 Mbps', notes: 'Enlace de contingência com falha simulada.' })
  link('gateway', 'core', 3, 1, { color: '#818cf8', origin: 'detected', notes: 'Enlace de distribuição para o switch principal.' })
  link('gateway', 'server', 4, 1)
  link('gateway', 'ap-rec', 5, 1)
  link('core', 'nas', 2, 1)
  link('core', 'sw-admin', 3, 1, { color: '#7490e6' })
  link('core', 'sw-security', 4, 1, { color: '#cc9955' })
  link('core', 'ap-fin', 5, 1, { color: '#a282e9' })
  link('core', 'print-fin', 6, 1, { origin: 'assumed' })
  link('core', 'fin-a', 7, 1)
  link('core', 'fin-b', 8, 1)
  link('core', 'rec-a', 9, 1)
  link('core', 'rec-b', 10, 1)
  link('core', 'pbx', 11, 1, { origin: 'manual' })
  link('pbx', 'phone', 3, 1, { medium: 'Telefonia IP', color: '#4dbdb2', speed: '100 Mbps' })
  link('sw-admin', 'print-admin', 2, 1)
  link('sw-admin', 'adm-a', 3, 1)
  link('sw-admin', 'adm-b', 4, 1, { origin: 'assumed' })
  link('sw-security', 'nvr', 2, 1)
  link('sw-security', 'cam-a', 3, 1)
  link('sw-security', 'cam-b', 4, 1, { origin: 'assumed' })
  link('sw-security', 'cam-c', 5, 1)
  link('ups', 'nas', 1, 0, { medium: 'Alimentação elétrica', color: '#8791a9', speed: '' })
  link('rack', 'server', 0, 0, { medium: 'Genérica', origin: 'unknown', speed: '' })
  return topology
}

export function readLocal<T>(key: string, fallback: () => T): T {
  try {
    const saved = localStorage.getItem(`network-studio.v1.${key}`)
    return saved ? JSON.parse(saved) as T : fallback()
  } catch {
    return fallback()
  }
}

export function writeLocal<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(`network-studio.v1.${key}`, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
