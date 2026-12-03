import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Cloud, Crosshair, EthernetPort, FileImage, Link2, Plus, Radar, Trash2, X } from 'lucide-react'
import { EquipmentArt, kindIcons } from './Hardware'
import { Field } from './Inspector'
import { agentsFor, categories, makeId, portTypes, ports, rmmDevices, type Kind, type Model, type Port, type Point, type Topology } from './domain'

export function Modal({ title, subtitle, children, close, wide = false }: { title: string; subtitle?: string; children: ReactNode; close: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} className={`modal ${wide ? 'wide' : ''}`} aria-label={title} onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === event.currentTarget) close() }}>
    <div className="modal-content">
      <header className="modal-header"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button type="button" className="icon-btn quiet" title="Fechar" aria-label="Fechar diálogo" onClick={close}><X size={20} /></button></header>
      {children}
    </div>
  </dialog>
}

const initialModel: Model = { id: '', name: '', vendor: '', model: '', kind: 'generic', managed: true, width: 128, height: 79, ports: [], notes: '' }
export function ModelEditor({ save, close }: { save: (model: Model) => boolean; close: () => void }) {
  const [draft, setDraft] = useState<Model>({ ...initialModel, id: makeId() })
  const [side, setSide] = useState<'front' | 'rear'>('front')
  const [portId, setPortId] = useState('')
  const [error, setError] = useState('')
  const stage = useRef<HTMLDivElement>(null)
  const update = (patch: Partial<Model>) => setDraft(item => ({ ...item, ...patch }))
  const selected = draft.ports.find(item => item.id === portId)
  const patchPort = (id: string, patch: Partial<Port>) => setDraft(item => ({ ...item, ports: item.ports.map(port => port.id === id ? { ...port, ...patch } : port) }))
  function placePort(point?: Point) {
    const port: Port = { id: makeId(), label: `Porta ${draft.ports.length + 1}`, type: 'RJ45', speed: '1 Gbps', side, x: point?.x ?? 50, y: point?.y ?? 53 }
    update({ ports: [...draft.ports, port] })
    setPortId(port.id)
  }
  function resizePorts(count: number) {
    const slots = ports(count)
    const existing = draft.ports.slice(0, count)
    const additional = slots.slice(existing.length).map(item => ({ ...item, id: makeId(), side }))
    update({ ports: [...existing, ...additional] })
    if (selected && !existing.includes(selected)) setPortId('')
  }
  function coordinate(clientX: number, clientY: number) {
    const rect = stage.current?.getBoundingClientRect()
    if (!rect) return { x: 50, y: 50 }
    const percent = (number: number) => Math.round(Math.max(2, Math.min(98, number)) * 10) / 10
    return { x: percent(100 * (clientX - rect.left) / rect.width), y: percent(100 * (clientY - rect.top) / rect.height) }
  }
  function loadImage(key: 'front' | 'rear', file?: File) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) || file.size > 1_000_000) {
      setError('Selecione uma imagem PNG, JPG, WebP ou GIF com até 1 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => { update({ [key]: String(reader.result) }); setError('') }
    reader.onerror = () => setError('O arquivo da imagem não pôde ser lido.')
    reader.readAsDataURL(file)
  }
  return <form className="editor-form modal-form" onSubmit={event => {
    event.preventDefault()
    if (!draft.name.trim() || !draft.vendor.trim() || !draft.model.trim()) {
      setError('Preencha o nome, o fabricante e o modelo.')
      return
    }
    if (draft.ports.some(item => !item.label.trim()) || new Set(draft.ports.map(item => item.label.trim().toLowerCase())).size !== draft.ports.length) {
      setError('Use um nome distinto e preenchido para cada porta.')
      return
    }
    if (!save({ ...draft, name: draft.name.trim(), vendor: draft.vendor.trim(), model: draft.model.trim() })) setError('O armazenamento local está cheio. Reduza o tamanho das imagens.')
  }}>
    <div className="model-editor-grid">
      <div className="editor-form">
        <div className="form-grid">
          <Field full label="Nome na biblioteca"><input required placeholder="Ex. Switch do laboratório" value={draft.name} onChange={event => update({ name: event.target.value })} /></Field>
          <Field label="Fabricante"><input required value={draft.vendor} onChange={event => update({ vendor: event.target.value })} /></Field>
          <Field label="Modelo"><input required value={draft.model} onChange={event => update({ model: event.target.value })} /></Field>
          <Field full label="Categoria"><select value={draft.kind} onChange={event => update({ kind: event.target.value as Kind })}>{Object.entries(categories).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}</select></Field>
          <Field label="Largura visual"><input type="number" min="80" max="350" required value={draft.width} onChange={event => update({ width: Number(event.target.value) })} /></Field>
          <Field label="Altura visual"><input type="number" min="64" max="250" required value={draft.height} onChange={event => update({ height: Number(event.target.value) })} /></Field>
        </div>
        <label className="checkbox-label"><input type="checkbox" checked={draft.managed} onChange={event => update({ managed: event.target.checked })} />Equipamento gerenciável</label>
        <Field label="Observações"><textarea rows={2} value={draft.notes} onChange={event => update({ notes: event.target.value })} /></Field>
        <div className="upload-grid">{(['front', 'rear'] as const).map(item => <label className="upload-tile" key={item}><FileImage size={18} /><span>{draft[item] ? 'Imagem carregada' : item === 'front' ? 'Imagem frontal' : 'Imagem traseira'}</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label={item === 'front' ? 'Imagem frontal' : 'Imagem traseira'} onChange={event => loadImage(item, event.target.files?.[0])} /></label>)}</div>
      </div>
      <section className="port-editor editor-form">
        <div className="section-title"><h3><EthernetPort size={17} />Editor de portas</h3><div className="mini-switch">{(['front', 'rear'] as const).map(item => <button key={item} type="button" className={side === item ? 'active' : ''} onClick={() => { setSide(item); setPortId('') }}>{item === 'front' ? 'Frente' : 'Traseira'}</button>)}</div></div>
        <div className="model-stage equipment-stage">
          <div className="equipment-plate" ref={stage} onDoubleClick={event => { if (!(event.target as HTMLElement).closest('button')) placePort(coordinate(event.clientX, event.clientY)) }}>
            <EquipmentArt model={draft} side={side} />
            {draft.ports.filter(item => (item.side ?? 'front') === side).map(item => <button type="button" key={item.id}
              className={`position-marker ${portId === item.id ? 'active' : ''}`}
              aria-label={`Posicionar ${item.label}`} title={item.label} style={{ left: `${item.x}%`, top: `${item.y}%` }}
              onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); setPortId(item.id) }}
              onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) patchPort(item.id, coordinate(event.clientX, event.clientY)) }}
              onClick={() => setPortId(item.id)}><Crosshair size={14} /></button>)}
          </div>
        </div>
        <p className="subtle port-editor-hint">Dê dois cliques para adicionar um ponto ou arraste os marcadores sobre a imagem.</p>
        <div className="port-editor-controls">
          <Field label="Quantidade de portas"><input type="number" min="0" max="96" value={draft.ports.length} onChange={event => resizePorts(Math.min(96, Math.max(0, Math.trunc(Number(event.target.value)))))} /></Field>
          <button type="button" className="button" onClick={() => placePort()}><Plus size={15} />Adicionar porta</button>
        </div>
        {!!draft.ports.length && <Field label="Selecionar porta"><select value={portId} onChange={event => { setPortId(event.target.value); setSide(draft.ports.find(item => item.id === event.target.value)?.side ?? 'front') }}><option value="">Selecione</option>{draft.ports.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>}
        {selected && <div className="form-grid">
          <Field label="Identificação"><input required value={selected.label} onChange={event => patchPort(selected.id, { label: event.target.value })} /></Field>
          <Field label="Tipo de porta"><select value={selected.type} onChange={event => patchPort(selected.id, { type: event.target.value as Port['type'] })}>{portTypes.map(item => <option key={item}>{item}</option>)}</select></Field>
          <Field label="Velocidade suportada"><input value={selected.speed} onChange={event => patchPort(selected.id, { speed: event.target.value })} /></Field>
          <Field label="Observações da porta"><input value={selected.notes ?? ''} onChange={event => patchPort(selected.id, { notes: event.target.value })} /></Field>
          <button type="button" className="button danger span-full" onClick={() => { update({ ports: draft.ports.filter(item => item.id !== selected.id) }); setPortId('') }}><Trash2 size={14} />Remover porta</button>
        </div>}
      </section>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="form-actions"><button type="button" className="button" onClick={close}>Cancelar</button><button className="button primary" type="submit"><Check size={16} />Salvar modelo</button></div>
  </form>
}

export function AddDeviceForm({ model, orgId, submit, close, linked }: { model: Model; orgId: string; submit: (name: string, rmm?: string) => void; close: () => void; linked: Set<string> }) {
  const [name, setName] = useState(model.name)
  const [rmmId, setRmmId] = useState('')
  return <form className="modal-form editor-form" onSubmit={event => { event.preventDefault(); if (name.trim()) submit(name.trim(), rmmId || undefined) }}>
    <Field label="Origem do equipamento"><select value={rmmId} onChange={event => { const item = rmmDevices.find(entry => entry.id === event.target.value); setRmmId(event.target.value); setName(item?.name ?? model.name) }}>
      <option value="">Criar manualmente</option>{agentsFor(orgId, model.kind).map(item => <option disabled={linked.has(item.id)} key={item.id} value={item.id}>{item.name} · {item.ip}{linked.has(item.id) ? ' · já vinculado' : ''}</option>)}
    </select></Field>
    <Field label="Nome do equipamento"><input value={name} required onChange={event => setName(event.target.value)} /></Field>
    <div className="form-actions"><button className="button" type="button" onClick={close}>Cancelar</button><button className="button primary" type="submit"><Plus size={16} />Adicionar ao mapa</button></div>
  </form>
}

export type Candidate = {
  id: string; name: string; modelId: string; vendor: string; ip: string; mac: string
  confidence: number; rmmId?: string; peerRole: 'switch' | 'router'; evidence: string
}

interface DiscoveryProvider {
  find(orgId: string): Promise<Candidate[]>
}

const discoveryProvider: DiscoveryProvider = {
  async find(orgId) {
    const subnet = orgId === 'atlas' ? 10 : orgId === 'nova' ? 20 : 30
    return [
      { id: 'discovered-ap', name: 'AP Sala de Reuniões', modelId: 'u6', vendor: 'Ubiquiti', ip: `192.168.${subnet}.71`, mac: '02:A4:10:00:00:71', confidence: 94, peerRole: 'switch', evidence: 'LLDP simulado' },
      { id: 'discovered-pc', name: 'Estação Suporte 03', modelId: 'pc', vendor: 'Lenovo', ip: `192.168.${subnet}.72`, mac: '02:A4:10:00:00:72', confidence: 98, rmmId: orgId === 'atlas' ? 'rmm-new' : undefined, peerRole: 'switch', evidence: 'Inventário e DHCP simulados' },
      { id: 'discovered-iot', name: 'Sensor Ambiental', modelId: 'iot', vendor: 'Intelbras', ip: `192.168.${subnet}.73`, mac: '02:A4:10:00:00:73', confidence: 62, peerRole: 'router', evidence: 'ARP simulado' },
    ]
  },
}

export function Discovery({ orgId, topology, models, approve, close }: { orgId: string; topology: Topology; models: Map<string, Model>; approve: (items: Candidate[]) => void; close: () => void }) {
  const [progress, setProgress] = useState(0)
  const [results, setResults] = useState<Candidate[]>([])
  const [selected, setSelected] = useState<string[]>([])
  useEffect(() => {
    const start = performance.now()
    const timer = window.setInterval(() => {
      const value = Math.min(100, Math.round((performance.now() - start) / 19))
      setProgress(value)
      if (value === 100) {
        window.clearInterval(timer)
        void discoveryProvider.find(orgId).then(setResults)
      }
    }, 85)
    return () => window.clearInterval(timer)
  }, [orgId])
  const present = (item: Candidate) => topology.devices.some(device => device.ip === item.ip || device.mac === item.mac)
  return <div className="modal-form discovery-form">
    <div className="discovery-progress"><div className="discovery-progress-icon"><Radar size={23} /></div><div><strong>{progress < 100 ? 'Executando descoberta simulada' : 'Descoberta concluída'}</strong><span>{progress < 100 ? 'Consultando as fontes fictícias da organização' : `${results.length} dispositivos encontrados`}</span></div><b>{progress}%</b><progress aria-label="Progresso da descoberta" max={100} value={progress} /></div>
    {results.length > 0 && <div className="discovery-results">{results.map(item => {
      const model = models.get(item.modelId)
      const Icon = model ? kindIcons[model.kind] : Cloud
      const peer = topology.devices.find(device => models.get(device.modelId)?.kind === item.peerRole)
      const agent = rmmDevices.find(device => device.id === item.rmmId)
      return <label className={`discovery-result ${selected.includes(item.id) ? 'active' : ''}`} key={item.id}>
        <input type="checkbox" checked={selected.includes(item.id)} disabled={present(item)} onChange={event => setSelected(current => event.target.checked ? [...current, item.id] : current.filter(id => id !== item.id))} />
        <span className="discovery-device-icon"><Icon size={20} /></span><span className="discovery-result-main"><strong>{item.name}</strong><small>{item.vendor} · {model ? categories[model.kind] : 'Outro'}</small><small className="mono">{item.ip} · {item.mac}</small></span>
        <span className="discovery-evidence"><strong>{item.confidence}% de confiança</strong><small><Link2 size={13} />{peer?.name ?? 'Conexão a confirmar'} · {item.evidence}</small><small>{present(item) ? 'Já está no mapa' : agent ? `RMM · ${agent.name}` : 'Sem correspondência RMM'}</small></span>
      </label>
    })}</div>}
    <div className="form-actions"><button type="button" className="button" onClick={close}>Fechar</button><button type="button" className="button primary" disabled={!selected.length} onClick={() => approve(results.filter(item => selected.includes(item.id) && !present(item)))}><Plus size={16} />Adicionar selecionados{selected.length ? ` (${selected.length})` : ''}</button></div>
  </div>
}
