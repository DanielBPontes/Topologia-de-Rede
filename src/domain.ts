/*
 * Domínio do Network Studio.
 *
 * Separação de responsabilidades (seção 16 do briefing):
 *  - Model      → modelo de equipamento global (catálogo compartilhado entre organizações)
 *  - Device     → instância cadastrada numa topologia de uma organização
 *  - Port       → interface física definida no modelo; a instância referencia pelo id
 *  - Wire       → conexão física, gravada UMA vez e consultada pelas duas extremidades
 *  - layout     → posicionamento visual, separado dos dados do equipamento
 *  - monitoring → estado de disponibilidade/telemetria, mantido fora da topologia (ver monitoring.ts)
 *  - history    → registro de alterações por topologia (ver App.tsx / storage)
 */

export type Kind = 'isp' | 'router' | 'switch' | 'firewall' | 'pc' | 'laptop' | 'server' | 'printer' | 'ap' | 'phone' | 'pbx' | 'camera' | 'nvr' | 'ups' | 'rack' | 'patch' | 'nas' | 'iot' | 'generic'
export type Status = 'online' | 'offline' | 'alert' | 'unknown'
export type PortType = 'RJ45' | 'SFP' | 'RJ11' | 'Coaxial' | 'USB' | 'Energia' | 'Wi-Fi' | 'Console' | 'Outro'
export type Port = { id: string; label: string; type: PortType; speed: string; x: number; y: number; side?: 'front' | 'rear'; notes?: string }
export type Model = {
  id: string; name: string; vendor: string; model: string; kind: Kind; managed: boolean; ports: Port[]
  front?: string; rear?: string; width: number; height: number; notes?: string
  /** 'manual' = portas posicionadas pelo usuário sobre a imagem (modelos personalizados). */
  layout?: 'auto' | 'manual'
}
export type Device = { id: string; modelId: string; name: string; ip: string; mac: string; location: string; notes: string; rmmId?: string }
export type LinkType = 'Ethernet RJ45' | 'Fibra óptica' | 'Wi-Fi' | 'Telefonia RJ11' | 'Telefonia IP' | 'VPN' | 'Cabo coaxial' | 'USB' | 'Alimentação elétrica' | 'Genérica'
export type Origin = 'detected' | 'manual' | 'assumed' | 'unknown'
export type Wire = { id: string; source: string; target: string; sourcePort: string; targetPort: string; medium: LinkType; origin: Origin; color: string; cable: string; speed: string; notes: string; style: 'ortogonal' | 'curva' | 'reta' }
export type Point = { x: number; y: number }
export type Placement = Point & { group?: string }
export type Zone = { id: string; name: string; tone: string; width: number; height: number }
export type Note = { id: string; text: string; tone: string }
export type Topology = { devices: Device[]; wires: Wire[]; zones: Zone[]; notes: Note[]; layout: Record<string, Placement> }
export type TopologyInfo = { id: string; name: string; description: string; demo?: boolean }
export type Organization = { id: string; name: string; site: string; initials: string }

export const categories: Record<Kind, string> = {
  isp: 'Provedor de internet', router: 'Roteador', switch: 'Switch', firewall: 'Firewall', pc: 'Computador',
  laptop: 'Notebook', server: 'Servidor', printer: 'Impressora', ap: 'Access point', phone: 'Telefone IP',
  pbx: 'PABX', camera: 'Câmera IP', nvr: 'DVR / NVR', ups: 'Nobreak', rack: 'Rack',
  patch: 'Patch panel', nas: 'NAS', iot: 'Dispositivo IoT', generic: 'Equipamento genérico',
}

export const groups: { name: string; kinds: Kind[] }[] = [
  { name: 'Rede', kinds: ['isp', 'router', 'firewall', 'switch', 'ap'] },
  { name: 'Computação', kinds: ['pc', 'laptop', 'server', 'nas', 'printer'] },
  { name: 'Voz e segurança', kinds: ['phone', 'pbx', 'camera', 'nvr'] },
  { name: 'Infraestrutura', kinds: ['ups', 'rack', 'patch', 'iot', 'generic'] },
]

/** Categorias cujo painel físico frontal é desenhado com as portas (estilo UniFi). */
export const faceplateKinds: Kind[] = ['router', 'switch', 'firewall', 'patch']

export const statuses: Record<Status, string> = { online: 'Online', offline: 'Offline', alert: 'Atenção', unknown: 'Sem monitoramento' }
export const origins: Record<Origin, string> = {
  detected: 'Detectada automaticamente', manual: 'Confirmada manualmente',
  assumed: 'Presumida · aguardando confirmação', unknown: 'Não identificada',
}
export const originShort: Record<Origin, string> = { detected: 'Detectada (simulação)', manual: 'Confirmada', assumed: 'Presumida', unknown: 'Não identificada' }
export const mediums: LinkType[] = ['Ethernet RJ45', 'Fibra óptica', 'Wi-Fi', 'Telefonia RJ11', 'Telefonia IP', 'VPN', 'Cabo coaxial', 'USB', 'Alimentação elétrica', 'Genérica']
export const portTypes: PortType[] = ['RJ45', 'SFP', 'RJ11', 'Coaxial', 'USB', 'Energia', 'Wi-Fi', 'Console', 'Outro']

export const orgs: Organization[] = [
  { id: 'atlas', name: 'Grupo Atlas', site: 'Matriz · São Paulo', initials: 'GA' },
  { id: 'nova', name: 'Novais Digital', site: 'Escritório · Campinas', initials: 'ND' },
  { id: 'horizonte', name: 'Horizonte Saúde', site: 'Unidade · Curitiba', initials: 'HS' },
]

export const demoTopologies: Record<string, TopologyInfo[]> = {
  atlas: [
    { id: 'matriz', name: 'Matriz · Rede física', description: 'Sede administrativa, 5 setores', demo: true },
    { id: 'filial', name: 'Filial Rio · Loja', description: 'Loja com DVR analógico e VPN', demo: true },
  ],
  nova: [{ id: 'escritorio', name: 'Escritório Campinas', description: 'Rede de escritório', demo: true }],
  horizonte: [{ id: 'unidade', name: 'Unidade Curitiba', description: 'Recepção e atendimento', demo: true }],
}

export const ports = (count: number, prefix = 'PORT', type: PortType = 'RJ45', speed = '1 Gbps', start = 1, side?: Port['side']): Port[] => {
  const columns = count > 12 ? Math.ceil(count / 2) : count
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + start}`, label: prefix === 'PORT' ? `Porta ${String(i + start).padStart(2, '0')}` : `${prefix}${i + start}`,
    type, speed, side, x: 12 + 76 * ((i % columns) + 0.5) / columns,
    y: count > 12 ? (i < columns ? 40 : 65) : 53,
  }))
}
const port = (id: string, label: string, type: PortType, speed = '', side?: Port['side']): Port => ({ id, label, type, speed, x: 50, y: 53, side })

function model(id: string, name: string, vendor: string, product: string, kind: Kind, interfaces: Port[], managed = true, notes = ''): Model {
  // Em equipamentos sem painel frontal de portas, as interfaces ficam na traseira.
  const rear = !faceplateKinds.includes(kind)
  return { id, name, vendor, model: product, kind, managed, notes, ports: interfaces.map(item => ({ ...item, side: item.side ?? (rear ? 'rear' : 'front') })), width: 128, height: 79 }
}

export const builtInModels: Model[] = [
  // Roteadores e firewalls
  model('rb750', 'MikroTik hEX', 'MikroTik', 'RB750Gr3', 'router', ports(5, 'ETH'), true, 'RouterOS · 5 portas Gigabit · gerenciável via API/SSH/SNMP'),
  model('ccr2004', 'MikroTik CCR2004', 'MikroTik', 'CCR2004-16G-2S+', 'router', [...ports(16, 'ETH'), ...ports(2, 'SFP+', 'SFP', '10 Gbps', 17)], true),
  model('er605', 'TP-Link Omada ER605', 'TP-Link', 'ER605', 'router', ports(5, 'ETH'), true),
  model('isr1100', 'Cisco ISR 1100', 'Cisco', 'ISR 1111-8P', 'router', [...ports(2, 'GE0/0/', 'RJ45', '1 Gbps', 0), ...ports(8, 'GE0/1/', 'RJ45', '1 Gbps', 0).map(item => ({ ...item, id: `l${item.id}` }))], true),
  model('fw', 'Firewall Cisco', 'Cisco', 'Firepower 1010', 'firewall', ports(8, 'ETH'), true),
  model('udm', 'UniFi Dream Machine Pro', 'Ubiquiti', 'UDM-Pro', 'firewall', [...ports(8, 'LAN'), port('p9', 'WAN', 'RJ45', '1 Gbps'), port('p10', 'SFP+ LAN', 'SFP', '10 Gbps'), port('p11', 'SFP+ WAN', 'SFP', '10 Gbps')], true),
  // Switches
  model('sw24', 'Switch 24 portas', 'Ubiquiti', 'UniFi USW-24-PoE', 'switch', [...ports(24), ...ports(2, 'SFP', 'SFP', '1 Gbps', 25)], true, '24 portas Gigabit (16 PoE+) e 2 SFP'),
  model('sw8', 'Switch 8 portas', 'TP-Link', 'TL-SG108', 'switch', ports(8), false, 'Switch não gerenciável · sem SNMP'),
  model('sw16', 'Switch 16 portas', 'TP-Link', 'TL-SG116', 'switch', ports(16), false),
  model('sw48', 'Switch 48 portas', 'Cisco', 'Catalyst C1000-48T', 'switch', [...ports(48), ...ports(4, 'SFP', 'SFP', '1 Gbps', 49)], true),
  model('crs326', 'MikroTik CRS326', 'MikroTik', 'CRS326-24G-2S+', 'switch', [...ports(24), ...ports(2, 'SFP+', 'SFP', '10 Gbps', 25)], true),
  model('sg2404', 'Intelbras SG 2404 MR', 'Intelbras', 'SG 2404 MR', 'switch', ports(24), false),
  // Wi-Fi
  model('u6', 'Access point U6', 'Ubiquiti', 'UniFi U6 Lite', 'ap', ports(1, 'ETH'), true),
  model('eap225', 'TP-Link Omada EAP225', 'TP-Link', 'EAP225', 'ap', ports(1, 'ETH'), true),
  model('ap1250', 'Intelbras AP 1250 AC', 'Intelbras', 'AP 1250 AC Max', 'ap', ports(1, 'ETH'), true),
  // Provedor
  model('isp', 'Provedor de internet', 'Operadora', 'Link de internet', 'isp', ports(1, 'WAN'), false),
  // Computação
  model('pc', 'Desktop ThinkCentre', 'Lenovo', 'ThinkCentre M70s', 'pc', ports(1, 'LAN')),
  model('optiplex', 'Dell OptiPlex', 'Dell', 'OptiPlex 7010', 'pc', ports(1, 'LAN')),
  model('prodesk', 'HP ProDesk', 'HP', 'ProDesk 400 G9', 'pc', ports(1, 'LAN')),
  model('laptop', 'Notebook ThinkPad', 'Lenovo', 'ThinkPad E14', 'laptop', [...ports(1, 'LAN'), port('w1', 'Wi-Fi', 'Wi-Fi', '866 Mbps')]),
  model('latitude', 'Notebook Latitude', 'Dell', 'Latitude 5440', 'laptop', [...ports(1, 'LAN'), port('w1', 'Wi-Fi', 'Wi-Fi', '1,2 Gbps')]),
  model('dell', 'Dell PowerEdge', 'Dell', 'PowerEdge R550', 'server', [...ports(4, 'NIC'), port('p5', 'iDRAC', 'RJ45', '1 Gbps'), port('p6', 'USB', 'USB', ''), port('p7', 'PSU1', 'Energia', ''), port('p8', 'PSU2', 'Energia', '')], true, 'Servidor rack 2U com fontes redundantes'),
  model('dl380', 'HPE ProLiant DL380', 'HP', 'ProLiant DL380 Gen10', 'server', [...ports(4, 'NIC'), port('p5', 'iLO', 'RJ45', '1 Gbps'), port('p7', 'PSU1', 'Energia', ''), port('p8', 'PSU2', 'Energia', '')]),
  model('thinksystem', 'Lenovo ThinkSystem', 'Lenovo', 'ThinkSystem ST250', 'server', [...ports(2, 'NIC'), port('p5', 'XCC', 'RJ45', '1 Gbps'), port('p7', 'PSU1', 'Energia', '')]),
  model('nas', 'NAS Synology', 'Synology', 'DiskStation DS923+', 'nas', [...ports(2, 'LAN'), port('p3', 'USB', 'USB', ''), port('p4', 'DC IN', 'Energia', '')]),
  model('printer', 'Impressora LaserJet', 'HP', 'LaserJet Pro M404', 'printer', ports(1, 'LAN')),
  model('officejet', 'Multifuncional OfficeJet', 'HP', 'OfficeJet Pro 9020', 'printer', [...ports(1, 'LAN'), port('w1', 'Wi-Fi', 'Wi-Fi', '')]),
  // Voz
  model('phone', 'Telefone IP Intelbras', 'Intelbras', 'TIP 425', 'phone', [port('p1', 'LAN', 'RJ45', '100 Mbps'), port('p2', 'PC', 'RJ45', '100 Mbps')]),
  model('pbx', 'Central PABX', 'Intelbras', 'Impacta 68i', 'pbx', [port('p1', 'LAN1', 'RJ45', '1 Gbps'), port('p2', 'FXS1', 'RJ11'), port('p3', 'SIP1', 'RJ45', '100 Mbps'), port('p4', 'FXO1', 'RJ11')]),
  // Segurança
  model('cam', 'Câmera IP Intelbras', 'Intelbras', 'VIP 3430 B', 'camera', ports(1, 'LAN', 'RJ45', '100 Mbps')),
  model('g4', 'Câmera UniFi G4 Bullet', 'Ubiquiti', 'UVC-G4-Bullet', 'camera', ports(1, 'LAN', 'RJ45', '100 Mbps')),
  model('camhdcvi', 'Câmera HDCVI Intelbras', 'Intelbras', 'VHD 1220 B', 'camera', [port('p1', 'BNC', 'Coaxial')], false),
  model('nvr', 'Gravador NVR', 'Intelbras', 'NVD 1308', 'nvr', ports(4, 'LAN')),
  model('dvr', 'DVR Intelbras', 'Intelbras', 'MHDX 1104', 'nvr', [...ports(4, 'BNC', 'Coaxial', ''), port('p5', 'LAN', 'RJ45', '100 Mbps')]),
  // Infraestrutura
  model('ups', 'Nobreak APC', 'APC', 'Smart-UPS 1500', 'ups', [...ports(4, 'AC', 'Energia', ''), port('p5', 'USB', 'USB', ''), port('p6', 'NMC', 'RJ45', '100 Mbps')], true, 'Placa de rede NMC para monitoramento SNMP'),
  model('rack', 'Rack 24U', 'Furukawa', 'Rack piso 24U', 'rack', [], false),
  model('patch', 'Patch panel 24 portas', 'Furukawa', 'Cat.6 24 portas', 'patch', ports(24), false),
  model('iot', 'Dispositivo IoT', 'Intelbras', 'Smart Sensor', 'iot', ports(1, 'LAN')),
  model('generic', 'Equipamento genérico', 'Genérico', 'Personalizável', 'generic', ports(1, 'ETH'), false),
]

export const makeId = () => crypto.randomUUID()
export const wireDefaults = {
  sourcePort: '', targetPort: '', medium: 'Ethernet RJ45', origin: 'manual', color: '',
  cable: '', speed: '1 Gbps', notes: '', style: 'ortogonal',
} satisfies Omit<Wire, 'id' | 'source' | 'target'>

/** Visão de uma conexão a partir de um dos equipamentos (bidirecional, sem duplicar o registro). */
export function wireAt(wire: Wire, deviceId: string) {
  return wire.source === deviceId
    ? { deviceId: wire.target, port: wire.sourcePort, peerPort: wire.targetPort }
    : { deviceId: wire.source, port: wire.targetPort, peerPort: wire.sourcePort }
}

export function validateWire(wire: Wire, topology: Topology, models: Map<string, Model>): string {
  if (!wire.source || !wire.target) return 'Selecione os dois equipamentos.'
  if (wire.source === wire.target) return 'Selecione dois equipamentos diferentes.'
  const ends = [[wire.source, wire.sourcePort], [wire.target, wire.targetPort]]
  for (const [deviceId, portId] of ends) {
    const device = topology.devices.find(item => item.id === deviceId)
    if (!device) return 'Selecione um equipamento válido.'
    if (portId && !models.get(device.modelId)?.ports.some(item => item.id === portId)) return 'Selecione uma porta válida.'
    if (portId && topology.wires.some(other => other.id !== wire.id && (
      (other.source === deviceId && other.sourcePort === portId) || (other.target === deviceId && other.targetPort === portId)
    ))) return 'Uma das portas já está em uso por outro cabo.'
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

function builder(subnet: number) {
  const topology: Topology = { devices: [], wires: [], zones: [], notes: [], layout: {} }
  const add = (id: string, modelId: string, name: string, last: number, x: number, y: number, group?: string, rmmId?: string, notes = '') => {
    const zone = topology.zones.find(item => item.id === group)
    const rmm = rmmDevices.find(item => item.id === rmmId)
    const hex = (last % 256).toString(16).toUpperCase().padStart(2, '0')
    topology.devices.push({
      id, modelId, name, ip: rmm?.ip ?? (last ? `192.168.${subnet}.${last}` : ''),
      mac: rmm?.mac ?? (last ? `02:A4:${subnet.toString(16).toUpperCase().padStart(2, '0')}:6E:${String(Math.floor(last / 7)).padStart(2, '0')}:${hex}` : ''),
      location: zone?.name ? `${zone.name[0]}${zone.name.slice(1).toLowerCase()}` : (modelId === 'isp' ? 'Demarcação da operadora' : 'Infraestrutura · Rack 01'),
      notes, rmmId,
    })
    topology.layout[id] = { x, y, group }
  }
  const zone = (id: string, name: string, tone: string, x: number, y: number, width: number, height: number) => {
    topology.zones.push({ id, name, tone, width, height })
    topology.layout[id] = { x, y }
  }
  const link = (source: string, target: string, src: number | string, dst: number | string, extra: Partial<Wire> = {}) => {
    const index = topology.wires.length + 1
    const portId = (value: number | string) => typeof value === 'string' ? value : value ? `p${value}` : ''
    topology.wires.push({
      ...wireDefaults, id: `link-${index}`, source, target, sourcePort: portId(src),
      targetPort: portId(dst), cable: `CAB-${String(index).padStart(3, '0')}`, ...extra,
    })
  }
  const note = (id: string, text: string, tone: string, x: number, y: number) => {
    topology.notes.push({ id, text, tone })
    topology.layout[id] = { x, y }
  }
  return { topology, add, zone, link, note }
}

export function demoTopology(orgId: string, topologyId = demoTopologies[orgId]?.[0]?.id): Topology {
  if (orgId === 'atlas' && topologyId === 'filial') {
    const { topology, add, zone, link, note } = builder(15)
    zone('loja', 'LOJA', 'teal', 0, 250, 470, 180)
    zone('cftv', 'CFTV ANALÓGICO', 'amber', 500, 250, 470, 180)
    add('wan', 'isp', 'Oi Fibra', 0, 175, 0)
    add('vpn', 'isp', 'Túnel VPN · Matriz', 0, 400, 0, undefined, undefined, 'Túnel IPsec simulado até o MikroTik da matriz.')
    add('gateway', 'er605', 'Roteador Omada', 1, 290, 120)
    add('pdv-1', 'optiplex', 'PDV Caixa 01', 21, 16, 52, 'loja')
    add('pdv-2', 'optiplex', 'PDV Caixa 02', 22, 168, 52, 'loja')
    add('print', 'officejet', 'Multifuncional Loja', 30, 320, 52, 'loja')
    add('dvr', 'dvr', 'DVR Loja', 40, 16, 52, 'cftv')
    add('cam-1', 'camhdcvi', 'Câm. Entrada', 0, 168, 52, 'cftv')
    add('cam-2', 'camhdcvi', 'Câm. Estoque', 0, 320, 52, 'cftv')
    topology.devices[0].ip = '198.51.100.77'
    link('wan', 'gateway', 1, 1, { origin: 'detected' })
    link('vpn', 'gateway', 0, 0, { medium: 'VPN', origin: 'manual', speed: '', style: 'curva', notes: 'IPsec site-to-site com a matriz (simulado).' })
    link('gateway', 'pdv-1', 2, 1)
    link('gateway', 'pdv-2', 3, 1, { origin: 'assumed' })
    link('gateway', 'print', 4, 1)
    link('gateway', 'dvr', 5, 5, { origin: 'detected', speed: '100 Mbps' })
    link('dvr', 'cam-1', 1, 1, { medium: 'Cabo coaxial', speed: '', color: '#b48a5a' })
    link('dvr', 'cam-2', 2, 1, { medium: 'Cabo coaxial', speed: '', color: '#b48a5a' })
    note('note-filial', 'Filial sem switch: os PDVs usam as portas LAN do roteador.', 'amber', 620, 60)
    return topology
  }

  if (orgId !== 'atlas') {
    const subnet = orgId === 'nova' ? 20 : 30
    const { topology, add, zone, link } = builder(subnet)
    zone('office', orgId === 'nova' ? 'ESCRITÓRIO' : 'ATENDIMENTO', 'blue', 0, 320, 620, 180)
    add('wan', 'isp', orgId === 'nova' ? 'Vivo Empresas' : 'Copel Telecom', 0, 246, 0)
    add('gateway', 'rb750', 'Roteador principal', 1, 246, 105)
    add('core', 'sw8', 'Switch principal', 2, 246, 212)
    add('desk', 'pc', orgId === 'nova' ? 'NOVA-ADM01' : 'HOR-REC01', 12, 20, 60, 'office', `${orgId}-pc`)
    add('srv', 'thinksystem', orgId === 'nova' ? 'NOVA-SRV01' : 'HOR-SRV01', 22, 170, 60, 'office', `${orgId}-srv`)
    add('wifi', 'u6', 'Wi-Fi escritório', 18, 320, 60, 'office')
    add('print', 'printer', 'Impressora', 29, 470, 60, 'office')
    topology.devices[0].ip = '200.160.2.10'
    link('wan', 'gateway', 1, 1, { origin: 'detected' })
    link('gateway', 'core', 3, 1, { origin: 'detected' })
    link('core', 'desk', 2, 1)
    link('core', 'srv', 3, 1)
    link('core', 'wifi', 4, 1, { origin: 'assumed' })
    link('core', 'print', 5, 1, { origin: 'assumed' })
    return topology
  }

  const { topology, add, zone, link, note } = builder(10)
  zone('infra', 'INFRAESTRUTURA', 'blue', 0, 168, 322, 262)
  zone('recepcao', 'RECEPÇÃO', 'teal', 680, 139, 326, 330)
  zone('admin', 'ADMINISTRATIVO', 'blue', 0, 461, 322, 244)
  zone('fin', 'FINANCEIRO', 'violet', 342, 461, 318, 244)
  zone('security', 'SEGURANÇA', 'amber', 680, 484, 326, 221)
  add('wan-main', 'isp', 'Vivo Fibra', 0, 335, 5, undefined, undefined, 'Link principal 600 Mbps · ONT em modo bridge.')
  add('wan-backup', 'isp', 'Claro Backup', 0, 548, 5, undefined, undefined, 'Link de contingência 300 Mbps.')
  add('gateway', 'rb750', 'MikroTik hEX', 1, 441, 120, undefined, undefined, 'Gateway de borda com failover entre os dois links. Gerenciado via API RouterOS (simulado).')
  add('core', 'sw24', 'Switch Core', 2, 441, 282, undefined, undefined, 'Distribuição principal. Portas 12, 13 e 17 têm link ativo sem documentação (detecção simulada).')
  add('server', 'dell', 'Dell PowerEdge', 10, 19, 43, 'infra', 'rmm-server', 'Controlador de domínio, arquivos e ERP.')
  add('nas', 'nas', 'NAS Backup', 11, 172, 43, 'infra')
  add('ups', 'ups', 'Nobreak APC', 12, 19, 166, 'infra')
  add('rack', 'rack', 'Rack 01', 0, 172, 166, 'infra')
  add('sw-admin', 'sw8', 'Switch ADM', 3, 19, 48, 'admin', undefined, 'Switch não gerenciável · portas documentadas manualmente.')
  add('print-admin', 'printer', 'Impressora ADM', 40, 171, 48, 'admin')
  add('adm-a', 'pc', 'ATLAS-ADM01', 21, 19, 150, 'admin', 'rmm-admin')
  add('adm-b', 'prodesk', 'PC ADM 02', 22, 171, 150, 'admin')
  add('ap-fin', 'u6', 'AP Financeiro', 45, 19, 48, 'fin')
  add('print-fin', 'printer', 'Impressora FIN', 41, 172, 48, 'fin')
  add('fin-a', 'pc', 'ATLAS-FIN01', 30, 19, 150, 'fin', 'rmm-fin')
  add('fin-b', 'pc', 'ATLAS-FIN02', 31, 172, 150, 'fin', 'rmm-finoff')
  add('ap-rec', 'u6', 'AP Recepção', 46, 19, 44, 'recepcao')
  add('phone', 'phone', 'Telefone IP', 51, 176, 44, 'recepcao')
  add('rec-a', 'optiplex', 'PC Recepção 01', 23, 19, 140, 'recepcao')
  add('rec-b', 'laptop', 'Notebook Recepção', 24, 176, 140, 'recepcao')
  add('pbx', 'pbx', 'PABX Intelbras', 52, 19, 235, 'recepcao')
  add('sw-security', 'sw8', 'Switch CFTV', 4, 19, 39, 'security')
  add('nvr', 'nvr', 'NVR Segurança', 60, 178, 39, 'security')
  add('cam-a', 'cam', 'Câmera Hall', 61, 12, 129, 'security')
  add('cam-b', 'cam', 'Câm. Pátio', 62, 119, 129, 'security')
  add('cam-c', 'cam', 'Câm. Portão', 63, 226, 129, 'security')
  topology.devices[0].ip = '198.51.100.10'
  topology.devices[1].ip = '203.0.113.20'
  link('wan-main', 'gateway', 1, 1, { origin: 'detected', speed: '1 Gbps', notes: 'Conexão Ethernet com a ONT da operadora. Detecção simulada via MikroTik API.' })
  link('wan-backup', 'gateway', 1, 2, { origin: 'assumed', speed: '', notes: 'Enlace de contingência. Interface com falha simulada (sem link).' })
  link('gateway', 'core', 3, 1, { color: '#818cf8', origin: 'detected', notes: 'Uplink de distribuição para o switch principal (LLDP simulado).' })
  link('gateway', 'server', 4, 1, { origin: 'detected' })
  link('gateway', 'ap-rec', 5, 1)
  link('core', 'nas', 2, 1, { origin: 'detected' })
  link('core', 'sw-admin', 3, 1, { color: '#7490e6' })
  link('core', 'sw-security', 4, 1, { color: '#cc9955' })
  link('core', 'ap-fin', 5, 1, { color: '#a282e9', origin: 'detected' })
  link('core', 'print-fin', 6, 1, { origin: 'assumed' })
  link('core', 'fin-a', 7, 1, { origin: 'detected' })
  link('core', 'fin-b', 8, 1, { origin: 'detected' })
  link('core', 'rec-a', 9, 1, { origin: 'detected' })
  link('ap-rec', 'rec-b', 0, 'w1', { medium: 'Wi-Fi', origin: 'detected', speed: '866 Mbps', style: 'curva', notes: 'Cliente sem fio associado ao SSID ATLAS-CORP (simulado).' })
  link('core', 'pbx', 11, 1, { origin: 'manual' })
  link('pbx', 'phone', 3, 1, { medium: 'Telefonia IP', color: '#4dbdb2', speed: '100 Mbps' })
  link('core', 'ups', 14, 6, { origin: 'manual', speed: '100 Mbps', notes: 'Placa de gerenciamento do nobreak.' })
  link('sw-admin', 'print-admin', 2, 1)
  link('sw-admin', 'adm-a', 3, 1)
  link('sw-admin', 'adm-b', 4, 1, { origin: 'assumed', notes: 'Porta inferida pela tabela MAC do switch core. Confirmar no local.' })
  link('sw-security', 'nvr', 2, 1)
  link('sw-security', 'cam-a', 3, 1)
  link('sw-security', 'cam-b', 4, 1, { origin: 'assumed' })
  link('sw-security', 'cam-c', 0, 1, { origin: 'unknown', notes: 'Cabo identificado na câmera, mas a porta do switch ainda não foi rastreada.' })
  link('ups', 'server', 1, 7, { medium: 'Alimentação elétrica', speed: '', notes: 'Tomada AC1 do nobreak → fonte PSU1. Desligamento seguro via USB (PowerChute).' })
  link('ups', 'nas', 2, 4, { medium: 'Alimentação elétrica', speed: '' })
  note('note-1', 'Link backup com falha desde 08:12 · chamado aberto na operadora (simulado).', 'amber', 700, 16)
  return topology
}

/* ------------------------------------------------------------------ */
/* Armazenamento local (namespace v2: monitoramento fora da topologia) */
/* ------------------------------------------------------------------ */
const PREFIX = 'network-studio.v2.'
export function readLocal<T>(key: string, fallback: () => T): T {
  try {
    const saved = localStorage.getItem(PREFIX + key)
    return saved ? JSON.parse(saved) as T : fallback()
  } catch {
    return fallback()
  }
}
export function writeLocal<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export function removeLocal(key: string) {
  try { localStorage.removeItem(PREFIX + key) } catch { /* indisponível */ }
}
export const storageKeys = {
  graph: (org: string, topo: string) => `graph.${org}.${topo}`,
  log: (org: string, topo: string) => `log.${org}.${topo}`,
  index: (org: string) => `topologies.${org}`,
  monitor: (org: string) => `monitor.${org}`,
}

/* ------------------------------------------------------------------ */
/* Inventário RMM simulado (substituível por um conector real)        */
/* ------------------------------------------------------------------ */
export type RmmDevice = {
  id: string; org: string; name: string; model: 'pc' | 'server'; os: string; ip: string; mac: string
  status: 'online' | 'offline'; seen: string; cpu: number; memory: number; storage: number; alerts: string[]
  user?: string; serial: string; uptime: string
}
export const rmmDevices: RmmDevice[] = [
  { id: 'rmm-admin', org: 'atlas', name: 'ATLAS-ADM01', model: 'pc', os: 'Windows 11 Pro 23H2', ip: '192.168.10.21', mac: '02:A4:0A:6E:03:15', status: 'online', seen: 'há 2 minutos', cpu: 28, memory: 54, storage: 61, alerts: [], user: 'marina.lopes', serial: 'MJ0K2Q7A', uptime: '3 d 4 h' },
  { id: 'rmm-fin', org: 'atlas', name: 'ATLAS-FIN01', model: 'pc', os: 'Windows 11 Pro 23H2', ip: '192.168.10.30', mac: '02:A4:0A:6E:04:1E', status: 'online', seen: 'há 1 minuto', cpu: 16, memory: 38, storage: 43, alerts: ['Atualizações pendentes (3)'], user: 'carlos.reis', serial: 'MJ0K2Q9C', uptime: '18 h' },
  { id: 'rmm-finoff', org: 'atlas', name: 'ATLAS-FIN02', model: 'pc', os: 'Windows 10 Pro 22H2', ip: '192.168.10.31', mac: '02:A4:0A:6E:04:1F', status: 'offline', seen: 'há 38 minutos', cpu: 0, memory: 0, storage: 77, alerts: ['Equipamento sem comunicação', 'Antivírus desatualizado'], user: 'joana.prado', serial: 'MJ0J8T21', uptime: '—' },
  { id: 'rmm-server', org: 'atlas', name: 'ATLAS-SRV01', model: 'server', os: 'Windows Server 2022', ip: '192.168.10.10', mac: '02:A4:0A:6E:01:0A', status: 'online', seen: 'há 40 segundos', cpu: 42, memory: 69, storage: 76, alerts: ['Disco D: acima de 75%'], serial: 'CN7016B4', uptime: '41 d 7 h' },
  { id: 'rmm-new', org: 'atlas', name: 'ATLAS-SUP03', model: 'pc', os: 'Windows 11 Pro 23H2', ip: '192.168.10.72', mac: '02:A4:0A:6E:0A:48', status: 'online', seen: 'há 24 segundos', cpu: 12, memory: 32, storage: 40, alerts: [], user: 'suporte', serial: 'PF3XK1LM', uptime: '2 h' },
  { id: 'rmm-linux', org: 'atlas', name: 'ATLAS-LNX02', model: 'server', os: 'Ubuntu Server 24.04 LTS', ip: '192.168.10.75', mac: '02:A4:0A:6E:0A:4B', status: 'online', seen: 'há 26 segundos', cpu: 35, memory: 56, storage: 32, alerts: [], serial: 'VMW-4C1D', uptime: '12 d' },
  { id: 'rmm-note', org: 'atlas', name: 'ATLAS-NB07', model: 'pc', os: 'Windows 11 Pro 23H2', ip: '192.168.10.88', mac: '02:A4:0A:6E:0C:58', status: 'online', seen: 'há 3 minutos', cpu: 9, memory: 41, storage: 52, alerts: [], user: 'diretoria', serial: 'PF4A9Z2Q', uptime: '6 h' },
  { id: 'nova-pc', org: 'nova', name: 'NOVA-ADM01', model: 'pc', os: 'Windows 11 Pro 23H2', ip: '192.168.20.12', mac: '02:A4:14:6E:01:0C', status: 'online', seen: 'há 28 segundos', cpu: 19, memory: 36, storage: 41, alerts: [], user: 'admin', serial: 'NV12AA01', uptime: '1 d' },
  { id: 'nova-srv', org: 'nova', name: 'NOVA-SRV01', model: 'server', os: 'Ubuntu Server 24.04 LTS', ip: '192.168.20.22', mac: '02:A4:14:6E:03:16', status: 'online', seen: 'há 48 segundos', cpu: 41, memory: 51, storage: 67, alerts: [], serial: 'NV12SV01', uptime: '22 d' },
  { id: 'nova-nb', org: 'nova', name: 'NOVA-NB02', model: 'pc', os: 'macOS 15 Sequoia', ip: '192.168.20.40', mac: '02:A4:14:6E:05:28', status: 'online', seen: 'há 5 minutos', cpu: 22, memory: 64, storage: 58, alerts: [], user: 'design', serial: 'C02XK1', uptime: '9 h' },
  { id: 'horizonte-pc', org: 'horizonte', name: 'HOR-REC01', model: 'pc', os: 'Windows 11 Pro 23H2', ip: '192.168.30.12', mac: '02:A4:1E:6E:01:0C', status: 'online', seen: 'há 36 segundos', cpu: 15, memory: 32, storage: 47, alerts: [], user: 'recepcao', serial: 'HZ55RC01', uptime: '7 h' },
  { id: 'horizonte-srv', org: 'horizonte', name: 'HOR-SRV01', model: 'server', os: 'Windows Server 2022', ip: '192.168.30.22', mac: '02:A4:1E:6E:03:16', status: 'offline', seen: 'há 12 minutos', cpu: 0, memory: 0, storage: 85, alerts: ['Equipamento sem comunicação', 'Backup noturno falhou'], serial: 'HZ55SV01', uptime: '—' },
]

export function agentsFor(orgId: string, kind: Kind) {
  if (kind !== 'pc' && kind !== 'laptop' && kind !== 'server') return []
  const category = kind === 'server' ? 'server' : 'pc'
  return rmmDevices.filter(item => item.org === orgId && item.model === category)
}

export const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
