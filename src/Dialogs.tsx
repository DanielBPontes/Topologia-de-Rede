import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, CircleCheck, Crosshair, EthernetPort, FileImage, Link2, Loader2, MonitorUp, PenLine, Plus, Radar, Search, Trash2, X } from 'lucide-react'
import { EquipmentArt, kindIcons } from './Hardware'
import { Field, StatusBadge } from './Inspector'
import { agentsFor, categories, fold, makeId, portTypes, ports, type Kind, type Model, type Port, type Point, type Topology } from './domain'
import { correlate, discoverySources, sourceInfo, type Candidate, type Observation } from './integrations'

export type { Candidate }

export function Modal({ title, subtitle, children, close, wide = false }: { title: string; subtitle?: string; children: ReactNode; close: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} className={`modal ${wide ? 'wide' : ''}`} aria-label={title} onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === event.currentTarget) close() }}>
    <div className="modal-content">
      <header className="modal-header"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button type="button" className="icon-btn quiet" title="Fechar" aria-label="Fechar diálogo" onClick={close}><X size={20} /></button></header>
      {children}
    </div>
  </dialog>
}

/* ------------------------- modelos personalizados ------------------------- */
const initialModel: Model = { id: '', name: '', vendor: '', model: '', kind: 'switch', managed: true, width: 128, height: 79, ports: [], notes: '', layout: 'manual' }
export function ModelEditor({ save, close }: { save: (model: Model) => boolean; close: () => void }) {
  const [draft, setDraft] = useState<Model>(() => ({ ...initialModel, id: `custom-${makeId()}`, ports: ports(8).map(item => ({ ...item, id: makeId(), side: 'front' })) }))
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
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'].includes(file.type) || file.size > 1_000_000) {
      setError('Selecione uma imagem PNG, JPG, WebP, SVG ou GIF com até 1 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => { update({ [key]: String(reader.result) }); setError('') }
    reader.onerror = () => setError('O arquivo da imagem não pôde ser lido.')
    reader.readAsDataURL(file)
  }
  const shown = draft.ports.filter(item => (item.side ?? 'front') === side)
  return <form className="editor-form modal-form" onSubmit={event => {
    event.preventDefault()
    if (!draft.name.trim() || !draft.vendor.trim() || !draft.model.trim()) { setError('Preencha o nome, o fabricante e o modelo.'); return }
    if (draft.ports.some(item => !item.label.trim()) || new Set(draft.ports.map(item => item.label.trim().toLowerCase())).size !== draft.ports.length) {
      setError('Use uma identificação distinta e preenchida para cada porta.')
      return
    }
    if (!save({ ...draft, name: draft.name.trim(), vendor: draft.vendor.trim(), model: draft.model.trim(), layout: 'manual' })) setError('O armazenamento local está cheio. Reduza o tamanho das imagens.')
  }}>
    <div className="model-editor-grid">
      <div className="editor-form">
        <div className="form-grid">
          <Field full label="Nome na biblioteca"><input required placeholder="Ex. Switch do laboratório" value={draft.name} onChange={event => update({ name: event.target.value })} /></Field>
          <Field label="Fabricante"><input required placeholder="Ex. Intelbras" value={draft.vendor} onChange={event => update({ vendor: event.target.value })} /></Field>
          <Field label="Modelo"><input required placeholder="Ex. S1108G" value={draft.model} onChange={event => update({ model: event.target.value })} /></Field>
          <Field full label="Categoria"><select value={draft.kind} onChange={event => update({ kind: event.target.value as Kind })}>{Object.entries(categories).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}</select></Field>
          <Field label="Largura no mapa (px)"><input type="number" min="80" max="350" required value={draft.width} onChange={event => update({ width: Number(event.target.value) })} /></Field>
          <Field label="Altura no mapa (px)"><input type="number" min="64" max="250" required value={draft.height} onChange={event => update({ height: Number(event.target.value) })} /></Field>
        </div>
        <div className="segmented" role="radiogroup" aria-label="Gerenciamento">
          <button type="button" role="radio" aria-checked={draft.managed} className={draft.managed ? 'active' : ''} onClick={() => update({ managed: true })}>Gerenciável</button>
          <button type="button" role="radio" aria-checked={!draft.managed} className={!draft.managed ? 'active' : ''} onClick={() => update({ managed: false })}>Não gerenciável</button>
        </div>
        <Field label="Observações"><textarea rows={2} value={draft.notes} onChange={event => update({ notes: event.target.value })} /></Field>
        <div className="upload-grid">{(['front', 'rear'] as const).map(item => <label className={`upload-tile ${draft[item] ? 'loaded' : ''}`} key={item}>{draft[item] ? <img src={draft[item]} alt="" /> : <FileImage size={18} />}<span>{draft[item] ? 'Imagem carregada · trocar' : item === 'front' ? 'Imagem frontal' : 'Imagem traseira'}</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" aria-label={item === 'front' ? 'Imagem frontal' : 'Imagem traseira'} onChange={event => loadImage(item, event.target.files?.[0])} /></label>)}</div>
        <p className="subtle">As imagens ficam no navegador. Sem imagem, o painel usa a ilustração da categoria.</p>
      </div>
      <section className="port-editor editor-form">
        <div className="section-title"><h3><EthernetPort size={17} />Editor de portas</h3><div className="mini-switch">{(['front', 'rear'] as const).map(item => <button key={item} type="button" className={side === item ? 'active' : ''} onClick={() => { setSide(item); setPortId('') }}>{item === 'front' ? 'Frente' : 'Traseira'}</button>)}</div></div>
        <div className="model-stage">
          <div className="equipment-plate" ref={stage} onDoubleClick={event => { if (!(event.target as HTMLElement).closest('button')) placePort(coordinate(event.clientX, event.clientY)) }}>
            <EquipmentArt model={draft} side={side} />
            {shown.map(item => <button type="button" key={item.id}
              className={`position-marker ${portId === item.id ? 'active' : ''}`}
              aria-label={`Posicionar ${item.label}`} title={`${item.label} · ${item.x}% × ${item.y}%`} style={{ left: `${item.x}%`, top: `${item.y}%` }}
              onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); setPortId(item.id) }}
              onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) patchPort(item.id, coordinate(event.clientX, event.clientY)) }}
              onClick={() => setPortId(item.id)}><span>{draft.ports.indexOf(item) + 1}</span></button>)}
          </div>
        </div>
        <p className="subtle port-editor-hint">Dê dois cliques na imagem para criar um ponto e arraste os marcadores. As posições são relativas (%), preservadas em qualquer tamanho.</p>
        <div className="port-editor-controls">
          <Field label="Quantidade de portas"><input type="number" min="0" max="96" value={draft.ports.length} onChange={event => resizePorts(Math.min(96, Math.max(0, Math.trunc(Number(event.target.value)))))} /></Field>
          <button type="button" className="button" onClick={() => placePort()}><Plus size={15} />Adicionar porta</button>
        </div>
        {!!draft.ports.length && <div className="port-chips">{draft.ports.map((item, index) => <button type="button" key={item.id} className={portId === item.id ? 'active' : ''} onClick={() => { setPortId(item.id); setSide(item.side ?? 'front') }} title={item.label}>{index + 1}</button>)}</div>}
        {selected && <div className="form-grid port-props">
          <Field label="Identificação"><input required value={selected.label} onChange={event => patchPort(selected.id, { label: event.target.value })} /></Field>
          <Field label="Tipo de porta"><select value={selected.type} onChange={event => patchPort(selected.id, { type: event.target.value as Port['type'] })}>{portTypes.map(item => <option key={item}>{item}</option>)}</select></Field>
          <Field label="Velocidade suportada"><input value={selected.speed} onChange={event => patchPort(selected.id, { speed: event.target.value })} /></Field>
          <Field label="Lado"><select value={selected.side ?? 'front'} onChange={event => { patchPort(selected.id, { side: event.target.value as Port['side'] }); setSide(event.target.value as 'front' | 'rear') }}><option value="front">Frente</option><option value="rear">Traseira</option></select></Field>
          <Field full label="Observações da porta"><input value={selected.notes ?? ''} onChange={event => patchPort(selected.id, { notes: event.target.value })} /></Field>
          <button type="button" className="button danger span-full" onClick={() => { update({ ports: draft.ports.filter(item => item.id !== selected.id) }); setPortId('') }}><Trash2 size={14} />Remover porta</button>
        </div>}
      </section>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="form-actions"><button type="button" className="button" onClick={close}>Cancelar</button><button className="button primary" type="submit"><Check size={16} />Salvar modelo</button></div>
  </form>
}

/* ---------------------- inclusão com vínculo ao RMM ---------------------- */
export function AddDeviceForm({ model, orgId, submit, close, linked }: { model: Model; orgId: string; submit: (name: string, rmm?: string) => void; close: () => void; linked: Set<string> }) {
  const agents = agentsFor(orgId, model.kind)
  const [mode, setMode] = useState<'manual' | 'rmm'>(agents.some(item => !linked.has(item.id)) ? 'rmm' : 'manual')
  const [name, setName] = useState(model.name)
  const [rmmId, setRmmId] = useState(agents.find(item => !linked.has(item.id))?.id ?? '')
  const [query, setQuery] = useState('')
  const shown = agents.filter(item => fold(`${item.name} ${item.ip} ${item.os} ${item.user ?? ''}`).includes(fold(query)))
  return <form className="modal-form editor-form" onSubmit={event => {
    event.preventDefault()
    if (mode === 'rmm') { const agent = agents.find(item => item.id === rmmId); if (agent) submit(agent.name, agent.id) }
    else if (name.trim()) submit(name.trim())
  }}>
    <div className="choice-grid" role="radiogroup" aria-label="Origem do equipamento">
      <button type="button" role="radio" aria-checked={mode === 'rmm'} className={`choice ${mode === 'rmm' ? 'active' : ''}`} onClick={() => setMode('rmm')} disabled={!agents.length}><MonitorUp size={18} /><strong>Vincular ao RMM</strong><small>Usar um dispositivo já monitorado</small></button>
      <button type="button" role="radio" aria-checked={mode === 'manual'} className={`choice ${mode === 'manual' ? 'active' : ''}`} onClick={() => setMode('manual')}><PenLine size={18} /><strong>Criar manualmente</strong><small>Cadastro somente na documentação</small></button>
    </div>
    {mode === 'rmm' ? <>
      <div className="library-search modal-search"><Search size={15} /><input type="search" aria-label="Buscar no RMM" placeholder="Buscar hostname, IP ou usuário" value={query} onChange={event => setQuery(event.target.value)} /></div>
      <div className="agent-list" role="listbox" aria-label="Dispositivos do RMM">
        {shown.map(item => {
          const used = linked.has(item.id)
          return <button type="button" role="option" aria-selected={rmmId === item.id} key={item.id} disabled={used} className={`agent-row ${rmmId === item.id ? 'active' : ''}`} onClick={() => setRmmId(item.id)}>
            <span className="agent-main"><strong>{item.name}</strong><small>{item.os} · {item.user ?? 'sem usuário'}</small></span>
            <span className="agent-net mono"><small>{item.ip}</small><small>{item.mac}</small></span>
            {used ? <span className="count-label">já no mapa</span> : <StatusBadge value={item.status} />}
          </button>
        })}
        {!shown.length && <p className="subtle">Nenhum dispositivo encontrado no RMM.</p>}
      </div>
      <p className="subtle">IP, MAC, status e métricas passam a vir do RMM (simulado).</p>
    </> : <Field label="Nome do equipamento"><input value={name} required onChange={event => setName(event.target.value)} autoFocus /></Field>}
    <div className="form-actions"><button className="button" type="button" onClick={close}>Cancelar</button><button className="button primary" type="submit" disabled={mode === 'rmm' && !rmmId}><Plus size={16} />Adicionar ao mapa</button></div>
  </form>
}

/* ----------------------------- descoberta ----------------------------- */
export function Discovery({ orgId, topology, models, approve, close }: { orgId: string; topology: Topology; models: Map<string, Model>; approve: (items: Candidate[]) => void; close: () => void }) {
  const [step, setStep] = useState(0)
  const [observations, setObservations] = useState<Observation[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const done = step >= discoverySources.length
  useEffect(() => {
    if (done) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      void discoverySources[step].collect(orgId, topology).then(items => {
        if (cancelled) return
        setObservations(current => [...current, ...items])
        setStep(value => value + 1)
      })
    }, 380)
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [step, done, orgId, topology])
  const candidates = useMemo(() => correlate(orgId, observations, topology, models), [orgId, observations, topology, models])
  useEffect(() => { if (done) setSelected(candidates.filter(item => !item.existing && item.confidence >= 60).map(item => item.id)) }, [done, candidates])
  const progress = Math.round((step / discoverySources.length) * 100)
  const fresh = candidates.filter(item => !item.existing)
  return <div className="modal-form discovery-form">
    <div className="discovery-progress">
      <div className="discovery-progress-icon">{done ? <CircleCheck size={21} /> : <Radar size={21} className="spin-slow" />}</div>
      <div><strong>{done ? 'Descoberta concluída' : `Consultando ${sourceInfo[discoverySources[step].kind].label}…`}</strong><span>{done ? `${fresh.length} novos · ${candidates.length - fresh.length} já documentados · simulação, nenhum pacote enviado` : sourceInfo[discoverySources[step].kind].detail}</span></div>
      <b>{progress}%</b>
      <progress aria-label="Progresso da descoberta" max={100} value={progress} />
      <div className="source-steps">{discoverySources.map((source, index) => <span key={source.kind} className={index < step ? 'done' : index === step ? 'running' : ''}>{index < step ? <Check size={11} /> : index === step ? <Loader2 size={11} className="spin" /> : <i />}{sourceInfo[source.kind].label}</span>)}</div>
    </div>
    {candidates.length > 0 && <div className="discovery-table" role="table" aria-label="Dispositivos encontrados">
      <div className="discovery-row head" role="row"><span /><span role="columnheader">Dispositivo</span><span role="columnheader">Endereços</span><span role="columnheader">Fabricante / categoria</span><span role="columnheader">Possível conexão</span><span role="columnheader">Confiança</span></div>
      {candidates.map(item => {
        const Icon = kindIcons[item.kind]
        const peer = topology.devices.find(device => device.id === item.link?.device)
        const peerPort = peer ? models.get(peer.modelId)?.ports.find(port => port.id === item.link?.port)?.label : undefined
        const existing = topology.devices.find(device => device.id === item.existing)
        const checked = selected.includes(item.id)
        return <label className={`discovery-row ${checked ? 'active' : ''} ${existing ? 'existing' : ''}`} role="row" key={item.id}>
          <input type="checkbox" checked={checked} disabled={Boolean(existing)} aria-label={`Selecionar ${item.name}`} onChange={event => setSelected(current => event.target.checked ? [...current, item.id] : current.filter(id => id !== item.id))} />
          <span className="discovery-device"><span className="discovery-device-icon"><Icon size={17} /></span><span><strong>{item.name}</strong><small>{existing ? `Já documentado como ${existing.name}` : item.rmmId ? <><MonitorUp size={11} /> Corresponde a um dispositivo do RMM</> : 'Sem correspondência no RMM'}</small></span></span>
          <span className="mono discovery-addr"><small>{item.ip}</small><small>{item.mac}</small></span>
          <span className="discovery-cat"><small>{item.vendor}</small><small>{categories[item.kind]} provável</small></span>
          <span className="discovery-link">{peer ? <><Link2 size={12} /><small><strong>{peer.name}</strong>{peerPort ? ` · ${peerPort}` : ''}<br />via {sourceInfo[item.link!.via].label}</small></> : <small>—</small>}</span>
          <span className="confidence" title={`Evidências: ${item.evidence.map(source => sourceInfo[source].label).join(', ')}`}><span className={`confidence-bar ${item.confidence >= 80 ? 'high' : item.confidence >= 60 ? 'mid' : 'low'}`}><i style={{ width: `${item.confidence}%` }} /></span><small>{item.confidence}% · {item.evidence.length} fontes</small></span>
        </label>
      })}
    </div>}
    <p className="subtle discovery-note"><Crosshair size={13} /><span>Dispositivos aprovados entram no agrupamento <strong>Descobertos</strong>. Conexões sugeridas são marcadas como <strong>presumidas</strong> até a confirmação.</span></p>
    <div className="form-actions"><button type="button" className="button" onClick={close}>Fechar</button><button type="button" className="button primary" disabled={!selected.length || !done} onClick={() => approve(candidates.filter(item => selected.includes(item.id) && !item.existing))}><Plus size={16} />Adicionar selecionados{selected.length ? ` (${selected.length})` : ''}</button></div>
  </div>
}
