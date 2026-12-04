import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  Activity, ArrowUpRight, Cable, ChevronRight, CircleAlert, CircleHelp, CirclePlus, ClipboardList, Crosshair, EthernetPort, ExternalLink,
  FlaskConical, Info, Link2, MonitorUp, Pencil, Power, RadioTower, Settings2, ShieldQuestion, Trash2, X,
} from 'lucide-react'
import { kindIcons } from './Hardware'
import { PhysicalPanel, panelSides } from './Faceplate'
import {
  agentsFor, categories, mediums, origins, originShort, rmmDevices, statuses, wireAt, type Device, type LinkType, type Model, type Note,
  type Origin, type Status, type Topology, type Wire, type Zone, wireDefaults, makeId,
} from './domain'
import { linkLabels, liveMetrics, portVisualLabels, simulatedMonitoring, sourceLabels, type DeviceHealth } from './monitoring'

export function Field({ label, children, full = false }: { label: string; children: ReactNode; full?: boolean }) {
  return <label className={`field ${full ? 'span-full' : ''}`}><span>{label}</span>{children}</label>
}

export function StatusBadge({ value }: { value: Status }) {
  return <span className={`status-badge status-${value}`}><i className="status-dot" />{statuses[value]}</span>
}

export function OriginTag({ origin }: { origin: Origin }) {
  const Icon = origin === 'detected' ? RadioTower : origin === 'manual' ? Pencil : origin === 'assumed' ? ShieldQuestion : CircleHelp
  return <span className={`origin-tag origin-${origin}`} title={origins[origin]}><Icon size={11} />{originShort[origin]}</span>
}

export function InspectorHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return <div className="panel-heading inspector-heading"><div><span className="panel-heading-icon"><Info size={16} /></span><strong>{title}</strong></div><button type="button" className="icon-btn quiet" aria-label="Fechar painel de detalhes" title="Fechar painel (Esc)" onClick={onClose}><X size={17} /></button></div>
}

type DeviceProps = {
  device: Device; model: Model; topology: Topology; models: Map<string, Model>; orgId: string; edit: boolean; portId?: string
  health: Map<string, DeviceHealth>
  close: () => void; selectPort: (id?: string) => void; navigate: (id: string) => void
  editWire: (id: string) => void; addWire: (port?: string) => void; saveWire: (wire: Wire) => string
  saveDevice: (device: Device) => void; removeDevice: () => void; setOverride: (status?: Status) => void
  notify: (message: string) => void
}
type Tab = 'overview' | 'ports' | 'monitoring' | 'settings'
const tabs: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Visão geral' }, { id: 'ports', label: 'Portas e conexões' },
  { id: 'monitoring', label: 'Monitoramento' }, { id: 'settings', label: 'Configurações' },
]

export function DeviceInspector(props: DeviceProps) {
  const { device, model, topology, models, edit, close, selectPort, portId, navigate, editWire, addWire, health, orgId } = props
  const [tab, setTab] = useState<Tab>('overview')
  const sides = panelSides(model)
  const [side, setSide] = useState<'front' | 'rear'>(sides.hasFront && model.kind !== 'rack' ? (sides.portSide === 'front' ? 'front' : 'front') : 'rear')
  const telemetry = useMemo(() => simulatedMonitoring.ports(orgId, device, model, topology, health), [orgId, device, model, topology, health])
  const links = topology.wires.filter(wire => wire.source === device.id || wire.target === device.id)
  const port = model.ports.find(item => item.id === portId)
  const own = health.get(device.id)
  const CategoryIcon = kindIcons[model.kind]

  // Ao escolher uma porta pela lista ou pela navegação, exibir o lado do painel onde ela está.
  useEffect(() => { if (port) setSide(port.side ?? 'front') }, [port])
  function openTab(next: Tab) {
    setTab(next)
    if (next === 'ports' && !port) setSide(sides.portSide)
  }

  const panel = model.kind === 'rack' && !model.front ? null : <section className="hardware-section">
    <div className="section-title"><h3>Painel físico</h3>{sides.hasRear && sides.hasFront && <div className="mini-switch" role="group" aria-label="Lado do equipamento"><button type="button" className={side === 'front' ? 'active' : ''} aria-pressed={side === 'front'} onClick={() => setSide('front')}>Frente</button><button type="button" className={side === 'rear' ? 'active' : ''} aria-pressed={side === 'rear'} onClick={() => setSide('rear')}>Traseira</button></div>}</div>
    <div className="panel-scroll"><PhysicalPanel model={model} device={device} side={side} ports={telemetry} selected={portId} onSelect={id => selectPort(id === portId ? undefined : id)} /></div>
    {!!model.ports.length && <div className="port-legend">
      <span><i className="legend-dot documented" />Documentada</span><span><i className="legend-dot free" />Livre</span>
      <span><i className="legend-dot undocumented" />Link sem registro</span><span><i className="legend-dot fault" />Falha</span>
      {side === 'front' && !model.ports.some(item => (item.side ?? 'front') === 'front') && <button type="button" className="link-button" onClick={() => setSide('rear')}>Ver interfaces na traseira</button>}
    </div>}
  </section>

  return <>
    <InspectorHeader title="Detalhes do equipamento" onClose={close} />
    <div className="device-identity">
      <div className={`identity-icon kind-${model.kind}`}><CategoryIcon size={22} strokeWidth={1.7} /></div>
      <div className="device-identity-text"><h2>{device.name}</h2><div>{[model.vendor, model.model].filter(Boolean).join(' · ')} · {categories[model.kind]}</div></div>
      {own && <StatusBadge value={own.status} />}
    </div>
    <div className="inspector-tabs" role="tablist" aria-label="Abas do equipamento">
      {tabs.map(item => <button type="button" key={item.id} role="tab" aria-selected={tab === item.id} className={tab === item.id ? 'active' : ''} onClick={() => openTab(item.id)}>{item.label}</button>)}
    </div>
    <div className="inspector-body" role="tabpanel" aria-label={tabs.find(item => item.id === tab)?.label}>
      {(tab === 'overview' || tab === 'ports') && <>
        {panel}
        {port && <PortCard {...props} portId={port.id} telemetry={telemetry} />}
        {tab === 'overview' && <section className="inspector-section device-facts">
          <div className="section-title"><h3>Identificação</h3>{edit && <button type="button" className="link-button" onClick={() => setTab('settings')}><Pencil size={13} />Editar equipamento</button>}</div>
          <dl className="detail-grid">
            <div><dt>Endereço IP</dt><dd className="mono">{device.ip || '—'}</dd></div>
            <div><dt>Endereço MAC</dt><dd className="mono">{device.mac || '—'}</dd></div>
            <div><dt>Fabricante / modelo</dt><dd>{model.vendor} {model.model}</dd></div>
            <div><dt>Categoria</dt><dd>{categories[model.kind]}</dd></div>
            <div><dt>Localização física</dt><dd>{device.location || '—'}</dd></div>
            <div><dt>Monitoramento</dt><dd>{own ? <span className={`inline-status status-${own.status}`}><i className="status-dot" />{statuses[own.status]}</span> : '—'}</dd></div>
            <div><dt>Gerenciamento</dt><dd>{model.managed ? 'Gerenciável' : 'Não gerenciável'}</dd></div>
            <div><dt>Vínculo RMM</dt><dd>{device.rmmId ? rmmDevices.find(item => item.id === device.rmmId)?.name : 'Sem vínculo'}</dd></div>
          </dl>
          {device.notes && <p className="device-notes">{device.notes}</p>}
        </section>}
        {tab === 'ports' && !!model.ports.length && <section className="inspector-section">
          <div className="section-title"><h3>Interfaces <span className="count-label">{model.ports.length}</span></h3></div>
          <div className="interface-table" role="list">
            {model.ports.map(item => {
              const state = telemetry[item.id]
              const wire = state?.wire
              const peer = wire ? topology.devices.find(entry => entry.id === wireAt(wire, device.id).deviceId) : undefined
              return <button type="button" role="listitem" key={item.id} className={`interface-row ${portId === item.id ? 'active' : ''}`} aria-pressed={portId === item.id} onClick={() => selectPort(portId === item.id ? undefined : item.id)}>
                <i className={`legend-dot ${state?.visual ?? 'free'}`} />
                <strong>{item.label}</strong>
                <span>{peer?.name ?? (state?.visual === 'undocumented' ? 'Link ativo · sem registro' : '—')}</span>
                <small className={`link-${state?.link ?? 'unknown'} ${state?.documented ? 'documented' : ''}`}>{state?.link === 'up' ? state.negotiated ?? 'Ativo' : state?.fault ? 'Falha' : state?.link === 'down' && state.documented ? 'Sem link' : state?.documented ? item.type : 'Livre'}</small>
              </button>
            })}
          </div>
        </section>}
        <ConnectionList device={device} model={model} topology={topology} models={models} links={links} portId={portId} edit={edit} selectPort={selectPort} navigate={navigate} editWire={editWire} addWire={() => addWire(portId)} />
      </>}
      {tab === 'monitoring' && <Monitoring {...props} />}
      {tab === 'settings' && <DeviceForm key={JSON.stringify(device)} {...props} />}
    </div>
  </>
}

function ConnectionList({ device, model, topology, models, links, portId, edit, selectPort, navigate, editWire, addWire }: {
  device: Device; model: Model; topology: Topology; models: Map<string, Model>; links: Wire[]; portId?: string; edit: boolean
  selectPort: (id?: string) => void; navigate: (id: string) => void; editWire: (id: string) => void; addWire: () => void
}) {
  return <section className="inspector-section connection-section">
    <div className="section-title"><h3>Conexões <span className="count-label">{links.length}</span></h3>{edit && <button type="button" className="icon-btn quiet" title="Nova conexão" aria-label="Nova conexão" onClick={addWire}><CirclePlus size={17} /></button>}</div>
    {!links.length && <p className="subtle">Nenhuma conexão cadastrada.</p>}
    {links.map(wire => {
      const end = wireAt(wire, device.id)
      const target = topology.devices.find(item => item.id === end.deviceId)
      const label = model.ports.find(item => item.id === end.port)?.label ?? 'Sem porta'
      const peerLabel = target ? models.get(target.modelId)?.ports.find(item => item.id === end.peerPort)?.label : undefined
      return <div key={wire.id} className={`connection-row ${end.port && end.port === portId ? 'active' : ''}`}>
        <button type="button" className={`connection-label origin-${wire.origin}`} title={`${label} · ${origins[wire.origin]}`} onClick={() => end.port ? selectPort(end.port) : editWire(wire.id)}><Cable size={13} />{label}</button>
        <button type="button" className="connection-target" onClick={() => navigate(end.deviceId)} title={`Ir para ${target?.name}`}><span>{target?.name}</span><small>{peerLabel ?? 'porta não identificada'} · {wire.medium}</small></button>
        <OriginTag origin={wire.origin} />
        <button type="button" className="icon-btn quiet" title="Detalhes do cabo" aria-label={`Abrir cabo ${wire.cable || label}`} onClick={() => editWire(wire.id)}><ChevronRight size={15} /></button>
      </div>
    })}
  </section>
}

function PortCard(props: DeviceProps & { portId: string; telemetry: ReturnType<typeof simulatedMonitoring.ports> }) {
  const { device, model, topology, models, portId, telemetry, navigate, selectPort, editWire, edit, health } = props
  const port = model.ports.find(item => item.id === portId)!
  const state = telemetry[port.id]
  const wire = state?.wire
  const end = wire ? wireAt(wire, device.id) : undefined
  const peer = topology.devices.find(item => item.id === end?.deviceId)
  const peerPort = peer && end ? models.get(peer.modelId)?.ports.find(item => item.id === end.peerPort)?.label : undefined
  const index = model.ports.indexOf(port) + 1
  return <section className="selected-port" aria-label={`Porta ${port.label}`}>
    <div className="section-title"><h3><EthernetPort size={16} />{port.label}<small className="port-index">interface #{index}</small></h3><button type="button" className="icon-btn quiet" aria-label="Limpar seleção de porta" onClick={() => selectPort(undefined)}><X size={15} /></button></div>
    <div className="port-detail-meta"><span className={`legend-dot ${state?.visual ?? 'free'}`} />{portVisualLabels[state?.visual ?? 'free']} · {port.type}{port.speed ? ` · até ${port.speed}` : ''}</div>
    {peer && wire ? <>
      <button type="button" className="peer-navigation" onClick={() => navigate(peer.id)} title="Selecionar e centralizar no mapa"><Crosshair size={16} /><span><strong>{peer.name}</strong><small>{peerPort ? `Destino: ${peerPort}` : 'Porta de destino não identificada'}</small></span><ArrowUpRight size={15} /></button>
      <dl className="detail-grid port-detail-grid">
        <div><dt>Equipamento conectado</dt><dd>{peer.name}</dd></div>
        <div><dt>Porta no destino</dt><dd>{peerPort ?? 'Não identificada'}</dd></div>
        <div><dt>IP de destino</dt><dd className="mono">{peer.ip || '—'}</dd></div>
        <div><dt>MAC de destino</dt><dd className="mono">{peer.mac || '—'}</dd></div>
        <div><dt>Tipo de conexão</dt><dd>{wire.medium}</dd></div>
        <div><dt>Velocidade negociada</dt><dd>{state?.negotiated ?? (state?.link === 'unknown' ? 'Indisponível' : '—')}</dd></div>
        <div><dt>Status da conexão</dt><dd><span className={`inline-link link-${state?.link ?? 'unknown'}`}>{linkLabels[state?.link ?? 'unknown']}</span>{health.get(peer.id)?.status === 'offline' ? ' · destino offline' : ''}</dd></div>
        <div><dt>Cabo</dt><dd>{wire.cable || '—'}</dd></div>
        <div className="span-full"><dt>Origem da informação</dt><dd><OriginTag origin={wire.origin} /></dd></div>
      </dl>
      {(wire.notes || port.notes) && <p className="device-notes">{[wire.notes, port.notes].filter(Boolean).join(' · ')}</p>}
      <div className="card-actions"><button type="button" className="button small" onClick={() => editWire(wire.id)}><Cable size={14} />Editar cabo</button></div>
    </> : <>
      <p className="subtle">{state?.visual === 'undocumented'
        ? 'O equipamento informa link ativo nesta porta, mas nenhum cabo foi documentado. Identifique o destino para completar o mapa.'
        : state?.link === 'unknown' ? 'Nenhum cabo documentado. Este equipamento não informa o estado das portas, então a porta pode estar em uso.' : 'Nenhum cabo documentado e sem link detectado.'}</p>
      {port.notes && <p className="device-notes">{port.notes}</p>}
      {edit && <QuickConnect {...props} sourcePort={port.id} />}
    </>}
  </section>
}

/** Criação de conexão pela sidebar: porta de origem → equipamento de destino → porta de destino. */
function QuickConnect({ device, topology, models, saveWire, addWire, sourcePort }: DeviceProps & { sourcePort: string }) {
  const [target, setTarget] = useState('')
  const [targetPort, setTargetPort] = useState('')
  const [medium, setMedium] = useState<LinkType>('Ethernet RJ45')
  const [origin, setOrigin] = useState<Origin>('manual')
  const [error, setError] = useState('')
  const targetModel = models.get(topology.devices.find(item => item.id === target)?.modelId ?? '')
  const busy = (id: string, portKey: string) => topology.wires.some(item => (item.source === id && item.sourcePort === portKey) || (item.target === id && item.targetPort === portKey))
  return <form className="quick-connect" onSubmit={event => {
    event.preventDefault()
    const message = saveWire({ ...wireDefaults, id: makeId(), source: device.id, sourcePort, target, targetPort, medium, origin, cable: `CAB-${String(topology.wires.length + 1).padStart(3, '0')}` })
    setError(message)
  }}>
    <div className="quick-connect-title"><Link2 size={14} />Documentar conexão desta porta</div>
    <div className="form-grid">
      <Field full label="Equipamento de destino"><select aria-label="Equipamento de destino" required value={target} onChange={event => { setTarget(event.target.value); setTargetPort(''); setError('') }}><option value="">Selecione</option>{[...topology.devices].filter(item => item.id !== device.id).sort((a, b) => a.name.localeCompare(b.name)).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
      <Field label="Porta de destino"><select aria-label="Porta de destino" value={targetPort} onChange={event => setTargetPort(event.target.value)} disabled={!target}><option value="">Não identificada</option>{targetModel?.ports.map(item => <option key={item.id} value={item.id} disabled={busy(target, item.id)}>{item.label}{busy(target, item.id) ? ' · em uso' : ''}</option>)}</select></Field>
      <Field label="Tipo"><select aria-label="Tipo de conexão" value={medium} onChange={event => setMedium(event.target.value as LinkType)}>{mediums.map(item => <option key={item}>{item}</option>)}</select></Field>
      <Field full label="Classificação"><select aria-label="Classificação da conexão" value={origin} onChange={event => setOrigin(event.target.value as Origin)}><option value="manual">Confirmada manualmente</option><option value="assumed">Presumida · aguardando confirmação</option><option value="unknown">Não identificada</option></select></Field>
    </div>
    {error && <p className="form-error" role="alert"><CircleAlert size={14} />{error}</p>}
    <div className="card-actions"><button type="button" className="link-button" onClick={() => addWire(sourcePort)}>Mais opções</button><button type="submit" className="button primary small" disabled={!target}><CirclePlus size={14} />Criar conexão</button></div>
  </form>
}

function Sparkline({ values, tone }: { values: number[]; tone: string }) {
  const max = Math.max(...values, 1)
  const points = values.map((value, i) => `${(i / (values.length - 1)) * 100},${28 - (value / max) * 25}`).join(' ')
  return <svg className="sparkline" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
    <polyline points={`0,30 ${points} 100,30`} fill={`color-mix(in srgb, ${tone} 14%, transparent)`} stroke="none" />
    <polyline points={points} fill="none" stroke={tone} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
  </svg>
}

function Monitoring({ device, model, health, notify, setOverride, orgId, topology, edit, saveDevice }: DeviceProps) {
  const [tick, setTick] = useState(() => Math.floor(Date.now() / 3000))
  useEffect(() => {
    const timer = window.setInterval(() => setTick(Math.floor(Date.now() / 3000)), 3000)
    return () => window.clearInterval(timer)
  }, [])
  const own = health.get(device.id)
  const status = own?.status ?? 'unknown'
  const metrics = liveMetrics(device, model, status, tick)
  const rmm = rmmDevices.find(item => item.id === device.rmmId)
  const tone = status === 'offline' ? 'var(--fail)' : status === 'alert' ? 'var(--warning)' : 'var(--ok)'
  const agents = agentsFor(orgId, model.kind)
  const linked = new Set(topology.devices.filter(item => item.id !== device.id).map(item => item.rmmId))
  return <>
    <div className="demo-banner"><FlaskConical size={15} /><span><strong>Dados demonstrativos.</strong> Métricas geradas localmente para ilustrar a integração com o RMM. Nenhuma coleta real é feita.</span></div>
    <section className="inspector-section monitor-section">
      <div className="section-title"><h3><Activity size={15} />Disponibilidade</h3><StatusBadge value={status} /></div>
      <dl className="detail-grid">
        <div><dt>Fonte da coleta</dt><dd>{sourceLabels[own?.source ?? 'none']}</dd></div>
        <div><dt>Última comunicação</dt><dd>{rmm ? rmm.seen : status === 'offline' ? 'há 14 minutos' : own?.source === 'none' ? '—' : 'há poucos segundos'}</dd></div>
        <div><dt>Latência</dt><dd className="mono">{metrics.latency === null ? '—' : `${metrics.latency.toFixed(1)} ms`}</dd></div>
        <div><dt>Perda de pacotes</dt><dd className="mono">{own?.source === 'none' ? '—' : `${metrics.loss}%`}</dd></div>
        <div><dt>Tempo ligado</dt><dd>{rmm?.uptime ?? (own?.source === 'none' ? '—' : metrics.uptime)}</dd></div>
        {metrics.temperature !== null && <div><dt>Temperatura</dt><dd className="mono">{metrics.temperature} °C</dd></div>}
      </dl>
      {own?.source !== 'none' && <div className="spark-wrap"><div className="spark-head"><span>Latência · últimos 90 s</span><b>{metrics.latency === null ? 'sem resposta' : `${metrics.latency.toFixed(1)} ms`}</b></div><Sparkline values={metrics.series} tone={tone} /></div>}
      {own?.source === 'snmp' && status !== 'offline' && <div className="traffic-row"><span>Tráfego agregado</span><b className="mono">↓ {metrics.rx} Mbps</b><b className="mono">↑ {metrics.tx} Mbps</b></div>}
      {own?.source === 'none' && <p className="subtle">Equipamento passivo ou sem endereço IP: o RMM não coleta dados dele. As informações exibidas vêm apenas da documentação.</p>}
      <div className="simulate-row">
        <span>Simulação</span>
        <button type="button" className="button small" onClick={() => { setOverride(status === 'offline' ? undefined : 'offline'); notify(status === 'offline' ? 'Simulação removida' : `${device.name} marcado como offline (simulação)`) }}><Power size={13} />{own?.simulatedOverride && status === 'offline' ? 'Restaurar' : 'Simular queda'}</button>
        <button type="button" className="button small" onClick={() => { setOverride(status === 'alert' ? undefined : 'alert'); notify(status === 'alert' ? 'Simulação removida' : `Alerta simulado em ${device.name}`) }}><CircleAlert size={13} />{own?.simulatedOverride && status === 'alert' ? 'Limpar alerta' : 'Simular alerta'}</button>
      </div>
    </section>
    <section className="inspector-section monitor-section">
      <div className="section-title"><h3><MonitorUp size={15} />Agente RMM</h3>{rmm && <span className="simulation-chip">Vinculado</span>}</div>
      {!rmm ? <div className="empty-state compact">
        <strong>Sem vínculo com o RMM</strong>
        <p>{agents.length ? 'Vincule este equipamento a um dispositivo já monitorado para exibir inventário, métricas e alertas.' : 'Esta categoria não possui agente RMM. O monitoramento é feito por SNMP/ICMP.'}</p>
        {!!agents.length && edit && <select className="inline-select" aria-label="Vincular dispositivo RMM" defaultValue="" onChange={event => {
          const agent = agents.find(item => item.id === event.target.value)
          if (agent) { saveDevice({ ...device, rmmId: agent.id, ip: agent.ip, mac: agent.mac }); notify(`Vinculado a ${agent.name}`) }
        }}><option value="" disabled>Vincular a um dispositivo do RMM…</option>{agents.map(item => <option key={item.id} value={item.id} disabled={linked.has(item.id)}>{item.name} · {item.ip}{linked.has(item.id) ? ' · já vinculado' : ''}</option>)}</select>}
      </div> : <>
        <div className="monitor-host"><span><strong>{rmm.name}</strong><small>{rmm.os}</small></span><StatusBadge value={rmm.status} /></div>
        <dl className="detail-grid">
          <div><dt>Hostname</dt><dd className="mono">{rmm.name.toLowerCase()}</dd></div>
          <div><dt>Última comunicação</dt><dd>{rmm.seen}</dd></div>
          <div><dt>IP</dt><dd className="mono">{rmm.ip}</dd></div>
          <div><dt>MAC</dt><dd className="mono">{rmm.mac}</dd></div>
          <div><dt>Usuário</dt><dd>{rmm.user ?? '—'}</dd></div>
          <div><dt>Número de série</dt><dd className="mono">{rmm.serial}</dd></div>
        </dl>
        <div className="health-metrics">{([['CPU', rmm.status === 'offline' ? 0 : Math.max(1, Math.min(99, rmm.cpu + Math.round(liveMetrics(device, model, status, tick).cpu / 10) - 2))], ['Memória', rmm.memory], ['Armazenamento', rmm.storage]] as const).map(([label, value]) => <div key={label} className={value >= 75 ? 'high' : ''}><span>{label}<b>{rmm.status === 'offline' && label !== 'Armazenamento' ? '—' : `${value}%`}</b></span><div className="meter"><i style={{ width: `${value}%` }} /></div></div>)}</div>
        <h3 className="alerts-title">Alertas ativos <span className="count-label">{rmm.alerts.length}</span></h3>
        {rmm.alerts.length ? <ul className="alert-list">{rmm.alerts.map(alert => <li key={alert}><CircleAlert size={13} />{alert}</li>)}</ul> : <p className="subtle">Nenhum alerta ativo.</p>}
        <div className="monitor-actions">
          <button type="button" className="button" onClick={() => notify(`Abrir gerenciamento de ${rmm.name} · ação demonstrativa`)}><ExternalLink size={15} />Abrir gerenciamento</button>
          <button type="button" className="button" onClick={() => notify(`Inventário de ${rmm.name} · ação demonstrativa`)}><ClipboardList size={15} />Consultar inventário</button>
          <button type="button" className="button" onClick={() => notify(`Acesso remoto a ${rmm.name} · ação demonstrativa`)}><MonitorUp size={15} />Iniciar acesso remoto</button>
        </div>
      </>}
    </section>
  </>
}

function DeviceForm({ device, model, edit, saveDevice, removeDevice, orgId, topology }: DeviceProps) {
  const [draft, setDraft] = useState(device)
  const agents = agentsFor(orgId, model.kind)
  const linked = new Set(topology.devices.filter(item => item.id !== device.id).map(item => item.rmmId))
  const update = <K extends keyof Device>(key: K, value: Device[K]) => setDraft(current => ({ ...current, [key]: value }))
  const submit = (event: FormEvent) => { event.preventDefault(); if (draft.name.trim()) saveDevice({ ...draft, name: draft.name.trim() }) }
  return <form className="inspector-section editor-form" onSubmit={submit}>
    <fieldset disabled={!edit}><legend><Settings2 size={15} />Configurações do equipamento</legend>
      {!edit && <p className="subtle">Ative o modo <strong>Editar</strong> para alterar o cadastro.</p>}
      <Field full label="Nome"><input value={draft.name} required onChange={event => update('name', event.target.value)} /></Field>
      <div className="form-grid">
        <Field label="Endereço IP"><input className="mono" value={draft.ip} onChange={event => update('ip', event.target.value)} /></Field>
        <Field label="Endereço MAC"><input className="mono" value={draft.mac} onChange={event => update('mac', event.target.value)} /></Field>
      </div>
      <Field full label="Localização física"><input value={draft.location} onChange={event => update('location', event.target.value)} /></Field>
      {!!agents.length && <Field full label="Dispositivo do RMM"><select value={draft.rmmId ?? ''} onChange={event => {
        const rmm = agents.find(item => item.id === event.target.value)
        setDraft(current => rmm ? { ...current, rmmId: rmm.id, ip: rmm.ip, mac: rmm.mac } : { ...current, rmmId: undefined })
      }}><option value="">Cadastro manual (sem vínculo)</option>{agents.map(item => <option key={item.id} value={item.id} disabled={linked.has(item.id)}>{item.name}{linked.has(item.id) ? ' · já vinculado' : ''}</option>)}</select></Field>}
      <Field full label="Observações"><textarea rows={3} value={draft.notes} onChange={event => update('notes', event.target.value)} /></Field>
      <div className="model-summary"><span>Modelo</span><strong>{model.vendor} {model.model}</strong><small>{model.ports.length} interfaces · {model.managed ? 'gerenciável' : 'não gerenciável'}</small></div>
      {edit && <div className="form-actions"><button type="button" className="button danger" onClick={removeDevice}><Trash2 size={14} />Remover do mapa</button><button className="button primary" type="submit">Salvar equipamento</button></div>}
    </fieldset>
  </form>
}

export function WireForm({ wire, topology, models, editable, submit, remove }: {
  wire: Wire; topology: Topology; models: Map<string, Model>; editable: boolean
  submit: (wire: Wire) => string; remove?: () => void
}) {
  const [draft, setDraft] = useState(wire)
  const [error, setError] = useState('')
  const update = (patch: Partial<Wire>) => { setDraft(current => ({ ...current, ...patch })); setError('') }
  const getPorts = (id: string) => models.get(topology.devices.find(device => device.id === id)?.modelId ?? '')?.ports ?? []
  const sorted = [...topology.devices].sort((a, b) => a.name.localeCompare(b.name))
  function portOptions(id: string) {
    return <><option value="">Não identificada</option>{getPorts(id).map(port => {
      const busy = topology.wires.some(item => item.id !== wire.id && ((item.source === id && item.sourcePort === port.id) || (item.target === id && item.targetPort === port.id)))
      return <option key={port.id} value={port.id} disabled={busy}>{port.label}{busy ? ' · em uso' : ''}</option>
    })}</>
  }
  return <form className="editor-form wire-form" onSubmit={event => { event.preventDefault(); setError(submit(draft)) }}>
    <fieldset disabled={!editable}>
      <div className="form-grid">
        <Field label="Equipamento de origem"><select aria-label="Equipamento de origem" required value={draft.source} onChange={event => update({ source: event.target.value, sourcePort: '' })}><option value="">Selecione</option>{sorted.filter(item => item.id !== draft.target).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
        <Field label="Porta de origem"><select aria-label="Porta de origem" value={draft.sourcePort} onChange={event => update({ sourcePort: event.target.value })}>{portOptions(draft.source)}</select></Field>
        <Field label="Equipamento de destino"><select aria-label="Equipamento de destino" required value={draft.target} onChange={event => update({ target: event.target.value, targetPort: '' })}><option value="">Selecione</option>{sorted.filter(item => item.id !== draft.source).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
        <Field label="Porta de destino"><select aria-label="Porta de destino" value={draft.targetPort} onChange={event => update({ targetPort: event.target.value })}>{portOptions(draft.target)}</select></Field>
        <Field label="Tipo de conexão"><select aria-label="Tipo de conexão" value={draft.medium} onChange={event => update({ medium: event.target.value as Wire['medium'] })}>{mediums.map(item => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Traçado"><select value={draft.style} onChange={event => update({ style: event.target.value as Wire['style'] })}><option value="ortogonal">Ortogonal</option><option value="curva">Curvo</option><option value="reta">Reto</option></select></Field>
        <Field label="Identificação do cabo"><input placeholder="Ex. CAB-026" value={draft.cable} onChange={event => update({ cable: event.target.value })} /></Field>
        <Field label="Velocidade"><input placeholder="Ex. 1 Gbps" value={draft.speed} onChange={event => update({ speed: event.target.value })} /></Field>
        <Field label="Classificação"><select aria-label="Classificação da conexão" value={draft.origin} onChange={event => update({ origin: event.target.value as Wire['origin'] })}>{Object.entries(origins).map(([id, label]) => <option key={id} value={id}>{label}{id === 'detected' ? ' (simulação)' : ''}</option>)}</select></Field>
        <Field label="Cor do cabo"><div className="color-field"><input type="color" aria-label="Cor do cabo" value={draft.color || '#6189b5'} onChange={event => update({ color: event.target.value })} />{['', '#818cf8', '#4dbdb2', '#cc9955', '#e06c75', '#a282e9'].map(color => <button type="button" key={color || 'auto'} className={`swatch ${draft.color === color ? 'active' : ''}`} style={{ background: color || 'var(--wire)' }} title={color ? color : 'Cor automática pelo tipo'} aria-label={color ? `Cor ${color}` : 'Cor automática'} onClick={() => update({ color })} />)}</div></Field>
        <Field full label="Observações"><textarea rows={2} value={draft.notes} onChange={event => update({ notes: event.target.value })} /></Field>
      </div>
    </fieldset>
    {error && <p className="form-error" role="alert"><CircleHelp size={15} />{error}</p>}
    {editable && <div className="form-actions">{remove && <button type="button" className="button danger" onClick={remove}><Trash2 size={15} />Excluir conexão</button>}<button type="submit" className="button primary">Salvar conexão</button></div>}
  </form>
}

export function WireSummary({ wire, topology, models, navigate }: { wire: Wire; topology: Topology; models: Map<string, Model>; navigate: (id: string) => void }) {
  const ends = [[wire.source, wire.sourcePort], [wire.target, wire.targetPort]] as const
  return <div className="wire-summary">
    {ends.map(([id, portKey], index) => {
      const device = topology.devices.find(item => item.id === id)
      const label = device ? models.get(device.modelId)?.ports.find(item => item.id === portKey)?.label : undefined
      return <button type="button" key={index} className="wire-end" onClick={() => navigate(id)}><small>{index ? 'Destino' : 'Origem'}</small><strong>{device?.name}</strong><span>{label ?? 'porta não identificada'}</span></button>
    })}
    <div className="wire-summary-meta"><OriginTag origin={wire.origin} /><span>{wire.medium}{wire.speed ? ` · ${wire.speed}` : ''}</span></div>
  </div>
}

export function AnnotationForm({ annotation, editable, save, remove }: {
  annotation: Zone | Note; editable: boolean; save: (value: Zone | Note) => void; remove: () => void
}) {
  const [draft, setDraft] = useState(annotation)
  const isZone = 'name' in draft
  return <form className="inspector-section editor-form" onSubmit={event => { event.preventDefault(); save(draft) }}>
    <fieldset disabled={!editable}>
      <Field label={isZone ? 'Nome do agrupamento' : 'Texto'}>{isZone
        ? <input required value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} />
        : <textarea rows={4} required value={draft.text} onChange={event => setDraft({ ...draft, text: event.target.value })} />}</Field>
      <Field label="Cor"><div className="tone-picker">{(['blue', 'teal', 'violet', 'amber', 'rose', 'slate'] as const).map(tone => <button type="button" key={tone} className={`tone-swatch tone-${tone} ${draft.tone === tone ? 'active' : ''}`} aria-label={`Cor ${tone}`} aria-pressed={draft.tone === tone} onClick={() => setDraft({ ...draft, tone })} />)}</div></Field>
      {isZone && <div className="form-grid"><Field label="Largura"><input type="number" min="135" required value={draft.width} onChange={event => setDraft({ ...draft, width: Number(event.target.value) })} /></Field><Field label="Altura"><input type="number" min="90" required value={draft.height} onChange={event => setDraft({ ...draft, height: Number(event.target.value) })} /></Field></div>}
      {isZone && <p className="subtle">Arraste equipamentos para dentro do agrupamento para associá-los. Use as alças nos cantos para redimensionar.</p>}
      {editable && <div className="form-actions"><button type="button" className="button danger" onClick={remove}>Remover</button><button type="submit" className="button primary">Salvar</button></div>}
    </fieldset>
  </form>
}
