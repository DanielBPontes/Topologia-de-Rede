import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type DragEvent, type MouseEvent as ReactMouseEvent } from 'react'
import { Background, BackgroundVariant, ConnectionMode, MiniMap, ReactFlow, ReactFlowProvider, SelectionMode, applyNodeChanges, useReactFlow, type Connection, type NodeChange, type OnNodeDrag } from '@xyflow/react'
import { Activity, Building2, Cable, Check, ChevronDown, ChevronRight, CircleHelp, Copy, Download, Eye, Focus, Layers3, Maximize, Minus, Moon, MousePointer2, Network, PanelLeftOpen, Plus, Radar, Redo2, RotateCcw, Save, Settings2, Spline, StickyNote, Sun, Trash2, Undo2, X } from 'lucide-react'
import { Library } from './Library'
import { AddDeviceForm, Discovery, Modal, ModelEditor, type Candidate } from './Dialogs'
import { AnnotationForm, DeviceInspector, InspectorHeader, WireForm } from './Inspector'
import { edgeTypes, graphEdges, graphNodes, miniColor, nodeTypes, type StudioNode } from './Graph'
import { absolutePlacement, builtInModels, demoTopology, makeId, orgs, readLocal, rmmDevices, validateWire, wireAt, wireDefaults, writeLocal, type Device, type Model, type Note, type Placement, type Point, type Topology, type Wire, type Zone } from './domain'

type Selection = { type: 'device' | 'wire' | 'zone' | 'note'; id: string }
type Dialog = { type: 'model' | 'discovery' | 'reset' | 'help' } | { type: 'wire'; wire: Wire } | { type: 'device'; model: Model; point: Point }
type Context = { x: number; y: number; id?: string; point: Point; wire?: string }
type History = { before: Topology[]; present: Topology; after: Topology[] }
type Action = { type: 'undo' | 'redo' } | { type: 'change'; run: (state: Topology) => Topology }

function historyReducer(state: History, action: Action): History {
  if (action.type === 'change') {
    const present = action.run(state.present)
    return present === state.present ? state : { before: [...state.before.slice(-39), state.present], present, after: [] }
  }
  if (action.type === 'undo' && state.before.length) return { before: state.before.slice(0, -1), present: state.before.at(-1)!, after: [state.present, ...state.after] }
  if (action.type === 'redo' && state.after.length) return { before: [...state.before, state.present], present: state.after[0], after: state.after.slice(1) }
  return state
}

export default function Studio() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => readLocal('theme', () => 'dark'))
  const [org, setOrg] = useState(() => orgs.find(item => item.id === readLocal('active-org', () => 'atlas')) ?? orgs[0])
  const [custom, setCustom] = useState<Model[]>(() => readLocal('models', () => []))
  const models = useMemo(() => [...builtInModels, ...custom], [custom])
  const modelMap = useMemo(() => new Map(models.map(model => [model.id, model])), [models])
  function addModel(model: Model) {
    const next = [...custom, model]
    if (!writeLocal('models', next)) return false
    setCustom(next)
    return true
  }
  useEffect(() => { document.documentElement.dataset.theme = theme; writeLocal('theme', theme) }, [theme])
  return <ReactFlowProvider key={org.id}><Workspace org={org} models={models} modelMap={modelMap} addModel={addModel} theme={theme}
    toggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
    selectOrg={id => { const next = orgs.find(item => item.id === id); if (next) { writeLocal('active-org', id); setOrg(next) } }} /></ReactFlowProvider>
}

function Workspace({ org, models, modelMap, theme, addModel, selectOrg, toggleTheme }: {
  org: typeof orgs[number]; models: Model[]; modelMap: Map<string, Model>; theme: 'dark' | 'light'
  addModel: (model: Model) => boolean; selectOrg: (id: string) => void; toggleTheme: () => void
}) {
  const [history, dispatch] = useReducer(historyReducer, org.id, id => ({ before: [], present: readLocal(`graph.${id}`, () => demoTopology(id)), after: [] }))
  const topology = history.present
  const change = useCallback((run: (state: Topology) => Topology) => dispatch({ type: 'change', run }), [])
  const [edit, setEdit] = useState(true)
  const [selection, setSelection] = useState<Selection | undefined>(() => topology.devices.some(item => item.id === 'gateway') ? { type: 'device', id: 'gateway' } : undefined)
  const [port, setPort] = useState<string>()
  const [library, setLibrary] = useState(true)
  const [inspectorWidth, setInspectorWidth] = useState(() => readLocal('inspector-width', () => 350))
  const [map, setMap] = useState(() => readLocal(`minimap.${org.id}`, () => true))
  const [labels, setLabels] = useState(() => readLocal(`labels.${org.id}`, () => false))
  const [dialog, setDialog] = useState<Dialog>()
  const [context, setContext] = useState<Context>()
  const [more, setMore] = useState(false)
  const [orgMenu, setOrgMenu] = useState(false)
  const [zoom, setZoom] = useState(100)
  const [toast, setToast] = useState('')
  const [stored, setStored] = useState(true)
  const [full, setFull] = useState(false)
  const [selectedEdges, setSelectedEdges] = useState<string[]>([])
  const [nodes, setNodes] = useState(() => graphNodes(topology, modelMap, selection?.id))
  const selectedIds = nodes.filter(node => node.selected).map(node => node.id)
  const [showLegend, setShowLegend] = useState(() => readLocal(`legend.${org.id}`, () => true))
  const canvas = useRef<HTMLDivElement>(null)
  const workspace = useRef<HTMLDivElement>(null)
  const dialogRef = useRef(dialog)
  dialogRef.current = dialog
  const toastTimeout = useRef<number>(0)
  const fitTimeout = useRef<number>(0)
  const flow = useReactFlow<StudioNode>()
  const notify = useCallback((message: string) => {
    setToast(message)
    window.clearTimeout(toastTimeout.current)
    toastTimeout.current = window.setTimeout(() => setToast(''), 3300)
  }, [])
  useEffect(() => () => { window.clearTimeout(toastTimeout.current); window.clearTimeout(fitTimeout.current) }, [])
  const inspectedId = selection?.type === 'device' ? selection.id : undefined
  const device = topology.devices.find(item => item.id === inspectedId)
  const deviceModel = device && modelMap.get(device.modelId)
  const chosenWire = selection?.type === 'wire' ? topology.wires.find(item => item.id === selection.id) : undefined
  const annotation = selection?.type === 'zone' ? topology.zones.find(item => item.id === selection.id)
    : selection?.type === 'note' ? topology.notes.find(item => item.id === selection.id) : undefined
  const selectedPortWire = inspectedId && port ? topology.wires.find(wire => (wire.source === inspectedId || wire.target === inspectedId) && wireAt(wire, inspectedId).port === port) : undefined
  const edges = useMemo(() => graphEdges(topology, modelMap, chosenWire?.id ?? selectedPortWire?.id, labels).map(edge => selectedEdges.includes(edge.id) ? { ...edge, selected: true } : edge), [topology, modelMap, chosenWire?.id, selectedPortWire?.id, labels, selectedEdges])

  useEffect(() => {
    setNodes(previous => {
      const selected = new Set(previous.filter(node => node.selected).map(node => node.id))
      return graphNodes(topology, modelMap, inspectedId).map(node => selected.has(node.id) ? { ...node, selected: true } : node)
    })
  }, [topology, modelMap, inspectedId])
  useEffect(() => { setStored(writeLocal(`graph.${org.id}`, topology)) }, [org.id, topology])
  useEffect(() => {
    writeLocal(`minimap.${org.id}`, map)
    writeLocal(`labels.${org.id}`, labels)
    writeLocal(`legend.${org.id}`, showLegend)
  }, [org.id, map, labels, showLegend])
  useEffect(() => {
    function fullscreenChange() { setFull(Boolean(document.fullscreenElement)) }
    document.addEventListener('fullscreenchange', fullscreenChange)
    return () => document.removeEventListener('fullscreenchange', fullscreenChange)
  }, [])
  function fit(duration = 330) { void flow.fitView({ padding: 0.11, duration, maxZoom: 1.08, minZoom: 0.15 }) }
  function laterFit(duration = 330) {
    window.clearTimeout(fitTimeout.current)
    fitTimeout.current = window.setTimeout(() => fit(duration), 100)
  }
  function inspect(type: Selection['type'], id: string) {
    if (type !== selection?.type || id !== selection?.id) setPort(undefined)
    setSelection({ id, type })
  }
  function clearCanvasSelection() {
    setNodes(previous => previous.map(node => node.selected ? { ...node, selected: false } : node))
    setSelectedEdges([])
  }
  function navigate(id: string) {
    clearCanvasSelection()
    inspect('device', id)
    const node = flow.getInternalNode(id)
    if (!node) return
    const point = node.internals.positionAbsolute
    void flow.setCenter(point.x + (node.measured.width ?? 128) / 2, point.y + (node.measured.height ?? 79) / 2, { zoom: Math.max(0.77, flow.getZoom()), duration: 470 })
  }
  function screenPoint(x?: number, y?: number) {
    const frame = canvas.current?.getBoundingClientRect()
    return flow.screenToFlowPosition({ x: x ?? (frame ? frame.left + frame.width / 2 : 550), y: y ?? (frame ? frame.top + frame.height / 2 : 400) })
  }
  function areaPlacement(state: Topology, point: Point): Placement {
    const group = state.zones.find(zone => {
      const position = state.layout[zone.id]
      return point.x >= position.x && point.x < position.x + zone.width && point.y >= position.y && point.y < position.y + zone.height
    })
    if (!group) return point
    const position = state.layout[group.id]
    return { x: point.x - position.x, y: point.y - position.y, group: group.id }
  }
  function addDevice(model: Model, point: Point, name = model.name, rmmId?: string) {
    const id = makeId()
    const rmm = rmmDevices.find(item => item.id === rmmId)
    change(state => {
      const placement = areaPlacement(state, point)
      const zone = state.zones.find(item => item.id === placement.group)
      const value: Device = { id, modelId: model.id, name, ip: rmm?.ip ?? '', mac: rmm?.mac ?? '', location: zone?.name ?? '', status: rmm?.status ?? 'unknown', notes: model.notes ?? '', rmmId: rmm?.id }
      return { ...state, devices: [...state.devices, value], layout: { ...state.layout, [id]: placement } }
    })
    clearCanvasSelection()
    inspect('device', id)
    setDialog(undefined)
    notify(`${name} adicionado ao mapa`)
  }
  function addModelAt(model: Model, point: Point) {
    if (!edit) return
    const position = { x: Math.round(point.x - model.width / 2), y: Math.round(point.y - model.height / 2) }
    if (['pc', 'server', 'laptop'].includes(model.kind)) setDialog({ type: 'device', model, point: position })
    else addDevice(model, position)
  }
  function addAnnotation(type: 'zone' | 'note', point = screenPoint()) {
    if (!edit) return
    const id = makeId()
    change(state => ({
      ...state, layout: { ...state.layout, [id]: point },
      zones: type === 'zone' ? [...state.zones, { id, name: 'NOVO AGRUPAMENTO', tone: 'violet', width: 335, height: 245 }] : state.zones,
      notes: type === 'note' ? [...state.notes, { id, text: 'Nova anotação', tone: 'amber' }] : state.notes,
    }))
    clearCanvasSelection()
    inspect(type, id)
    setContext(undefined)
  }
  function saveAnnotation(value: Zone | Note) {
    change(state => 'name' in value ? { ...state, zones: state.zones.map(item => item.id === value.id ? value : item) }
      : { ...state, notes: state.notes.map(item => item.id === value.id ? value : item) })
    notify('Alterações salvas')
  }
  function remove(ids: string[], wireIds: string[] = []) {
    if (!edit || (!ids.length && !wireIds.length)) return
    const chosen = new Set(ids)
    change(state => {
      const layout: Topology['layout'] = {}
      for (const [id, point] of Object.entries(state.layout)) {
        if (chosen.has(id)) continue
        layout[id] = point.group && chosen.has(point.group) ? absolutePlacement(state, id) : point
      }
      return {
        devices: state.devices.filter(item => !chosen.has(item.id)),
        wires: state.wires.filter(item => !chosen.has(item.source) && !chosen.has(item.target) && !wireIds.includes(item.id)),
        zones: state.zones.filter(item => !chosen.has(item.id)), notes: state.notes.filter(item => !chosen.has(item.id)), layout,
      }
    })
    if (selection && (chosen.has(selection.id) || wireIds.includes(selection.id))) setSelection(undefined)
    setSelectedEdges(previous => previous.filter(id => !wireIds.includes(id)))
    setContext(undefined)
    notify('Removido do mapa')
  }
  function duplicate(ids: string[]) {
    if (!edit) return
    const copies = topology.devices.filter(item => ids.includes(item.id)).map(item => ({
      ...item, id: makeId(), ip: '', mac: '', rmmId: undefined, status: 'unknown' as const, failedPorts: undefined,
      name: `${item.name} (cópia)`, position: topology.layout[item.id],
    }))
    if (!copies.length) return
    change(state => {
      const layout = { ...state.layout }
      const items = copies.map(({ position, ...item }) => {
        layout[item.id] = { ...position, x: position.x + 40, y: position.y + 48 }
        return item
      })
      return { ...state, devices: [...state.devices, ...items], layout }
    })
    clearCanvasSelection()
    inspect('device', copies[0].id)
    setContext(undefined)
    notify(copies.length === 1 ? 'Equipamento duplicado' : `${copies.length} equipamentos duplicados`)
  }
  function makeWire(source = '', target = '', sourcePort = '') {
    if (!edit) return
    setDialog({ type: 'wire', wire: { ...wireDefaults, id: makeId(), source, target, sourcePort } })
  }
  function saveWire(wire: Wire) {
    const error = validateWire(wire, topology, modelMap)
    if (error) return error
    change(state => ({ ...state, wires: state.wires.some(item => item.id === wire.id) ? state.wires.map(item => item.id === wire.id ? wire : item) : [...state.wires, wire] }))
    setDialog(undefined)
    notify('Conexão salva')
    return ''
  }
  function handleConnect(connection: Connection) {
    if (connection.source !== connection.target) makeWire(connection.source, connection.target)
  }
  function onNodesChange(changes: NodeChange<StudioNode>[]) {
    if (changes.length) setNodes(previous => applyNodeChanges(changes, previous))
  }
  function persistDrag(dragged: StudioNode[]) {
    if (!edit) return
    change(state => {
      const layout = { ...state.layout }
      const draggedGroups = new Set(dragged.filter(node => node.type === 'zone').map(node => node.id))
      let changed = false
      for (const node of dragged) {
        const previous = state.layout[node.id]
        if (!previous || (previous.x === node.position.x && previous.y === node.position.y)) continue
        changed = true
        const point = { x: Math.round(node.position.x), y: Math.round(node.position.y) }
        const parent = node.parentId ? state.layout[node.parentId] : undefined
        if (node.type !== 'device' || (node.parentId && draggedGroups.has(node.parentId))) layout[node.id] = { ...previous, ...point }
        else layout[node.id] = areaPlacement(state, parent ? { x: point.x + parent.x, y: point.y + parent.y } : point)
      }
      return changed ? { ...state, layout } : state
    })
  }
  const onDragStop: OnNodeDrag<StudioNode> = (_event, _node, dragged) => persistDrag(dragged)
  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    const model = modelMap.get(event.dataTransfer.getData('application/network-studio'))
    if (model) addModelAt(model, screenPoint(event.clientX, event.clientY))
  }
  function approve(items: Candidate[]) {
    if (!edit) setEdit(true)
    const additions = items.map(candidate => ({ ...candidate, deviceId: makeId(), wireId: makeId() }))
    change(state => {
      const layout = { ...state.layout }
      const devices = [...state.devices]
      const wires = [...state.wires]
      const maxX = Math.max(0, ...Object.keys(state.layout).map(id => {
        const abs = absolutePlacement(state, id)
        return abs.x + (state.zones.find(item => item.id === id)?.width ?? 135)
      }))
      additions.forEach((item, index) => {
        const peer = state.devices.find(device => modelMap.get(device.modelId)?.kind === item.peerRole)
        devices.push({ id: item.deviceId, modelId: item.modelId, name: item.name, ip: item.ip, mac: item.mac, status: 'online', location: '', notes: `Descoberta simulada · confiança de ${item.confidence}%.`, rmmId: item.rmmId })
        layout[item.deviceId] = { x: maxX + 58, y: 60 + index * 102 }
        if (peer) wires.push({ ...wireDefaults, id: item.wireId, source: peer.id, target: item.deviceId, origin: 'assumed', notes: item.evidence })
      })
      return { ...state, devices, wires, layout }
    })
    setDialog(undefined)
    if (additions[0]) inspect('device', additions[0].deviceId)
    laterFit()
    notify(`${items.length} dispositivo(s) adicionado(s)`)
  }
  function organize() {
    change(state => {
      const layout = { ...state.layout }
      const root = state.devices.filter(item => !layout[item.id]?.group)
      const rank: Record<string, number> = { isp: 0, router: 1, firewall: 1, switch: 2 }
      const rows = new Map<number, Device[]>()
      for (const item of root) {
        const row = rank[modelMap.get(item.modelId)?.kind ?? 'generic'] ?? 3
        rows.set(row, [...(rows.get(row) ?? []), item])
      }
      for (const [row, items] of rows) items.forEach((item, index) => {
        layout[item.id] = { x: 460 - (items.length - 1) * 88 + index * 176, y: row * 112 }
      })
      let horizontal = 0
      const zones = state.zones.map(zone => {
        const width = Math.max(290, zone.width)
        const members = state.devices.filter(item => layout[item.id]?.group === zone.id)
        const slotWidth = Math.max(146, ...members.map(item => (modelMap.get(item.modelId)?.width ?? 128) + 16))
        const slotHeight = Math.max(96, ...members.map(item => (modelMap.get(item.modelId)?.height ?? 79) + 16))
        const workingWidth = Math.max(width, slotWidth + 36)
        const columns = Math.max(1, Math.floor((workingWidth - 32) / slotWidth))
        const height = Math.max(zone.height, Math.ceil(members.length / columns) * slotHeight + 52)
        layout[zone.id] = { x: horizontal, y: 470 }
        horizontal += workingWidth + 24
        members.forEach((item, member) => { layout[item.id] = { x: 17 + (member % columns) * slotWidth, y: 47 + Math.floor(member / columns) * slotHeight, group: zone.id } })
        return { ...zone, width: workingWidth, height }
      })
      return { ...state, layout, zones }
    })
    laterFit()
    notify('Topologia reorganizada')
  }
  function save() {
    const ok = writeLocal(`graph.${org.id}`, topology)
    setStored(ok)
    notify(ok ? 'Topologia salva neste navegador' : 'Não foi possível salvar no armazenamento local')
  }
  function exportGraph() {
    const file = new Blob([JSON.stringify({ format: 'network-studio', version: 1, organization: org, topology, models: models.filter(model => topology.devices.some(item => item.modelId === model.id)) }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(file)
    const download = document.createElement('a')
    download.href = url
    download.download = `network-studio-${org.id}.json`
    download.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    notify('Topologia exportada em JSON')
  }
  async function fullscreen() {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await workspace.current?.requestFullscreen() }
    catch { notify('Tela cheia indisponível neste navegador') }
  }
  function openContext(event: ReactMouseEvent | MouseEvent, id?: string, wire?: string) {
    event.preventDefault()
    setContext({ x: Math.min(event.clientX, innerWidth - 218), y: Math.min(event.clientY, innerHeight - 203), id, wire, point: screenPoint(event.clientX, event.clientY) })
  }

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (dialogRef.current || (event.target instanceof HTMLElement && event.target.closest('input,select,textarea,[contenteditable]'))) return
      const key = event.key.toLowerCase()
      const command = event.ctrlKey || event.metaKey
      if (key === 'escape') { setContext(undefined); setMore(false); setOrgMenu(false); setPort(undefined) }
      if (command && key === 's') { event.preventDefault(); save() }
      if (edit && command && (key === 'z' || key === 'y')) { event.preventDefault(); dispatch({ type: key === 'y' || event.shiftKey ? 'redo' : 'undo' }) }
      if (edit && command && key === 'd') { event.preventDefault(); duplicate(selectedIds.length ? selectedIds : inspectedId ? [inspectedId] : []) }
      if (edit && (key === 'delete' || key === 'backspace')) {
        const ids = selectedIds.length ? selectedIds : !selectedEdges.length && selection && selection.type !== 'wire' ? [selection.id] : []
        const wires = selectedEdges.length ? selectedEdges : !ids.length && chosenWire ? [chosenWire.id] : []
        if (ids.length || wires.length) { event.preventDefault(); remove(ids, wires) }
      }
      if (!command && key === 'f') fit()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  })
  const online = topology.devices.filter(item => item.status === 'online').length
  const offline = topology.devices.filter(item => item.status === 'offline').length
  const alerts = topology.devices.filter(item => item.status === 'alert').length
  const inspector = Boolean((device && deviceModel) || chosenWire || annotation)
  const closeInspector = () => { setSelection(undefined); setPort(undefined) }

  return <div className={`studio ${edit ? 'editing' : 'viewing'}`} ref={workspace} onClick={() => { if (context) setContext(undefined); if (more) setMore(false); if (orgMenu) setOrgMenu(false) }}>
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><Network size={24} strokeWidth={1.85} /></div><div><strong>Network Studio</strong><span>HT RMM <i /> INFRAESTRUTURA</span></div></div>
      <div className="topbar-context">
        <div className="org-switch-wrap">
          <button className="org-switch" type="button" aria-label="Selecionar organização e topologia" aria-expanded={orgMenu} onClick={event => { event.stopPropagation(); setOrgMenu(!orgMenu) }}><span className="org-icon"><Building2 size={16} /></span><span><strong>{org.name}</strong><small>{org.site}</small></span><ChevronDown size={15} /></button>
          {orgMenu && <div className="popover org-popover" role="menu">{orgs.map(item => <button type="button" role="menuitem" key={item.id} onClick={() => selectOrg(item.id)}><Building2 size={16} /><span>{item.name}<small>{item.site}</small></span>{item.id === org.id && <Check size={15} className="check" />}</button>)}</div>}
        </div>
      </div>
      <div className="topbar-actions">
        <button type="button" className="button discovery-button" onClick={() => setDialog({ type: 'discovery' })}><Radar size={17} /><span>Descobrir dispositivos</span></button>
        <button type="button" className="button export-button" onClick={exportGraph}><Download size={16} /><span>Exportar</span></button>
        <span className="toolbar-divider" />
        <button type="button" className="icon-btn" aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'} title="Alternar tema" onClick={toggleTheme}>{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button>
        <div className="account-mark" title={`Ambiente demonstrativo · ${org.name}`}>{org.initials}</div>
      </div>
    </header>

    <div className="workspace-header">
      <div className="workspace-heading">
        <div className="crumb"><Layers3 size={14} /><span>Infraestrutura</span><ChevronRight size={12} /><span>Mapa de rede</span></div>
        <div className="workspace-title"><h1>Topologia de rede</h1><span className="demo-badge"><i /> Ambiente demo</span></div>
      </div>
      <div className="workspace-actions">
        <div className="mode-switch" role="group" aria-label="Modo do mapa">
          <button className={!edit ? 'active' : ''} type="button" aria-pressed={!edit} onClick={() => setEdit(false)}><Eye size={16} /><span>Visualizar</span></button>
          <button className={edit ? 'active' : ''} type="button" aria-pressed={edit} onClick={() => setEdit(true)}><MousePointer2 size={16} /><span>Editar</span></button>
        </div>
        <div className="history-actions">
          <button type="button" className="icon-btn" aria-label="Desfazer" title="Desfazer (Ctrl+Z)" disabled={!edit || !history.before.length} onClick={() => dispatch({ type: 'undo' })}><Undo2 size={19} /></button>
          <button type="button" className="icon-btn" aria-label="Refazer" title="Refazer (Ctrl+Shift+Z)" disabled={!edit || !history.after.length} onClick={() => dispatch({ type: 'redo' })}><Redo2 size={19} /></button>
        </div>
        <button type="button" className="button primary save-button" onClick={save}><Save size={16} /><span>Salvar</span></button>
      </div>
    </div>

    <div className="work-area">
      {library && <aside className="panel library-panel" aria-label="Biblioteca de equipamentos"><Library models={models} edit={edit} onAdd={item => addModelAt(item, screenPoint())} onModel={() => setDialog({ type: 'model' })} close={() => setLibrary(false)} /></aside>}

      <main className="canvas" ref={canvas} aria-label="Canvas da topologia" onDrop={onDrop} onDragOver={event => { if (edit) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy' } }}>
        <ReactFlow<StudioNode> nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
          onNodesChange={onNodesChange} onEdgesChange={changes => setSelectedEdges(previous => {
            const next = new Set(previous)
            for (const item of changes) if (item.type === 'select') { if (item.selected) next.add(item.id); else next.delete(item.id) }
            return [...next]
          })} onNodeClick={(_, node) => inspect(node.type ?? 'device', node.id)} onEdgeClick={(_, edge) => inspect('wire', edge.id)}
          onNodeContextMenu={(event, node) => openContext(event, node.id)} onEdgeContextMenu={(event, edge) => openContext(event, undefined, edge.id)}
          onPaneContextMenu={event => openContext(event)} onPaneClick={() => setContext(undefined)}
          onNodeDragStop={onDragStop} onSelectionDragStop={(_, dragged) => persistDrag(dragged)} onConnect={handleConnect}
          onMove={(_, viewport) => setZoom(Math.round(viewport.zoom * 100))}
          fitView fitViewOptions={{ padding: 0.11, maxZoom: 1.08, minZoom: 0.15 }}
          zIndexMode="manual" colorMode={theme} minZoom={0.15} maxZoom={2.5}
          connectionMode={ConnectionMode.Loose} nodesDraggable={edit} nodesConnectable={edit}
          selectionMode={SelectionMode.Partial} multiSelectionKeyCode={['Control', 'Meta', 'Shift']}
          deleteKeyCode={null} zoomOnDoubleClick={false} elevateNodesOnSelect={false}
          defaultEdgeOptions={{ focusable: true }} aria-label="Mapa editável de equipamentos">
          <Background variant={BackgroundVariant.Dots} gap={20} size={1.15} color="var(--grid-dot)" />
          {map && <MiniMap className="studio-minimap" nodeColor={miniColor} nodeStrokeWidth={0} maskColor="var(--minimap-mask)" maskStrokeColor="var(--minimap-stroke)" maskStrokeWidth={1.8} zoomable pannable ariaLabel="Minimapa da topologia" position="bottom-right" />}
        </ReactFlow>
        <div className="canvas-top">
          <div className="canvas-title">{!library && <button type="button" className="icon-btn" title="Abrir biblioteca" aria-label="Abrir biblioteca" onClick={() => setLibrary(true)}><PanelLeftOpen size={17} /></button>}<span className="canvas-title-icon"><Network size={14} /></span><strong>Mapa físico</strong><span className="canvas-title-separator" /><span className="canvas-total">{topology.devices.length} dispositivos</span></div>
          <div className="canvas-tools" aria-label="Ferramentas do canvas">
            <button type="button" className="icon-btn" title="Novo agrupamento" aria-label="Novo agrupamento" disabled={!edit} onClick={() => addAnnotation('zone')}><Layers3 size={17} /></button>
            <button type="button" className="icon-btn" title="Nova anotação" aria-label="Nova anotação" disabled={!edit} onClick={() => addAnnotation('note')}><StickyNote size={17} /></button>
            <button type="button" className="icon-btn" title="Nova conexão no canvas" aria-label="Nova conexão no canvas" disabled={!edit} onClick={() => makeWire(inspectedId)}><Spline size={17} /></button>
            <span className="toolbar-divider" />
            <button type="button" className={`icon-btn ${more ? 'toggled' : ''}`} title="Configurações do mapa" aria-expanded={more} aria-label="Configurações do mapa" onClick={event => { event.stopPropagation(); setMore(!more) }}><Settings2 size={17} /></button>
            <button type="button" className="icon-btn" aria-label={full ? 'Sair da tela cheia' : 'Tela cheia'} title={full ? 'Sair da tela cheia' : 'Tela cheia'} onClick={() => void fullscreen()}><Maximize size={16} /></button>
            {more && <div className="popover map-menu" onClick={event => event.stopPropagation()}>
              <button type="button" onClick={() => { setLabels(!labels); setMore(false) }}><Cable size={16} />Rótulos das portas {labels && <Check size={15} className="check" />}</button>
              <button type="button" onClick={() => { setMap(!map); setMore(false) }}><Focus size={16} />Minimapa {map && <Check size={15} className="check" />}</button>
              <button type="button" onClick={() => { setShowLegend(!showLegend); setMore(false) }}><Activity size={16} />Legenda {showLegend && <Check size={15} className="check" />}</button>
              <button type="button" disabled={!edit} onClick={() => { organize(); setMore(false) }}><Network size={16} />Organizar automaticamente</button>
              <button type="button" onClick={() => { setDialog({ type: 'reset' }); setMore(false) }}><RotateCcw size={16} />Restaurar demonstração</button>
            </div>}
          </div>
        </div>
        <div className="canvas-bottom">
          <div className="zoom-control">
            <button type="button" className="icon-btn" aria-label="Diminuir zoom" title="Diminuir zoom" onClick={() => void flow.zoomOut({ duration: 180 })}><Minus size={17} /></button>
            <output aria-label="Zoom atual">{zoom}%</output>
            <button type="button" className="icon-btn" aria-label="Aumentar zoom" title="Aumentar zoom" onClick={() => void flow.zoomIn({ duration: 180 })}><Plus size={17} /></button>
            <span className="toolbar-divider" />
            <button type="button" className="icon-btn fit-button" aria-label="Centralizar mapa" title="Centralizar mapa (F)" onClick={() => fit()}><Focus size={17} /></button>
          </div>
          {showLegend && <div className="wire-legend"><span className="legend-detected"><i />Detectada</span><span className="legend-manual"><i />Confirmada</span><span className="legend-assumed"><i />Presumida</span><span className="legend-unknown"><i />Não identificada</span></div>}
        </div>
      </main>
      {inspector && <aside className="panel inspector-panel" aria-label="Painel de detalhes" style={{ width: inspectorWidth }}>
        <div className="panel-resizer" role="separator" aria-orientation="vertical" aria-label="Largura do painel de detalhes" tabIndex={0}
          onKeyDown={event => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            const width = Math.max(280, Math.min(530, inspectorWidth + (event.key === 'ArrowLeft' ? 15 : -15)))
            setInspectorWidth(width)
            writeLocal('inspector-width', width)
          }} onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
          onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) setInspectorWidth(Math.max(280, Math.min(530, window.innerWidth - event.clientX))) }}
          onPointerUp={() => writeLocal('inspector-width', inspectorWidth)} />
        {device && deviceModel && <DeviceInspector key={device.id} device={device} model={deviceModel} topology={topology} models={modelMap} orgId={org.id} edit={edit} portId={port}
          selectPort={setPort} navigate={navigate} close={closeInspector} editWire={id => inspect('wire', id)} addWire={sourcePort => makeWire(device.id, '', sourcePort)}
          saveDevice={item => { change(state => ({ ...state, devices: state.devices.map(current => current.id === item.id ? item : current) })); notify('Equipamento salvo') }} notify={notify} />}
        {chosenWire && <><InspectorHeader title="Detalhes da conexão" onClose={closeInspector} /><div className="inspector-body"><div className="inspector-section">
          <div className="section-title"><h3><Cable size={17} />{chosenWire.cable || chosenWire.medium}</h3></div>
          <WireForm key={chosenWire.id + JSON.stringify(chosenWire)} wire={chosenWire} topology={topology} models={modelMap} editable={edit} submit={saveWire} remove={() => remove([], [chosenWire.id])} />
        </div></div></>}
        {annotation && <><InspectorHeader title={'name' in annotation ? 'Agrupamento' : 'Anotação'} onClose={closeInspector} /><div className="inspector-body"><AnnotationForm key={annotation.id + JSON.stringify(annotation)} annotation={annotation} editable={edit} save={saveAnnotation} remove={() => remove([annotation.id])} /></div></>}
      </aside>}
    </div>

    <footer className="statusbar">
      <div className="statusbar-main"><span className="status-save"><span className={`status-dot ${stored ? 'status-online' : 'status-offline'}`} />{stored ? 'Salvo localmente' : 'Falha ao salvar'}</span><i /><span>{topology.wires.length} conexões</span></div>
      <div className="statusbar-counts"><span><i className="status-dot status-online" />{online} online</span><span><i className="status-dot status-offline" />{offline} offline</span><span><i className="status-dot status-alert" />{alerts} em atenção</span></div>
      <button className="link-button" type="button" onClick={() => setDialog({ type: 'help' })}><CircleHelp size={15} />Atalhos</button>
    </footer>

    {context && <div className="popover context-menu" style={{ top: context.y, left: context.x }} onClick={event => event.stopPropagation()}>
      {context.wire ? <><button type="button" onClick={() => { inspect('wire', context.wire!); setContext(undefined) }}><Cable size={16} />Detalhes da conexão</button><button type="button" disabled={!edit} onClick={() => remove([], [context.wire!])}><Trash2 size={16} />Excluir conexão</button></>
        : context.id ? <><button type="button" onClick={() => { const node = nodes.find(item => item.id === context.id); if (node?.type === 'device') navigate(node.id); else if (node?.type) inspect(node.type, node.id); setContext(undefined) }}><Focus size={16} />Abrir detalhes</button>
          {topology.devices.some(item => item.id === context.id) && <><button type="button" disabled={!edit} onClick={() => { makeWire(context.id); setContext(undefined) }}><Cable size={16} />Conectar</button><button type="button" disabled={!edit} onClick={() => duplicate([context.id!])}><Copy size={16} />Duplicar</button></>}
          <button type="button" disabled={!edit} onClick={() => remove([context.id!])}><Trash2 size={16} />Remover do mapa</button></>
        : <><button type="button" disabled={!edit} onClick={() => addAnnotation('zone', context.point)}><Layers3 size={16} />Novo agrupamento</button><button type="button" disabled={!edit} onClick={() => addAnnotation('note', context.point)}><StickyNote size={16} />Nova anotação</button><button type="button" onClick={() => { fit(); setContext(undefined) }}><Focus size={16} />Centralizar mapa</button></>}
    </div>}
    {toast && <div className="toast" role="status"><Check size={19} /><span>{toast}</span><button type="button" className="icon-btn quiet" aria-label="Dispensar notificação" onClick={() => setToast('')}><X size={16} /></button></div>}
    {dialog?.type === 'model' && <Modal title="Criar modelo de equipamento" subtitle="Cadastre o modelo e posicione as portas físicas." wide close={() => setDialog(undefined)}><ModelEditor close={() => setDialog(undefined)} save={model => { if (!addModel(model)) return false; setDialog(undefined); notify('Modelo adicionado à biblioteca'); return true }} /></Modal>}
    {dialog?.type === 'wire' && <Modal title="Nova conexão" subtitle="Selecione os equipamentos e as portas, se conhecidas." close={() => setDialog(undefined)}><div className="modal-form"><WireForm wire={dialog.wire} topology={topology} models={modelMap} editable={edit} submit={saveWire} /></div></Modal>}
    {dialog?.type === 'device' && <Modal title="Adicionar equipamento" subtitle={`${dialog.model.vendor} · ${dialog.model.model}`} close={() => setDialog(undefined)}><AddDeviceForm model={dialog.model} orgId={org.id} linked={new Set(topology.devices.flatMap(item => item.rmmId ? [item.rmmId] : []))} close={() => setDialog(undefined)} submit={(name, rmmId) => addDevice(dialog.model, dialog.point, name, rmmId)} /></Modal>}
    {dialog?.type === 'discovery' && <Modal title="Descobrir dispositivos" subtitle={`${org.name} · descoberta simulada`} wide close={() => setDialog(undefined)}><Discovery orgId={org.id} topology={topology} models={modelMap} approve={approve} close={() => setDialog(undefined)} /></Modal>}
    {dialog?.type === 'reset' && <Modal title="Restaurar topologia demonstrativa" subtitle={`Restaurar os equipamentos, as posições e as conexões iniciais de ${org.name}?`} close={() => setDialog(undefined)}><div className="modal-form"><div className="form-actions"><button type="button" className="button" onClick={() => setDialog(undefined)}>Cancelar</button><button type="button" className="button primary" onClick={() => { change(() => demoTopology(org.id)); setDialog(undefined); inspect('device', 'gateway'); laterFit(); notify('Topologia restaurada') }}><RotateCcw size={16} />Restaurar</button></div></div></Modal>}
    {dialog?.type === 'help' && <Modal title="Atalhos do mapa" close={() => setDialog(undefined)}><dl className="modal-form shortcut-list"><div><dt>Seleção múltipla</dt><dd><kbd>Shift</kbd> + arrastar</dd></div><div><dt>Desfazer / refazer</dt><dd><kbd>Ctrl</kbd> + <kbd>Z</kbd> / <kbd>Y</kbd></dd></div><div><dt>Duplicar selecionados</dt><dd><kbd>Ctrl</kbd> + <kbd>D</kbd></dd></div><div><dt>Excluir seleção</dt><dd><kbd>Del</kbd></dd></div><div><dt>Salvar</dt><dd><kbd>Ctrl</kbd> + <kbd>S</kbd></dd></div><div><dt>Centralizar topologia</dt><dd><kbd>F</kbd></dd></div></dl></Modal>}
  </div>
}
