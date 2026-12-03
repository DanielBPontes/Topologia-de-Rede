import { useState, type FormEvent, type ReactNode } from 'react'
import { Activity, ArrowUpRight, Cable, ChevronRight, CircleHelp, CirclePlus, ClipboardList, Crosshair, EthernetPort, ExternalLink, Eye, Info, MonitorUp, Pencil, Settings2, Trash2, X } from 'lucide-react'
import { EquipmentArt, kindIcons } from './Hardware'
import { agentsFor, categories, mediums, origins, rmmDevices, statuses, wireAt, type Device, type Model, type Note, type Port, type Topology, type Wire, type Zone } from './domain'

export function Field({ label, children, full = false }: { label: string; children: ReactNode; full?: boolean }) {
  return <label className={`field ${full ? 'span-full' : ''}`}><span>{label}</span>{children}</label>
}

export function StatusBadge({ value }: { value: Device['status'] }) {
  return <span className={`status-badge status-${value}`}><i className="status-dot" />{statuses[value]}</span>
}

export function InspectorHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return <div className="panel-heading inspector-heading"><div><span className="panel-heading-icon"><Info size={16} /></span><strong>{title}</strong></div><button type="button" className="icon-btn quiet" aria-label="Fechar painel de detalhes" title="Fechar painel" onClick={onClose}><X size={17} /></button></div>
}

type DeviceProps = {
  device: Device; model: Model; topology: Topology; models: Map<string, Model>; orgId: string; edit: boolean; portId?: string
  close: () => void; selectPort: (id?: string) => void; navigate: (id: string) => void
  editWire: (id: string) => void; addWire: (port?: string) => void; saveDevice: (device: Device) => void
  notify: (message: string) => void
}
type Tab = 'overview' | 'ports' | 'monitoring' | 'settings'
const tabs: { id: Tab; label: string; icon: typeof Eye }[] = [
  { id: 'overview', label: 'Visão geral', icon: Eye }, { id: 'ports', label: 'Portas', icon: Cable },
  { id: 'monitoring', label: 'RMM', icon: Activity }, { id: 'settings', label: 'Ajustes', icon: Settings2 },
]

export function DeviceInspector(props: DeviceProps) {
  const { device, model, topology, models, edit, close, selectPort, portId, navigate, editWire, addWire, saveDevice, notify } = props
  const [tab, setTab] = useState<Tab>('overview')
  const [side, setSide] = useState<'front' | 'rear'>('front')
  const links = topology.wires.filter(wire => wire.source === device.id || wire.target === device.id)
  const port = model.ports.find(item => item.id === portId)
  const linkFor = (id: string) => links.find(wire => wireAt(wire, device.id).port === id)
  const portState = (item: Port) => device.failedPorts?.includes(item.id) ? 'fault' : linkFor(item.id) ? 'documented' : 'free'
  const portStatus = (item: Port) => portState(item) === 'fault' ? 'Falha simulada' : portState(item) === 'documented' ? 'Conexão documentada' : 'Sem conexão documentada'
  const showPort = (item: Port) => selectPort(item.id === portId ? undefined : item.id)
  const CategoryIcon = kindIcons[model.kind]
  const hasRear = Boolean(model.rear || model.ports.some(item => item.side === 'rear') || ['router', 'switch', 'firewall', 'patch'].includes(model.kind))
  const shownPorts = model.ports.filter(item => (item.side ?? 'front') === side)
  const selectedWire = port ? linkFor(port.id) : undefined
  const end = selectedWire ? wireAt(selectedWire, device.id) : undefined
  const peer = topology.devices.find(item => item.id === end?.deviceId)
  const peerPort = peer && end ? models.get(peer.modelId)?.ports.find(item => item.id === end.peerPort)?.label : undefined

  return <>
    <InspectorHeader title="Detalhes do equipamento" onClose={close} />
    <div className="device-identity">
      <div className={`identity-icon kind-${model.kind}`}><CategoryIcon size={23} strokeWidth={1.7} /></div>
      <div className="device-identity-text"><h2>{device.name}</h2><div>{[model.vendor, model.model].filter(Boolean).join(' · ')}</div></div>
    </div>
    <div className="inspector-tabs" role="tablist" aria-label="Abas do equipamento">
      {tabs.map(item => <button type="button" key={item.id} role="tab" aria-selected={tab === item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}><item.icon size={14} />{item.label}</button>)}
    </div>
    <div className="inspector-body" role="tabpanel" aria-label={tabs.find(item => item.id === tab)?.label}>
      {(tab === 'overview' || tab === 'ports') && <>
        <section className="hardware-section">
          <div className="section-title"><h3>Painel físico</h3>{hasRear && <div className="mini-switch"><button type="button" className={side === 'front' ? 'active' : ''} onClick={() => setSide('front')}>Frente</button><button type="button" className={side === 'rear' ? 'active' : ''} onClick={() => setSide('rear')}>Traseira</button></div>}</div>
          <div className="equipment-stage">
            <div className="equipment-plate">
              <EquipmentArt model={model} side={side} />
              {shownPorts.map(item => <button type="button" key={item.id}
                className={`physical-port ${portState(item)} ${item.id === portId ? 'active' : ''} ${shownPorts.length > 16 ? 'dense' : ''}`}
                title={`${item.label} · ${portStatus(item)}`} aria-label={`${item.label} · ${portStatus(item)}`} aria-pressed={item.id === portId}
                style={{ left: `${item.x}%`, top: `${item.y}%`, width: shownPorts.length > 24 ? '3%' : shownPorts.length > 12 ? '5.4%' : undefined }} onClick={() => showPort(item)}>
                <i />{shownPorts.length <= 12 && <span>{item.label.replace('Porta ', 'P')}</span>}
              </button>)}
            </div>
          </div>
          {!!shownPorts.length && <div className="port-legend"><span><i className="legend-dot documented" />Cadastrada</span><span><i className="legend-dot free" />Sem registro</span><span><i className="legend-dot fault" />Falha</span></div>}
        </section>

        {port && <section className="selected-port">
          <div className="section-title"><h3><EthernetPort size={16} />{port.label}</h3><button type="button" className="icon-btn quiet" aria-label="Limpar seleção de porta" onClick={() => selectPort(undefined)}><X size={15} /></button></div>
          <div className="port-detail-meta">{port.type} · {portStatus(port)}</div>
          {peer && selectedWire ? <>
            <button type="button" className="peer-navigation" onClick={() => navigate(peer.id)}><Crosshair size={16} /><span><strong>{peer.name}</strong><small>{peerPort ?? 'Porta de destino não identificada'}</small></span><ArrowUpRight size={15} /></button>
            <dl className="detail-grid port-detail-grid">
              <div><dt>IP de destino</dt><dd>{peer.ip || '—'}</dd></div><div><dt>MAC de destino</dt><dd>{peer.mac || '—'}</dd></div>
              <div><dt>Tipo de conexão</dt><dd>{selectedWire.medium}</dd></div><div><dt>Velocidade simulada</dt><dd>{selectedWire.speed || '—'}</dd></div>
              <div className="span-full"><dt>Origem da informação</dt><dd>{origins[selectedWire.origin]}</dd></div>
            </dl>
            {(selectedWire.notes || port.notes) && <p className="subtle">{[selectedWire.notes, port.notes].filter(Boolean).join(' · ')}</p>}
            <button type="button" className="button small" onClick={() => editWire(selectedWire.id)}><Cable size={14} />Detalhes do cabo</button>
          </> : <>
            <p className="subtle">{port.notes || 'Nenhum cabo foi documentado para esta porta.'}</p>
            {edit && <button type="button" className="button small" onClick={() => addWire(port.id)}><CirclePlus size={14} />Criar conexão</button>}
          </>}
        </section>}

        {tab === 'overview' && <section className="inspector-section device-facts">
          <div className="section-title"><h3>Identificação</h3><StatusBadge value={device.status} /></div>
          <dl className="detail-grid">
            <div><dt>Endereço IP</dt><dd className="mono">{device.ip || '—'}</dd></div>
            <div><dt>Endereço MAC</dt><dd className="mono">{device.mac || '—'}</dd></div>
            <div><dt>Categoria</dt><dd>{categories[model.kind]}</dd></div>
            <div><dt>Localização</dt><dd>{device.location || '—'}</dd></div>
          </dl>
          {device.notes && <p className="device-notes">{device.notes}</p>}
          <div className="device-facts-footer"><span><i className="tiny-dot" />{model.managed ? 'Gerenciável' : 'Não gerenciável'}</span>{edit && <button type="button" className="link-button" onClick={() => setTab('settings')}><Pencil size={13} />Editar</button>}</div>
        </section>}

        {tab === 'ports' && !!model.ports.length && <section className="inspector-section">
          <div className="section-title"><h3>Interfaces</h3><span className="count-label">{model.ports.length}</span></div>
          <div className="interfaces-grid">{model.ports.map(item => <button type="button" aria-pressed={portId === item.id} key={item.id} title={portStatus(item)} className={portId === item.id ? 'active' : ''} onClick={() => { setSide(item.side ?? 'front'); showPort(item) }}><i className={`legend-dot ${portState(item)}`} />{item.label}</button>)}</div>
        </section>}

        <section className="inspector-section connection-section">
          <div className="section-title"><h3>Conexões <span className="count-label">{links.length}</span></h3>{edit && <button type="button" className="icon-btn quiet" title="Nova conexão" aria-label="Nova conexão" onClick={() => addWire(portId)}><CirclePlus size={17} /></button>}</div>
          {!links.length && <p className="subtle">Nenhuma conexão cadastrada.</p>}
          {links.map(wire => {
            const other = wireAt(wire, device.id)
            const target = topology.devices.find(item => item.id === other.deviceId)
            const label = model.ports.find(item => item.id === other.port)?.label ?? 'Sem porta'
            return <div key={wire.id} className={`connection-row ${selectedWire?.id === wire.id ? 'active' : ''}`}>
              <button type="button" className={`connection-label origin-${wire.origin}`} title={origins[wire.origin]} onClick={() => other.port ? selectPort(other.port) : editWire(wire.id)}><Cable size={13} />{label}</button>
              <button type="button" className="connection-target" onClick={() => navigate(other.deviceId)}><span>{target?.name}</span><small>{wire.origin === 'assumed' ? 'Presumida' : wire.origin === 'unknown' ? 'Não identificada' : wire.origin === 'detected' ? 'Detecção simulada' : 'Confirmada'}</small></button>
              <button type="button" className="icon-btn quiet" title="Abrir cabo" aria-label={`Abrir cabo ${wire.cable || label}`} onClick={() => editWire(wire.id)}><ChevronRight size={15} /></button>
            </div>
          })}
        </section>
      </>}
      {tab === 'monitoring' && <Monitoring device={device} notify={notify} />}
      {tab === 'settings' && <DeviceForm key={JSON.stringify(device)} device={device} edit={edit} save={saveDevice} agents={agentsFor(props.orgId, model.kind)} linked={new Set(topology.devices.filter(item => item.id !== device.id).map(item => item.rmmId))} />}
    </div>
  </>
}

function Monitoring({ device, notify }: { device: Device; notify: DeviceProps['notify'] }) {
  const rmm = rmmDevices.find(item => item.id === device.rmmId)
  return <section className="inspector-section monitor-section">
    <div className="section-title"><h3>Monitoramento RMM</h3><span className="simulation-chip">Simulado</span></div>
    {!rmm ? <div className="empty-state"><Activity size={24} /><strong>Sem vínculo com o RMM</strong><p>Vincule um agente fictício em Ajustes para visualizar as métricas.</p></div> : <>
      <div className="monitor-host"><span>{rmm.name}</span><StatusBadge value={rmm.status} /></div>
      <dl className="detail-grid"><div><dt>Sistema operacional</dt><dd>{rmm.os}</dd></div><div><dt>Última comunicação</dt><dd>{rmm.seen}</dd></div><div><dt>IP do agente</dt><dd>{rmm.ip}</dd></div><div><dt>MAC do agente</dt><dd>{rmm.mac}</dd></div></dl>
      <div className="health-metrics">{([['CPU', rmm.cpu], ['Memória', rmm.memory], ['Armazenamento', rmm.storage]] as const).map(([label, value]) => <div key={label}><span>{label}<b>{value}%</b></span><progress value={value} max={100} /></div>)}</div>
      <h3>Alertas ativos <span className="count-label">{rmm.alerts.length}</span></h3>
      <p className="subtle">{rmm.alerts.join(' · ') || 'Nenhum alerta ativo.'}</p>
      <div className="monitor-actions">
        <button type="button" className="button" onClick={() => notify(`Gerenciamento de ${rmm.name} · ação simulada`)}><ExternalLink size={15} />Gerenciar dispositivo</button>
        <button type="button" className="button" onClick={() => notify(`Inventário de ${rmm.name} · ação simulada`)}><ClipboardList size={15} />Consultar inventário</button>
        <button type="button" className="button" onClick={() => notify(`Acesso remoto a ${rmm.name} · ação simulada`)}><MonitorUp size={15} />Acesso remoto</button>
      </div>
    </>}
  </section>
}

function DeviceForm({ device, edit, save, agents, linked }: { device: Device; edit: boolean; save: DeviceProps['saveDevice']; agents: ReturnType<typeof agentsFor>; linked: Set<string | undefined> }) {
  const [draft, setDraft] = useState(device)
  const update = <K extends keyof Device>(key: K, value: Device[K]) => setDraft(current => ({ ...current, [key]: value }))
  const submit = (event: FormEvent) => { event.preventDefault(); if (draft.name.trim()) save({ ...draft, name: draft.name.trim() }) }
  return <form className="inspector-section editor-form" onSubmit={submit}>
    <fieldset disabled={!edit}><legend>Configurações do equipamento</legend>
      <Field full label="Nome"><input value={draft.name} required onChange={event => update('name', event.target.value)} /></Field>
      <div className="form-grid">
        <Field label="Endereço IP"><input value={draft.ip} onChange={event => update('ip', event.target.value)} /></Field>
        <Field label="Endereço MAC"><input value={draft.mac} onChange={event => update('mac', event.target.value)} /></Field>
      </div>
      <Field full label="Localização"><input value={draft.location} onChange={event => update('location', event.target.value)} /></Field>
      <Field full label="Status"><select value={draft.status} onChange={event => update('status', event.target.value as Device['status'])}>{Object.entries(statuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></Field>
      {!!agents.length && <Field full label="Agente RMM fictício"><select value={draft.rmmId ?? ''} onChange={event => {
        const rmm = agents.find(item => item.id === event.target.value)
        setDraft(current => rmm ? { ...current, rmmId: rmm.id, ip: rmm.ip, mac: rmm.mac, status: rmm.status } : { ...current, rmmId: undefined })
      }}><option value="">Cadastro manual</option>{agents.map(item => <option key={item.id} value={item.id} disabled={linked.has(item.id)}>{item.name}{linked.has(item.id) ? ' · já vinculado' : ''}</option>)}</select></Field>}
      <Field full label="Observações"><textarea rows={4} value={draft.notes} onChange={event => update('notes', event.target.value)} /></Field>
      {edit && <button className="button primary" type="submit">Salvar equipamento</button>}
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
  function portOptions(id: string, label: string) {
    return <><option value="">Não identificada</option>{getPorts(id).map(port => {
      const busy = topology.wires.some(item => item.id !== wire.id && ((item.source === id && item.sourcePort === port.id) || (item.target === id && item.targetPort === port.id)))
      return <option key={port.id} value={port.id} disabled={busy}>{port.label}{busy ? ' · em uso' : ''}</option>
    })}{!getPorts(id).length && <option disabled value="-">{label}</option>}</>
  }
  return <form className="editor-form wire-form" onSubmit={event => { event.preventDefault(); setError(submit(draft)) }}>
    <fieldset disabled={!editable}>
      <div className="form-grid">
        <Field label="Equipamento de origem"><select aria-label="Equipamento de origem" required value={draft.source} onChange={event => update({ source: event.target.value, sourcePort: '' })}><option value="">Selecione</option>{topology.devices.filter(item => item.id !== draft.target).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
        <Field label="Porta de origem"><select aria-label="Porta de origem" value={draft.sourcePort} onChange={event => update({ sourcePort: event.target.value })}>{portOptions(draft.source, 'Sem portas cadastradas')}</select></Field>
        <Field label="Equipamento de destino"><select aria-label="Equipamento de destino" required value={draft.target} onChange={event => update({ target: event.target.value, targetPort: '' })}><option value="">Selecione</option>{topology.devices.filter(item => item.id !== draft.source).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
        <Field label="Porta de destino"><select aria-label="Porta de destino" value={draft.targetPort} onChange={event => update({ targetPort: event.target.value })}>{portOptions(draft.target, 'Sem portas cadastradas')}</select></Field>
        <Field label="Tipo"><select value={draft.medium} onChange={event => update({ medium: event.target.value as Wire['medium'] })}>{mediums.map(item => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Traçado"><select value={draft.style} onChange={event => update({ style: event.target.value as Wire['style'] })}><option value="ortogonal">Ortogonal</option><option value="curva">Curvo</option><option value="reta">Reto</option></select></Field>
        <Field label="Identificação do cabo"><input placeholder="Ex. CAB-026" value={draft.cable} onChange={event => update({ cable: event.target.value })} /></Field>
        <Field label="Velocidade"><input placeholder="Ex. 1 Gbps" value={draft.speed} onChange={event => update({ speed: event.target.value })} /></Field>
        <Field label="Origem da informação"><select value={draft.origin} onChange={event => update({ origin: event.target.value as Wire['origin'] })}>{Object.entries(origins).map(([id, label]) => <option key={id} value={id}>{label}{id === 'detected' ? ' (simulação)' : ''}</option>)}</select></Field>
        <Field label="Cor do cabo"><input type="color" value={draft.color || '#607da8'} onChange={event => update({ color: event.target.value })} /></Field>
        <Field full label="Observações"><textarea rows={2} value={draft.notes} onChange={event => update({ notes: event.target.value })} /></Field>
      </div>
    </fieldset>
    {error && <p className="form-error" role="alert"><CircleHelp size={15} />{error}</p>}
    {editable && <div className="form-actions">{remove && <button type="button" className="button danger" onClick={remove}><Trash2 size={15} />Excluir conexão</button>}<button type="submit" className="button primary">Salvar conexão</button></div>}
  </form>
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
      <Field label="Cor"><select value={draft.tone} onChange={event => setDraft({ ...draft, tone: event.target.value })}><option value="blue">Azul</option><option value="teal">Verde</option><option value="violet">Violeta</option><option value="amber">Âmbar</option></select></Field>
      {isZone && <div className="form-grid"><Field label="Largura"><input type="number" min="135" required value={draft.width} onChange={event => setDraft({ ...draft, width: Number(event.target.value) })} /></Field><Field label="Altura"><input type="number" min="90" required value={draft.height} onChange={event => setDraft({ ...draft, height: Number(event.target.value) })} /></Field></div>}
      {editable && <div className="form-actions"><button type="button" className="button danger" onClick={remove}>Remover</button><button type="submit" className="button primary">Salvar</button></div>}
    </fieldset>
  </form>
}
