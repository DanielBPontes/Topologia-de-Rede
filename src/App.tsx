import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type DragEvent, type MouseEvent as ReactMouseEvent } from 'react'
import { ReactFlowProvider, getViewportForBounds, useReactFlow, useStore, type Connection } from '@xyflow/react'
import { FlowCanvas, type CanvasApi, type CanvasHandlers } from './Canvas'
import { toPng } from 'html-to-image'
import {
  Activity, AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalSpaceAround, AlignStartHorizontal,
  AlignStartVertical, AlignVerticalSpaceAround, Building2, Cable, Check, ChevronDown, ChevronRight, CircleHelp, Copy, Download, Eye, FileJson, Focus,
  Grid3x3, History as HistoryIcon, ImageDown, Layers3, Map as MapIcon, Maximize, Minimize, Minus, Moon, MousePointer2, Network, PanelLeftOpen, Pencil,
  Plus, Radar, Redo2, RotateCcw, Route, Save, Search, Settings2, Spline, StickyNote, Sun, Trash2, Undo2, Upload, X,
} from 'lucide-react'
import { Library } from './Library'
import { AddDeviceForm, Discovery, Modal, ModelEditor, type Candidate } from './Dialogs'
import { AnnotationForm, DeviceInspector, InspectorHeader, WireForm, WireSummary } from './Inspector'
import { graphNodes, mediumStyles, upstreamPath, type StudioNode } from './Graph'
import {
  absolutePlacement, builtInModels, categories, demoTopologies, demoTopology, fold, makeId, mediums, orgs, readLocal, removeLocal, rmmDevices, statuses,
  storageKeys, validateWire, wireAt, wireDefaults, writeLocal, type Device, type Model, type Note, type Organization, type Placement, type Point,
  type Status, type Topology, type TopologyInfo, type Wire, type Zone,
} from './domain'
import { simulatedMonitoring } from './monitoring'

type Selection = { type: 'device' | 'wire' | 'zone' | 'note'; id: string }
type Dialog = { type: 'model' | 'discovery' | 'reset' | 'help' | 'topology' } | { type: 'wire'; wire: Wire } | { type: 'device'; model: Model; point: Point } | { type: 'rename'; id: string }
type Context = { x: number; y: number; id?: string; point: Point; wire?: string }
type Entry = { id: string; label: string; at: number }
type Snapshot = { topology: Topology; label: string }
type History = { before: Snapshot[]; present: Topology; after: Snapshot[]; log: Entry[] }
type Action = { type: 'undo' | 'redo' } | { type: 'change'; label: string; run: (state: Topology) => Topology }

const entry = (label: string): Entry => ({ id: makeId(), label, at: Date.now() })
function historyReducer(state: History, action: Action): History {
  if (action.type === 'change') {
    const present = action.run(state.present)
    if (present === state.present) return state
    return { before: [...state.before.slice(-49), { topology: state.present, label: action.label }], present, after: [], log: [entry(action.label), ...state.log].slice(0, 80) }
  }
  if (action.type === 'undo' && state.before.length) {
    const last = state.before.at(-1)!
    return { before: state.before.slice(0, -1), present: last.topology, after: [{ topology: state.present, label: last.label }, ...state.after], log: [entry(`Desfeito: ${last.label}`), ...state.log].slice(0, 80) }
  }
  if (action.type === 'redo' && state.after.length) {
    const next = state.after[0]
    return { before: [...state.before, { topology: state.present, label: next.label }], present: next.topology, after: state.after.slice(1), log: [entry(`Refeito: ${next.label}`), ...state.log].slice(0, 80) }
  }
  return state
}

const fitOptions = { padding: { top: '66px', right: '36px', bottom: '92px', left: '36px' } as const, maxZoom: 1.08, minZoom: 0.15 }
const time = (value: number) => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(value)
const ago = (value: number) => {
  const seconds = Math.round((Date.now() - value) / 1000)
  if (seconds < 60) return 'agora'
  if (seconds < 3600) return `há ${Math.round(seconds / 60)} min`
  return time(value)
}

export default function Studio() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => readLocal('theme', () => 'dark'))
  const [org, setOrg] = useState<Organization>(() => orgs.find(item => item.id === readLocal('active-org', () => 'atlas')) ?? orgs[0])
  const [index, setIndex] = useState<TopologyInfo[]>(() => readLocal(storageKeys.index(org.id), () => demoTopologies[org.id]))
  const [topoId, setTopoId] = useState(() => readLocal(`active-topology.${org.id}`, () => index[0]?.id))
  const [custom, setCustom] = useState<Model[]>(() => readLocal('models', () => []))
  const models = useMemo(() => [...builtInModels, ...custom], [custom])
  const modelMap = useMemo(() => new Map(models.map(model => [model.id, model])), [models])
  const topology = index.find(item => item.id === topoId) ?? index[0]
  useEffect(() => { document.documentElement.dataset.theme = theme; writeLocal('theme', theme) }, [theme])

  function addModel(model: Model) {
    const next = [...custom, model]
    if (!writeLocal('models', next)) return false
    setCustom(next)
    return true
  }
  function removeModel(id: string) {
    const next = custom.filter(item => item.id !== id)
    writeLocal('models', next)
    setCustom(next)
  }
  function selectOrg(id: string) {
    const next = orgs.find(item => item.id === id)
    if (!next) return
    const nextIndex = readLocal(storageKeys.index(id), () => demoTopologies[id])
    writeLocal('active-org', id)
    setIndex(nextIndex)
    setTopoId(readLocal(`active-topology.${id}`, () => nextIndex[0]?.id))
    setOrg(next)
  }
  function selectTopology(id: string) { writeLocal(`active-topology.${org.id}`, id); setTopoId(id) }
  function saveIndex(next: TopologyInfo[]) { writeLocal(storageKeys.index(org.id), next); setIndex(next) }
  const topologyActions = {
    select: selectTopology,
    create(name: string, copy?: Topology) {
      const id = makeId().slice(0, 8)
      writeLocal(storageKeys.graph(org.id, id), copy ?? { devices: [], wires: [], zones: [], notes: [], layout: {} })
      saveIndex([...index, { id, name, description: copy ? 'Cópia de topologia' : 'Topologia em branco' }])
      selectTopology(id)
    },
    rename(id: string, name: string) { saveIndex(index.map(item => item.id === id ? { ...item, name } : item)) },
    remove(id: string) {
      const next = index.filter(item => item.id !== id)
      if (!next.length) return
      removeLocal(storageKeys.graph(org.id, id)); removeLocal(storageKeys.log(org.id, id))
      saveIndex(next)
      selectTopology(next[0].id)
    },
    resetAll() {
      try { Object.keys(localStorage).filter(key => key.startsWith('network-studio.')).forEach(key => localStorage.removeItem(key)) } catch { /* indisponível */ }
      location.reload()
    },
  }
  if (!topology) return null
  return <ReactFlowProvider key={`${org.id}.${topology.id}`}>
    <Workspace org={org} topo={topology} topologies={index} topologyActions={topologyActions} models={models} custom={custom} modelMap={modelMap}
      addModel={addModel} removeModel={removeModel} theme={theme} toggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')} selectOrg={selectOrg} />
  </ReactFlowProvider>
}

type TopologyActions = { select: (id: string) => void; create: (name: string, copy?: Topology) => void; rename: (id: string, name: string) => void; remove: (id: string) => void; resetAll: () => void }

function Workspace({ org, topo, topologies, topologyActions, models, custom, modelMap, theme, addModel, removeModel, selectOrg, toggleTheme }: {
  org: Organization; topo: TopologyInfo; topologies: TopologyInfo[]; topologyActions: TopologyActions
  models: Model[]; custom: Model[]; modelMap: Map<string, Model>; theme: 'dark' | 'light'
  addModel: (model: Model) => boolean; removeModel: (id: string) => void; selectOrg: (id: string) => void; toggleTheme: () => void
}) {
  const graphKey = storageKeys.graph(org.id, topo.id)
  const [history, dispatch] = useReducer(historyReducer, null, () => ({
    before: [], after: [],
    present: readLocal(graphKey, () => demoTopology(org.id, topo.id)),
    log: readLocal<Entry[]>(storageKeys.log(org.id, topo.id), () => []),
  }))
  const topology = history.present
  const change = useCallback((label: string, run: (state: Topology) => Topology) => dispatch({ type: 'change', label, run }), [])
  const [edit, setEdit] = useState(() => readLocal('edit-mode', () => true))
  const [selection, setSelection] = useState<Selection | undefined>(() => topology.devices.some(item => item.id === 'gateway') ? { type: 'device', id: 'gateway' } : undefined)
  const [port, setPort] = useState<string>()
  const [library, setLibrary] = useState(() => readLocal('library-open', () => true))
  const [inspectorWidth, setInspectorWidth] = useState(() => readLocal('inspector-width', () => 392))
  const [map, setMap] = useState(() => readLocal('minimap', () => true))
  const [labels, setLabels] = useState(() => readLocal('labels', () => false))
  const [snap, setSnap] = useState(() => readLocal('snap', () => false))
  const [showPath, setShowPath] = useState(() => readLocal('path', () => true))
  const [showLegend, setShowLegend] = useState(() => readLocal('legend', () => true))
  const [overrides, setOverrides] = useState<Record<string, Status>>(() => readLocal(storageKeys.monitor(org.id), () => ({})))
  const [dialog, setDialog] = useState<Dialog>()
  const [context, setContext] = useState<Context>()
  const [menu, setMenu] = useState<'' | 'map' | 'org' | 'topology' | 'export' | 'history'>('')
  const [palette, setPalette] = useState(false)
  const [statusFilter, setStatusFilter] = useState<Status>()
  const [toast, setToast] = useState('')
  const [stored, setStored] = useState(true)
  const [savedAt, setSavedAt] = useState(() => Date.now())
  const [full, setFull] = useState(false)
  const [selectedEdges, setSelectedEdges] = useState<string[]>([])
  const canvas = useRef<HTMLDivElement>(null)
  const workspace = useRef<HTMLDivElement>(null)
  const importInput = useRef<HTMLInputElement>(null)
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

  /* ------------------------------ derivados ------------------------------ */
  const health = useMemo(() => simulatedMonitoring.health(org.id, topology, modelMap, overrides), [org.id, topology, modelMap, overrides])
  const statusOf = useCallback((id: string) => health.get(id)?.status ?? 'unknown', [health])
  const inspectedId = selection?.type === 'device' ? selection.id : undefined
  const device = topology.devices.find(item => item.id === inspectedId)
  const deviceModel = device && modelMap.get(device.modelId)
  const chosenWire = selection?.type === 'wire' ? topology.wires.find(item => item.id === selection.id) : undefined
  const annotation = selection?.type === 'zone' ? topology.zones.find(item => item.id === selection.id)
    : selection?.type === 'note' ? topology.notes.find(item => item.id === selection.id) : undefined
  const selectedPortWire = inspectedId && port ? topology.wires.find(wire => (wire.source === inspectedId || wire.target === inspectedId) && wireAt(wire, inspectedId).port === port) : undefined
  const path = useMemo(() => new Set(showPath && inspectedId ? upstreamPath(topology, modelMap, inspectedId) : []), [showPath, inspectedId, topology, modelMap])
  const focus = useMemo(() => statusFilter ? new Set(topology.devices.filter(item => statusOf(item.id) === statusFilter).map(item => item.id)) : undefined, [statusFilter, topology, statusOf])
  const onZoneResize = useCallback((id: string, width: number, height: number, x: number, y: number) => {
    change('Agrupamento redimensionado', state => ({
      ...state, zones: state.zones.map(zone => zone.id === id ? { ...zone, width: Math.round(width), height: Math.round(height) } : zone),
      layout: { ...state.layout, [id]: { ...state.layout[id], x: Math.round(x), y: Math.round(y) } },
    }))
  }, [change])
  const zoneOptions = useMemo(() => ({ editable: edit, onResize: onZoneResize }), [edit, onZoneResize])
  const baseNodes = useMemo(() => graphNodes(topology, modelMap, inspectedId, statusOf, zoneOptions, focus), [topology, modelMap, inspectedId, statusOf, zoneOptions, focus])
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const canvasApi = useRef<CanvasApi>(null)
  useEffect(() => {
    const ok = writeLocal(graphKey, topology)
    setStored(ok)
    if (ok) setSavedAt(Date.now())
  }, [graphKey, topology])
  useEffect(() => { writeLocal(storageKeys.log(org.id, topo.id), history.log) }, [org.id, topo.id, history.log])
  useEffect(() => { writeLocal(storageKeys.monitor(org.id), overrides) }, [org.id, overrides])
  useEffect(() => {
    writeLocal('minimap', map); writeLocal('labels', labels); writeLocal('legend', showLegend); writeLocal('snap', snap)
    writeLocal('path', showPath); writeLocal('library-open', library); writeLocal('edit-mode', edit)
  }, [map, labels, showLegend, snap, showPath, library, edit])
  useEffect(() => {
    function fullscreenChange() { setFull(Boolean(document.fullscreenElement)) }
    document.addEventListener('fullscreenchange', fullscreenChange)
    return () => document.removeEventListener('fullscreenchange', fullscreenChange)
  }, [])

  /* -------------------------------- ações -------------------------------- */
  function fit(duration = 330) { void flow.fitView({ ...fitOptions, duration }) }
  function laterFit(duration = 330) {
    window.clearTimeout(fitTimeout.current)
    fitTimeout.current = window.setTimeout(() => fit(duration), 100)
  }
  function inspect(type: Selection['type'], id: string) {
    if (type !== selection?.type || id !== selection?.id) setPort(undefined)
    setSelection({ id, type })
  }
  function clearCanvasSelection() { canvasApi.current?.clear() }
  function navigate(id: string, portId?: string) {
    clearCanvasSelection()
    inspect('device', id)
    if (portId) window.setTimeout(() => setPort(portId))
    const node = flow.getInternalNode(id)
    if (!node) return
    const point = node.internals.positionAbsolute
    void flow.setCenter(point.x + (node.measured.width ?? 128) / 2, point.y + (node.measured.height ?? 79) / 2, { zoom: Math.max(0.8, flow.getZoom()), duration: 480 })
  }
  function screenPoint(x?: number, y?: number) {
    const frame = canvas.current?.getBoundingClientRect()
    return flow.screenToFlowPosition({ x: x ?? (frame ? frame.left + frame.width / 2 : 550), y: y ?? (frame ? frame.top + frame.height / 2 : 400) })
  }
  function areaPlacement(state: Topology, point: Point): Placement {
    const group = [...state.zones].reverse().find(zone => {
      const position = state.layout[zone.id]
      return point.x >= position.x && point.x < position.x + zone.width && point.y >= position.y + 30 && point.y < position.y + zone.height
    })
    if (!group) return point
    const position = state.layout[group.id]
    return { x: point.x - position.x, y: point.y - position.y, group: group.id }
  }
  function addDevice(model: Model, point: Point, name = model.name, rmmId?: string) {
    const id = makeId()
    const rmm = rmmDevices.find(item => item.id === rmmId)
    change(`${name} adicionado`, state => {
      const placement = areaPlacement(state, { x: point.x + model.width / 2, y: point.y + model.height / 2 })
      const local = placement.group ? { ...placement, x: placement.x - model.width / 2, y: placement.y - model.height / 2 } : point
      const zone = state.zones.find(item => item.id === placement.group)
      const value: Device = { id, modelId: model.id, name, ip: rmm?.ip ?? '', mac: rmm?.mac ?? '', location: zone ? `${zone.name[0]}${zone.name.slice(1).toLowerCase()}` : '', notes: model.notes ?? '', rmmId: rmm?.id }
      return { ...state, devices: [...state.devices, value], layout: { ...state.layout, [id]: { ...local, x: Math.round(local.x), y: Math.round(local.y) } } }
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
    change(type === 'zone' ? 'Agrupamento criado' : 'Anotação criada', state => ({
      ...state, layout: { ...state.layout, [id]: { x: Math.round(point.x), y: Math.round(point.y) } },
      zones: type === 'zone' ? [...state.zones, { id, name: 'NOVO AGRUPAMENTO', tone: 'violet', width: 335, height: 245 }] : state.zones,
      notes: type === 'note' ? [...state.notes, { id, text: 'Nova anotação', tone: 'amber' }] : state.notes,
    }))
    clearCanvasSelection()
    inspect(type, id)
    setContext(undefined)
  }
  function saveAnnotation(value: Zone | Note) {
    change('name' in value ? `Agrupamento ${value.name} editado` : 'Anotação editada', state => 'name' in value ? { ...state, zones: state.zones.map(item => item.id === value.id ? value : item) }
      : { ...state, notes: state.notes.map(item => item.id === value.id ? value : item) })
    notify('Alterações salvas')
  }
  function remove(ids: string[], wireIds: string[] = []) {
    if (!edit || (!ids.length && !wireIds.length)) return
    const chosen = new Set(ids)
    const names = topology.devices.filter(item => chosen.has(item.id)).map(item => item.name)
    const label = names.length === 1 && !wireIds.length ? `${names[0]} removido` : ids.length ? `${ids.length} itens removidos` : wireIds.length === 1 ? 'Conexão excluída' : `${wireIds.length} conexões excluídas`
    change(label, state => {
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
    setContext(undefined)
    notify(`${label} · Ctrl+Z para desfazer`)
  }
  function duplicate(ids: string[]) {
    if (!edit) return
    const copies = topology.devices.filter(item => ids.includes(item.id)).map(item => ({
      ...item, id: makeId(), ip: '', mac: '', rmmId: undefined, name: `${item.name} (cópia)`, position: topology.layout[item.id],
    }))
    if (!copies.length) return
    change(copies.length === 1 ? `${copies[0].name} criado` : `${copies.length} equipamentos duplicados`, state => {
      const layout = { ...state.layout }
      const items = copies.map(({ position, ...item }) => {
        layout[item.id] = { ...position, x: position.x + 30, y: position.y + 30 }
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
    setDialog({ type: 'wire', wire: { ...wireDefaults, id: makeId(), source, target, sourcePort, cable: `CAB-${String(topology.wires.length + 1).padStart(3, '0')}` } })
  }
  function saveWire(wire: Wire) {
    const error = validateWire(wire, topology, modelMap)
    if (error) return error
    const exists = topology.wires.some(item => item.id === wire.id)
    const names = [wire.source, wire.target].map(id => topology.devices.find(item => item.id === id)?.name)
    change(exists ? `Conexão ${wire.cable || ''} editada` : `Conexão ${names.join(' → ')}`, state => ({ ...state, wires: exists ? state.wires.map(item => item.id === wire.id ? wire : item) : [...state.wires, wire] }))
    if (dialogRef.current?.type === 'wire') setDialog(undefined)
    notify(exists ? 'Conexão atualizada' : 'Conexão criada · visível nos dois equipamentos')
    return ''
  }
  function handleConnect(connection: Connection) {
    if (connection.source !== connection.target) makeWire(connection.source, connection.target)
  }
  function persistDrag(dragged: StudioNode[]) {
    if (!edit) return
    change(dragged.length > 1 ? `${dragged.length} itens movidos` : 'Item movido', state => {
      const layout = { ...state.layout }
      const draggedGroups = new Set(dragged.filter(node => node.type === 'zone').map(node => node.id))
      let changed = false
      for (const node of dragged) {
        const previous = state.layout[node.id]
        if (!previous || (previous.x === Math.round(node.position.x) && previous.y === Math.round(node.position.y))) continue
        changed = true
        const point = { x: Math.round(node.position.x), y: Math.round(node.position.y) }
        const parent = node.parentId ? state.layout[node.parentId] : undefined
        if (node.type !== 'device' || (node.parentId && draggedGroups.has(node.parentId))) layout[node.id] = { ...previous, ...point }
        else {
          const absolute = parent ? { x: point.x + parent.x, y: point.y + parent.y } : point
          const model = modelMap.get((node.data as { model: Model }).model.id)
          const center = areaPlacement(state, { x: absolute.x + (model?.width ?? 128) / 2, y: absolute.y + (model?.height ?? 79) / 2 })
          layout[node.id] = center.group ? { x: absolute.x - state.layout[center.group].x, y: absolute.y - state.layout[center.group].y, group: center.group } : absolute
        }
      }
      return changed ? { ...state, layout } : state
    })
  }
  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    const model = modelMap.get(event.dataTransfer.getData('application/network-studio'))
    if (model) addModelAt(model, screenPoint(event.clientX, event.clientY))
  }
  function approve(items: Candidate[]) {
    if (!edit) setEdit(true)
    const additions = items.map(candidate => ({ ...candidate, deviceId: makeId(), wireId: makeId() }))
    change(`${items.length} dispositivo(s) da descoberta`, state => {
      const layout = { ...state.layout }
      const devices = [...state.devices]
      const wires = [...state.wires]
      let zones = state.zones
      let zone = state.zones.find(item => item.id === 'discovered')
      if (!zone) {
        const maxX = Math.max(0, ...Object.keys(state.layout).map(id => absolutePlacement(state, id).x + (state.zones.find(item => item.id === id)?.width ?? 140)))
        zone = { id: 'discovered', name: 'DESCOBERTOS · REVISAR', tone: 'rose', width: 330, height: 120 }
        zones = [...zones, zone]
        layout.discovered = { x: maxX + 60, y: 140 }
      }
      const existing = devices.filter(item => layout[item.id]?.group === 'discovered').length
      const busy = (id: string, portId: string) => wires.some(wire => (wire.source === id && wire.sourcePort === portId) || (wire.target === id && wire.targetPort === portId))
      additions.forEach((item, index) => {
        const slot = existing + index
        devices.push({ id: item.deviceId, modelId: item.modelId, name: item.name, ip: item.ip, mac: item.mac, location: 'A confirmar', notes: `Descoberta simulada · ${item.confidence}% de confiança · fontes: ${item.evidence.join(', ')}.`, rmmId: item.rmmId })
        layout[item.deviceId] = { x: 16 + (slot % 2) * 152, y: 48 + Math.floor(slot / 2) * 100, group: 'discovered' }
        if (item.link) {
          const portId = item.link.port && !busy(item.link.device, item.link.port) ? item.link.port : ''
          const wireless = ['laptop'].includes(item.kind) && !item.link.port
          wires.push({ ...wireDefaults, id: item.wireId, source: item.link.device, sourcePort: portId, target: item.deviceId, targetPort: wireless ? 'w1' : 'p1', origin: 'assumed', medium: wireless ? 'Wi-Fi' : 'Ethernet RJ45', cable: '', notes: `Sugerida pela descoberta simulada (${item.link.via}).` })
        }
      })
      const count = existing + additions.length
      zones = zones.map(item => item.id === 'discovered' ? { ...item, height: Math.max(item.height, 60 + Math.ceil(count / 2) * 100) } : item)
      return { ...state, devices, wires, zones, layout }
    })
    setDialog(undefined)
    if (additions[0]) inspect('device', additions[0].deviceId)
    laterFit()
    notify(`${items.length} dispositivo(s) adicionado(s) · conexões presumidas`)
  }
  function organize() {
    change('Organização automática', state => {
      const layout = { ...state.layout }
      const root = state.devices.filter(item => !layout[item.id]?.group)
      const rank: Record<string, number> = { isp: 0, router: 1, firewall: 1, switch: 2 }
      const rows = new Map<number, Device[]>()
      for (const item of root) {
        const row = rank[modelMap.get(item.modelId)?.kind ?? 'generic'] ?? 3
        rows.set(row, [...(rows.get(row) ?? []), item])
      }
      let horizontal = 0
      const zones = state.zones.map(zone => {
        const members = state.devices.filter(item => layout[item.id]?.group === zone.id)
        const slotWidth = Math.max(150, ...members.map(item => (modelMap.get(item.modelId)?.width ?? 128) + 22))
        const slotHeight = Math.max(100, ...members.map(item => (modelMap.get(item.modelId)?.height ?? 79) + 20))
        const columns = Math.max(1, Math.min(members.length, 2))
        const width = Math.max(300, columns * slotWidth + 24)
        const height = Math.max(150, Math.ceil(members.length / columns) * slotHeight + 50)
        layout[zone.id] = { x: horizontal, y: 360 }
        horizontal += width + 28
        members.forEach((item, member) => { layout[item.id] = { x: 16 + (member % columns) * slotWidth, y: 46 + Math.floor(member / columns) * slotHeight, group: zone.id } })
        return { ...zone, width, height }
      })
      const center = Math.max(horizontal, 700) / 2
      for (const [row, items] of rows) items.forEach((item, index) => {
        layout[item.id] = { x: Math.round(center - (items.length * 170) / 2 + index * 170), y: row * 115 }
      })
      return { ...state, layout, zones }
    })
    laterFit()
    notify('Topologia reorganizada · Ctrl+Z para desfazer')
  }
  function align(mode: 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom' | 'hspace' | 'vspace') {
    const items = selectedIds.flatMap(id => {
      const node = flow.getInternalNode(id)
      if (!node || node.type === 'zone') return []
      return [{ id, x: node.internals.positionAbsolute.x, y: node.internals.positionAbsolute.y, w: node.measured.width ?? 128, h: node.measured.height ?? 79 }]
    })
    if (items.length < 2) return
    const minX = Math.min(...items.map(item => item.x)), maxX = Math.max(...items.map(item => item.x + item.w))
    const minY = Math.min(...items.map(item => item.y)), maxY = Math.max(...items.map(item => item.y + item.h))
    const target = new Map<string, Point>()
    if (mode === 'hspace' || mode === 'vspace') {
      const horizontal = mode === 'hspace'
      const sorted = [...items].sort((a, b) => horizontal ? a.x - b.x : a.y - b.y)
      const total = sorted.reduce((sum, item) => sum + (horizontal ? item.w : item.h), 0)
      const gap = ((horizontal ? maxX - minX : maxY - minY) - total) / (sorted.length - 1)
      let cursor = horizontal ? minX : minY
      for (const item of sorted) {
        target.set(item.id, horizontal ? { x: cursor, y: item.y } : { x: item.x, y: cursor })
        cursor += (horizontal ? item.w : item.h) + gap
      }
    } else for (const item of items) {
      const x = mode === 'left' ? minX : mode === 'right' ? maxX - item.w : mode === 'hcenter' ? (minX + maxX) / 2 - item.w / 2 : item.x
      const y = mode === 'top' ? minY : mode === 'bottom' ? maxY - item.h : mode === 'vcenter' ? (minY + maxY) / 2 - item.h / 2 : item.y
      target.set(item.id, { x, y })
    }
    change(`${items.length} itens alinhados`, state => {
      const layout = { ...state.layout }
      for (const [id, point] of target) {
        const current = state.layout[id]
        const parent = current?.group ? state.layout[current.group] : { x: 0, y: 0 }
        layout[id] = { ...current, x: Math.round(point.x - parent.x), y: Math.round(point.y - parent.y) }
      }
      return { ...state, layout }
    })
  }
  function nudge(dx: number, dy: number) {
    const ids = selectedIds.length ? selectedIds : inspectedId ? [inspectedId] : selection?.type === 'note' ? [selection.id] : []
    if (!ids.length) return
    change('Posição ajustada', state => {
      const layout = { ...state.layout }
      for (const id of ids) if (layout[id]) layout[id] = { ...layout[id], x: layout[id].x + dx, y: layout[id].y + dy }
      return { ...state, layout }
    })
  }
  function save() {
    const ok = writeLocal(graphKey, topology)
    setStored(ok)
    if (ok) setSavedAt(Date.now())
    notify(ok ? 'Topologia salva neste navegador' : 'Não foi possível salvar no armazenamento local')
  }
  function download(url: string, name: string) {
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
  }
  function exportJson() {
    const file = new Blob([JSON.stringify({ format: 'network-studio', version: 2, organization: org, topology: topo, data: topology, models: models.filter(model => topology.devices.some(item => item.modelId === model.id)) }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(file)
    download(url, `network-studio-${org.id}-${topo.id}.json`)
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMenu('')
    notify('Topologia exportada em JSON')
  }
  async function exportPng() {
    setMenu('')
    const viewport = canvas.current?.querySelector<HTMLElement>('.react-flow__viewport')
    if (!viewport) return
    const bounds = flow.getNodesBounds(flow.getNodes())
    const width = Math.min(4000, Math.round(bounds.width + 160)), height = Math.min(3000, Math.round(bounds.height + 160))
    const view = getViewportForBounds(bounds, width, height, 0.2, 2, 0.05)
    try {
      const url = await toPng(viewport, {
        backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim() || '#0a1220', width, height, pixelRatio: 2,
        style: { width: `${width}px`, height: `${height}px`, transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` },
      })
      download(url, `network-studio-${org.id}-${topo.id}.png`)
      notify('Imagem da topologia exportada')
    } catch {
      notify('Não foi possível gerar a imagem')
    }
  }
  function importJson(file?: File) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result))
        const data: Topology = parsed.data ?? parsed.topology
        if (!Array.isArray(data?.devices) || !Array.isArray(data?.wires) || typeof data.layout !== 'object') throw new Error('formato')
        const missing = (parsed.models as Model[] | undefined)?.filter(model => !modelMap.has(model.id)) ?? []
        missing.forEach(model => addModel(model))
        change(`Importação de ${file.name}`, () => ({ ...data, zones: data.zones ?? [], notes: data.notes ?? [] }))
        laterFit()
        notify(`Topologia importada de ${file.name}`)
      } catch {
        notify('Arquivo inválido: use um JSON exportado pelo Network Studio')
      }
    }
    reader.readAsText(file)
  }
  async function fullscreen() {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await workspace.current?.requestFullscreen() }
    catch { notify('Tela cheia indisponível neste navegador') }
  }
  function openContext(event: ReactMouseEvent | MouseEvent, id?: string, wire?: string) {
    event.preventDefault()
    setContext({ x: Math.min(event.clientX, innerWidth - 232), y: Math.min(event.clientY, innerHeight - 290), id, wire, point: screenPoint(event.clientX, event.clientY) })
  }
  function setOverride(id: string, status?: Status) {
    setOverrides(current => {
      const next = { ...current }
      if (status) next[id] = status; else delete next[id]
      return next
    })
  }

  // Callbacks estáveis para o canvas: ele não re-renderiza quando o restante da tela muda.
  const latest = useRef<CanvasHandlers>(null!)
  latest.current = {
    nodeClick: node => inspect(node.type ?? 'device', node.id),
    edgeClick: id => inspect('wire', id),
    nodeDoubleClick: node => { if (edit && node.type === 'device') setDialog({ type: 'rename', id: node.id }) },
    context: (event, id, wire) => openContext(event, id, wire),
    paneClick: () => { setContext(undefined); setMenu('') },
    dragStop: dragged => persistDrag(dragged),
    connect: (connection: Connection) => handleConnect(connection),
    selection: (nodeIds, edgeIds) => { setSelectedIds(nodeIds); setSelectedEdges(edgeIds) },
  }
  const canvasHandlers = useMemo<CanvasHandlers>(() => ({
    nodeClick: node => latest.current.nodeClick(node), edgeClick: id => latest.current.edgeClick(id),
    nodeDoubleClick: node => latest.current.nodeDoubleClick(node), context: (event, id, wire) => latest.current.context(event, id, wire),
    paneClick: () => latest.current.paneClick(), dragStop: dragged => latest.current.dragStop(dragged),
    connect: connection => latest.current.connect(connection), selection: (nodeIds, edgeIds) => latest.current.selection(nodeIds, edgeIds),
  }), [])

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const key = event.key.toLowerCase()
      const command = event.ctrlKey || event.metaKey
      if (command && key === 'k') { event.preventDefault(); setPalette(value => !value); return }
      if (dialogRef.current || palette || (event.target instanceof HTMLElement && event.target.closest('input,select,textarea,[contenteditable]'))) return
      if (key === 'escape') { setContext(undefined); setMenu(''); if (port) setPort(undefined); else if (statusFilter) setStatusFilter(undefined); else setSelection(undefined) }
      if (command && key === 's') { event.preventDefault(); save() }
      if (edit && command && (key === 'z' || key === 'y')) { event.preventDefault(); dispatch({ type: key === 'y' || event.shiftKey ? 'redo' : 'undo' }) }
      if (edit && command && key === 'd') { event.preventDefault(); duplicate(selectedIds.length ? selectedIds : inspectedId ? [inspectedId] : []) }
      if (edit && command && key === 'a') { event.preventDefault(); canvasApi.current?.selectAll() }
      if (edit && (key === 'delete' || key === 'backspace')) {
        const ids = selectedIds.length ? selectedIds : !selectedEdges.length && selection && selection.type !== 'wire' ? [selection.id] : []
        const wires = selectedEdges.length ? selectedEdges : !ids.length && chosenWire ? [chosenWire.id] : []
        if (ids.length || wires.length) { event.preventDefault(); remove(ids, wires) }
      }
      if (edit && key === 'f2' && inspectedId) { event.preventDefault(); setDialog({ type: 'rename', id: inspectedId }) }
      if (edit && key.startsWith('arrow')) {
        const step = event.shiftKey ? 1 : 10
        event.preventDefault()
        nudge(key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0, key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0)
      }
      if (!command && key === 'f') fit()
      if (!command && key === '/') { event.preventDefault(); setPalette(true) }
      if (!command && key === 'e') setEdit(true)
      if (!command && key === 'v') setEdit(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  })

  const counts = useMemo(() => {
    const result: Record<Status, number> = { online: 0, offline: 0, alert: 0, unknown: 0 }
    for (const item of topology.devices) result[statusOf(item.id)]++
    return result
  }, [topology.devices, statusOf])
  const inspector = Boolean((device && deviceModel) || chosenWire || annotation)
  const closeInspector = () => { setSelection(undefined); setPort(undefined) }
  const multi = selectedIds.filter(id => topology.devices.some(item => item.id === id) || topology.notes.some(item => item.id === id))
  const contextDevice = topology.devices.find(item => item.id === context?.id)

  return <div className={`studio ${edit ? 'editing' : 'viewing'}`} ref={workspace} onClick={() => { if (context) setContext(undefined); if (menu) setMenu('') }}>
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><Network size={22} strokeWidth={1.85} /></div><div><strong>Network Studio</strong><span>HT RMM <i /> INFRAESTRUTURA</span></div></div>
      <div className="topbar-context">
        <div className="switch-wrap">
          <button className="org-switch" type="button" aria-label="Selecionar organização" aria-expanded={menu === 'org'} onClick={event => { event.stopPropagation(); setMenu(menu === 'org' ? '' : 'org') }}><span className="org-icon">{org.initials}</span><span><small>Organização</small><strong>{org.name}</strong></span><ChevronDown size={15} /></button>
          {menu === 'org' && <div className="popover org-popover" role="menu" onClick={event => event.stopPropagation()}><div className="popover-label">Organizações · demonstração</div>{orgs.map(item => <button type="button" role="menuitem" key={item.id} onClick={() => { setMenu(''); selectOrg(item.id) }}><span className="org-icon small">{item.initials}</span><span>{item.name}<small>{item.site}</small></span>{item.id === org.id && <Check size={15} className="check" />}</button>)}</div>}
        </div>
        <ChevronRight size={14} className="context-sep" />
        <div className="switch-wrap">
          <button className="org-switch topology-switch" type="button" aria-label="Selecionar topologia" aria-expanded={menu === 'topology'} onClick={event => { event.stopPropagation(); setMenu(menu === 'topology' ? '' : 'topology') }}><span className="org-icon"><MapIcon size={15} /></span><span><small>Topologia</small><strong>{topo.name}</strong></span><ChevronDown size={15} /></button>
          {menu === 'topology' && <div className="popover org-popover" role="menu" onClick={event => event.stopPropagation()}>
            <div className="popover-label">Topologias de {org.name}</div>
            {topologies.map(item => <button type="button" role="menuitem" key={item.id} onClick={() => { setMenu(''); topologyActions.select(item.id) }}><MapIcon size={15} /><span>{item.name}<small>{item.description}</small></span>{item.id === topo.id && <Check size={15} className="check" />}</button>)}
            <div className="popover-divider" />
            <button type="button" role="menuitem" onClick={() => { setMenu(''); setDialog({ type: 'topology' }) }}><Plus size={15} />Nova topologia…</button>
            <button type="button" role="menuitem" disabled={topologies.length < 2} onClick={() => { setMenu(''); if (confirm(`Excluir a topologia "${topo.name}"? Esta ação não pode ser desfeita.`)) topologyActions.remove(topo.id) }}><Trash2 size={15} />Excluir esta topologia</button>
          </div>}
        </div>
      </div>
      <div className="topbar-actions">
        <button type="button" className="search-trigger" onClick={() => setPalette(true)} aria-label="Buscar equipamento no mapa"><Search size={15} /><span>Buscar no mapa</span><kbd>Ctrl K</kbd></button>
        <button type="button" className="button discovery-button" onClick={() => setDialog({ type: 'discovery' })}><Radar size={16} /><span>Descobrir dispositivos</span></button>
        <div className="switch-wrap">
          <button type="button" className="button export-button" aria-expanded={menu === 'export'} onClick={event => { event.stopPropagation(); setMenu(menu === 'export' ? '' : 'export') }}><Download size={16} /><span>Exportar</span><ChevronDown size={13} /></button>
          {menu === 'export' && <div className="popover export-popover" role="menu" onClick={event => event.stopPropagation()}>
            <button type="button" role="menuitem" onClick={() => void exportPng()}><ImageDown size={15} /><span>Imagem PNG<small>Mapa completo em alta resolução</small></span></button>
            <button type="button" role="menuitem" onClick={exportJson}><FileJson size={15} /><span>Arquivo JSON<small>Topologia, conexões e modelos usados</small></span></button>
            <div className="popover-divider" />
            <button type="button" role="menuitem" disabled={!edit} onClick={() => { setMenu(''); importInput.current?.click() }}><Upload size={15} /><span>Importar JSON…<small>Substitui o mapa atual (com desfazer)</small></span></button>
          </div>}
          <input ref={importInput} type="file" accept="application/json,.json" hidden onChange={event => { importJson(event.target.files?.[0]); event.target.value = '' }} />
        </div>
        <span className="toolbar-divider" />
        <button type="button" className="icon-btn" aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'} title={theme === 'dark' ? 'Tema claro' : 'Tema escuro'} onClick={toggleTheme}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
        <button type="button" className="icon-btn" aria-label={full ? 'Sair da tela cheia' : 'Tela cheia'} title={full ? 'Sair da tela cheia' : 'Tela cheia'} onClick={() => void fullscreen()}>{full ? <Minimize size={17} /> : <Maximize size={17} />}</button>
        <div className="account-mark" title="Técnico (demonstração)">TD</div>
      </div>
    </header>

    <div className="workspace-header">
      <div className="workspace-heading">
        <div className="crumb"><Layers3 size={13} /><span>Infraestrutura</span><ChevronRight size={12} /><span>{org.name}</span><ChevronRight size={12} /><span>Mapa de rede</span></div>
        <div className="workspace-title"><h1>{topo.name}</h1><span className="demo-badge"><i /> Dados demonstrativos</span></div>
      </div>
      <div className="workspace-actions">
        <div className="mode-switch" role="group" aria-label="Modo do mapa">
          <button className={!edit ? 'active' : ''} type="button" aria-pressed={!edit} title="Modo visualização (V)" onClick={() => setEdit(false)}><Eye size={15} /><span>Visualizar</span></button>
          <button className={edit ? 'active' : ''} type="button" aria-pressed={edit} title="Modo edição (E)" onClick={() => setEdit(true)}><MousePointer2 size={15} /><span>Editar</span></button>
        </div>
        <div className="history-actions">
          <button type="button" className="icon-btn" aria-label="Desfazer" title={history.before.length ? `Desfazer: ${history.before.at(-1)!.label} (Ctrl+Z)` : 'Desfazer (Ctrl+Z)'} disabled={!edit || !history.before.length} onClick={() => dispatch({ type: 'undo' })}><Undo2 size={18} /></button>
          <button type="button" className="icon-btn" aria-label="Refazer" title={history.after.length ? `Refazer: ${history.after[0].label} (Ctrl+Y)` : 'Refazer (Ctrl+Y)'} disabled={!edit || !history.after.length} onClick={() => dispatch({ type: 'redo' })}><Redo2 size={18} /></button>
          <div className="switch-wrap">
            <button type="button" className={`icon-btn ${menu === 'history' ? 'toggled' : ''}`} aria-label="Histórico de alterações" title="Histórico de alterações" aria-expanded={menu === 'history'} onClick={event => { event.stopPropagation(); setMenu(menu === 'history' ? '' : 'history') }}><HistoryIcon size={18} /></button>
            {menu === 'history' && <div className="popover history-popover" onClick={event => event.stopPropagation()}>
              <div className="popover-label">Histórico de alterações · {topo.name}</div>
              {!history.log.length && <p className="subtle history-empty">Nenhuma alteração registrada nesta topologia.</p>}
              <ol className="history-list">{history.log.slice(0, 30).map(item => <li key={item.id}><span>{item.label}</span><time dateTime={new Date(item.at).toISOString()}>{ago(item.at)}</time></li>)}</ol>
            </div>}
          </div>
        </div>
        <button type="button" className="button primary save-button" onClick={save} title="Salvar (Ctrl+S)"><Save size={15} /><span>Salvar</span></button>
      </div>
    </div>

    <div className="work-area">
      {library && <aside className="panel library-panel" aria-label="Biblioteca de equipamentos"><Library models={models} custom={custom} edit={edit} onAdd={item => addModelAt(item, screenPoint())} onModel={() => setDialog({ type: 'model' })} onRemoveModel={id => {
        if (Object.keys(localStorage).some(key => { try { return key.includes('.graph.') && (localStorage.getItem(key) ?? '').includes(`"modelId":"${id}"`) } catch { return false } })) notify('Modelo em uso em alguma topologia: remova os equipamentos antes')
        else { removeModel(id); notify('Modelo removido da biblioteca') }
      }} close={() => setLibrary(false)} /></aside>}

      <main className="canvas" ref={canvas} aria-label="Canvas da topologia" onDrop={onDrop} onDragOver={event => { if (edit) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy' } }}>
        <FlowCanvas baseNodes={baseNodes} topology={topology} models={modelMap} handlers={canvasHandlers} api={canvasApi}
          active={chosenWire?.id ?? selectedPortWire?.id} device={inspectedId} path={path} labels={labels} focus={focus}
          edit={edit} snap={snap} minimap={map} theme={theme} fitOptions={fitOptions} />
        {!topology.devices.length && !topology.zones.length && <div className="canvas-empty"><Network size={30} /><strong>Topologia vazia</strong><p>Arraste equipamentos da biblioteca, use <b>Descobrir dispositivos</b> ou importe um JSON.</p></div>}
        <div className="canvas-top">
          <div className="canvas-title">{!library && <button type="button" className="icon-btn" title="Abrir biblioteca" aria-label="Abrir biblioteca" onClick={() => setLibrary(true)}><PanelLeftOpen size={17} /></button>}<span className="canvas-title-icon"><Network size={14} /></span><strong>Mapa físico</strong><span className="canvas-title-separator" /><span className="canvas-total">{topology.devices.length} equipamentos · {topology.wires.length} conexões</span></div>
          {multi.length > 1 && edit && <div className="align-bar" role="toolbar" aria-label="Alinhar seleção">
            <span>{multi.length} selecionados</span>
            <button type="button" className="icon-btn" title="Alinhar à esquerda" aria-label="Alinhar à esquerda" onClick={() => align('left')}><AlignStartVertical size={15} /></button>
            <button type="button" className="icon-btn" title="Centralizar horizontalmente" aria-label="Centralizar horizontalmente" onClick={() => align('hcenter')}><AlignCenterVertical size={15} /></button>
            <button type="button" className="icon-btn" title="Alinhar à direita" aria-label="Alinhar à direita" onClick={() => align('right')}><AlignEndVertical size={15} /></button>
            <span className="toolbar-divider" />
            <button type="button" className="icon-btn" title="Alinhar ao topo" aria-label="Alinhar ao topo" onClick={() => align('top')}><AlignStartHorizontal size={15} /></button>
            <button type="button" className="icon-btn" title="Centralizar verticalmente" aria-label="Centralizar verticalmente" onClick={() => align('vcenter')}><AlignCenterHorizontal size={15} /></button>
            <button type="button" className="icon-btn" title="Alinhar à base" aria-label="Alinhar à base" onClick={() => align('bottom')}><AlignEndHorizontal size={15} /></button>
            <span className="toolbar-divider" />
            <button type="button" className="icon-btn" title="Distribuir horizontalmente" aria-label="Distribuir horizontalmente" disabled={multi.length < 3} onClick={() => align('hspace')}><AlignHorizontalSpaceAround size={15} /></button>
            <button type="button" className="icon-btn" title="Distribuir verticalmente" aria-label="Distribuir verticalmente" disabled={multi.length < 3} onClick={() => align('vspace')}><AlignVerticalSpaceAround size={15} /></button>
            <span className="toolbar-divider" />
            <button type="button" className="icon-btn" title="Duplicar (Ctrl+D)" aria-label="Duplicar seleção" onClick={() => duplicate(multi)}><Copy size={15} /></button>
            <button type="button" className="icon-btn danger" title="Excluir (Del)" aria-label="Excluir seleção" onClick={() => remove(multi)}><Trash2 size={15} /></button>
          </div>}
          <div className="canvas-tools" aria-label="Ferramentas do canvas">
            <button type="button" className="icon-btn" title="Novo agrupamento (setor, rack, ambiente)" aria-label="Novo agrupamento" disabled={!edit} onClick={() => addAnnotation('zone')}><Layers3 size={16} /></button>
            <button type="button" className="icon-btn" title="Nova anotação" aria-label="Nova anotação" disabled={!edit} onClick={() => addAnnotation('note')}><StickyNote size={16} /></button>
            <button type="button" className="icon-btn" title="Nova conexão" aria-label="Nova conexão" disabled={!edit} onClick={() => makeWire(inspectedId)}><Spline size={16} /></button>
            <span className="toolbar-divider" />
            <button type="button" className={`icon-btn ${labels ? 'toggled' : ''}`} title="Identificação das portas nos cabos" aria-label="Rótulos das portas" aria-pressed={labels} onClick={() => setLabels(!labels)}><Cable size={16} /></button>
            <button type="button" className={`icon-btn ${showPath ? 'toggled' : ''}`} title="Destacar caminho até a internet" aria-label="Caminho até a internet" aria-pressed={showPath} onClick={() => setShowPath(!showPath)}><Route size={16} /></button>
            <button type="button" className={`icon-btn ${snap ? 'toggled' : ''}`} title="Alinhar à grade" aria-label="Alinhar à grade" aria-pressed={snap} onClick={() => setSnap(!snap)}><Grid3x3 size={16} /></button>
            <div className="switch-wrap">
              <button type="button" className={`icon-btn ${menu === 'map' ? 'toggled' : ''}`} title="Mais opções do mapa" aria-expanded={menu === 'map'} aria-label="Configurações do mapa" onClick={event => { event.stopPropagation(); setMenu(menu === 'map' ? '' : 'map') }}><Settings2 size={16} /></button>
              {menu === 'map' && <div className="popover map-menu" onClick={event => event.stopPropagation()}>
                <button type="button" onClick={() => setMap(!map)}><Focus size={15} />Minimapa {map && <Check size={15} className="check" />}</button>
                <button type="button" onClick={() => setShowLegend(!showLegend)}><Activity size={15} />Legenda {showLegend && <Check size={15} className="check" />}</button>
                <div className="popover-divider" />
                <button type="button" disabled={!edit} onClick={() => { organize(); setMenu('') }}><Network size={15} />Organizar automaticamente</button>
                <button type="button" onClick={() => { setMenu(''); setDialog({ type: 'reset' }) }}><RotateCcw size={15} />Restaurar dados demonstrativos…</button>
              </div>}
            </div>
          </div>
        </div>
        <div className="canvas-bottom">
          <div className="zoom-control">
            <button type="button" className="icon-btn" aria-label="Diminuir zoom" title="Diminuir zoom" onClick={() => void flow.zoomOut({ duration: 180 })}><Minus size={16} /></button>
            <ZoomValue />
            <button type="button" className="icon-btn" aria-label="Aumentar zoom" title="Aumentar zoom" onClick={() => void flow.zoomIn({ duration: 180 })}><Plus size={16} /></button>
            <span className="toolbar-divider" />
            <button type="button" className="icon-btn fit-button" aria-label="Centralizar mapa" title="Centralizar mapa (F)" onClick={() => fit()}><Focus size={16} /></button>
          </div>
          {showLegend && <div className="wire-legend">
            <span className="legend-detected"><i />Detectada</span><span className="legend-manual"><i />Confirmada</span><span className="legend-assumed"><i />Presumida</span><span className="legend-unknown"><i />Não identificada</span>
            <span className="legend-sep" />
            {(['Fibra óptica', 'Wi-Fi', 'VPN', 'Alimentação elétrica'] as const).map(item => <span key={item} className="legend-medium"><i style={{ borderColor: mediumStyles[item].color, borderTopStyle: item === 'Wi-Fi' ? 'dotted' : item === 'VPN' ? 'dashed' : 'solid' }} />{item === 'Alimentação elétrica' ? 'Energia' : item === 'Fibra óptica' ? 'Fibra' : item}</span>)}
          </div>}
        </div>
      </main>
      {inspector && <aside className="panel inspector-panel" aria-label="Painel de detalhes" style={{ width: inspectorWidth }}>
        <div className="panel-resizer" role="separator" aria-orientation="vertical" aria-label="Largura do painel de detalhes" tabIndex={0}
          onKeyDown={event => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            const width = Math.max(320, Math.min(620, inspectorWidth + (event.key === 'ArrowLeft' ? 20 : -20)))
            setInspectorWidth(width)
            writeLocal('inspector-width', width)
          }} onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
          onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) setInspectorWidth(Math.max(320, Math.min(620, window.innerWidth - event.clientX))) }}
          onPointerUp={() => writeLocal('inspector-width', inspectorWidth)} />
        {device && deviceModel && <DeviceInspector key={device.id} device={device} model={deviceModel} topology={topology} models={modelMap} orgId={org.id} edit={edit} portId={port} health={health}
          selectPort={setPort} navigate={navigate} close={closeInspector} editWire={id => inspect('wire', id)} addWire={sourcePort => makeWire(device.id, '', sourcePort)} saveWire={saveWire}
          saveDevice={item => { change(`${item.name} editado`, state => ({ ...state, devices: state.devices.map(current => current.id === item.id ? item : current) })); notify('Equipamento salvo') }}
          removeDevice={() => remove([device.id])} setOverride={status => setOverride(device.id, status)} notify={notify} />}
        {chosenWire && <><InspectorHeader title="Detalhes da conexão" onClose={closeInspector} /><div className="inspector-body">
          <section className="inspector-section"><WireSummary wire={chosenWire} topology={topology} models={modelMap} navigate={navigate} /></section>
          <div className="inspector-section"><WireForm key={chosenWire.id + JSON.stringify(chosenWire)} wire={chosenWire} topology={topology} models={modelMap} editable={edit} submit={saveWire} remove={() => remove([], [chosenWire.id])} /></div>
        </div></>}
        {annotation && <><InspectorHeader title={'name' in annotation ? 'Agrupamento' : 'Anotação'} onClose={closeInspector} /><div className="inspector-body"><AnnotationForm key={annotation.id + JSON.stringify(annotation)} annotation={annotation} editable={edit} save={saveAnnotation} remove={() => remove([annotation.id])} /></div></>}
      </aside>}
    </div>

    <footer className="statusbar">
      <div className="statusbar-main"><span className="status-save" title={new Date(savedAt).toLocaleString('pt-BR')}><span className={`status-dot ${stored ? 'status-online' : 'status-offline'}`} />{stored ? `Salvo localmente · ${ago(savedAt)}` : 'Falha ao salvar'}</span><i /><span>{org.name} · {topo.name}</span></div>
      <div className="statusbar-counts" role="group" aria-label="Filtrar por status">
        {(['online', 'offline', 'alert', 'unknown'] as Status[]).map(item => <button type="button" key={item} className={statusFilter === item ? 'active' : ''} aria-pressed={statusFilter === item} title={`Destacar equipamentos: ${statuses[item]}`} onClick={() => setStatusFilter(statusFilter === item ? undefined : item)}><i className={`status-dot status-${item}`} />{counts[item]} {item === 'alert' ? 'em atenção' : item === 'unknown' ? 'sem coleta' : item}</button>)}
        <span className="simulated-note">monitoramento simulado</span>
      </div>
      <button className="link-button" type="button" onClick={() => setDialog({ type: 'help' })}><CircleHelp size={14} />Atalhos</button>
    </footer>

    {context && <div className="popover context-menu" style={{ top: context.y, left: context.x }} onClick={event => event.stopPropagation()}>
      {context.wire ? <><button type="button" onClick={() => { inspect('wire', context.wire!); setContext(undefined) }}><Cable size={15} />Detalhes da conexão</button><button type="button" disabled={!edit} onClick={() => remove([], [context.wire!])}><Trash2 size={15} />Excluir conexão</button></>
        : context.id ? <>
          <div className="popover-label">{contextDevice?.name ?? 'Item'}</div>
          <button type="button" onClick={() => { const id = context.id!; if (topology.devices.some(item => item.id === id)) navigate(id); else inspect(topology.zones.some(item => item.id === id) ? 'zone' : 'note', id); setContext(undefined) }}><Focus size={15} />Abrir detalhes</button>
          {contextDevice && <>
            <button type="button" disabled={!edit} onClick={() => { setDialog({ type: 'rename', id: contextDevice.id }); setContext(undefined) }}><Pencil size={15} />Renomear<kbd>F2</kbd></button>
            <button type="button" disabled={!edit} onClick={() => { makeWire(context.id); setContext(undefined) }}><Cable size={15} />Conectar a…</button>
            <button type="button" disabled={!edit} onClick={() => duplicate([context.id!])}><Copy size={15} />Duplicar<kbd>Ctrl D</kbd></button>
            {contextDevice.rmmId && <button type="button" onClick={() => { notify(`Abrir ${contextDevice.name} no RMM · ação demonstrativa`); setContext(undefined) }}><Activity size={15} />Abrir no RMM</button>}
          </>}
          <div className="popover-divider" />
          <button type="button" className="danger" disabled={!edit} onClick={() => remove([context.id!])}><Trash2 size={15} />Remover do mapa<kbd>Del</kbd></button></>
        : <><button type="button" disabled={!edit} onClick={() => addAnnotation('zone', context.point)}><Layers3 size={15} />Novo agrupamento aqui</button><button type="button" disabled={!edit} onClick={() => addAnnotation('note', context.point)}><StickyNote size={15} />Nova anotação aqui</button><div className="popover-divider" /><button type="button" disabled={!edit} onClick={() => { organize(); setContext(undefined) }}><Network size={15} />Organizar automaticamente</button><button type="button" onClick={() => { fit(); setContext(undefined) }}><Focus size={15} />Centralizar mapa<kbd>F</kbd></button></>}
    </div>}
    {palette && <Palette topology={topology} models={modelMap} statusOf={statusOf} close={() => setPalette(false)} pick={(id, portId) => { setPalette(false); navigate(id, portId) }} />}
    {toast && <div className="toast" role="status"><Check size={17} /><span>{toast}</span><button type="button" className="icon-btn quiet" aria-label="Dispensar notificação" onClick={() => setToast('')}><X size={15} /></button></div>}
    {dialog?.type === 'model' && <Modal title="Criar modelo de equipamento" subtitle="O modelo fica na biblioteca global, disponível para todas as organizações." wide close={() => setDialog(undefined)}><ModelEditor close={() => setDialog(undefined)} save={model => { if (!addModel(model)) return false; setDialog(undefined); setLibrary(true); notify(`${model.name} adicionado à biblioteca`); return true }} /></Modal>}
    {dialog?.type === 'wire' && <Modal title="Nova conexão" subtitle="Selecione os equipamentos e as portas. Uma ponta pode ficar sem porta identificada." close={() => setDialog(undefined)}><div className="modal-form"><WireForm wire={dialog.wire} topology={topology} models={modelMap} editable={edit} submit={saveWire} /></div></Modal>}
    {dialog?.type === 'device' && <Modal title="Adicionar equipamento" subtitle={`${dialog.model.vendor} · ${dialog.model.model} · ${categories[dialog.model.kind]}`} close={() => setDialog(undefined)}><AddDeviceForm model={dialog.model} orgId={org.id} linked={new Set(topology.devices.flatMap(item => item.rmmId ? [item.rmmId] : []))} close={() => setDialog(undefined)} submit={(name, rmmId) => addDevice(dialog.model, dialog.point, name, rmmId)} /></Modal>}
    {dialog?.type === 'discovery' && <Modal title="Descobrir dispositivos" subtitle={`${org.name} · ${topo.name} · descoberta simulada`} wide close={() => setDialog(undefined)}><Discovery orgId={org.id} topology={topology} models={modelMap} approve={approve} close={() => setDialog(undefined)} /></Modal>}
    {dialog?.type === 'rename' && <RenameDialog device={topology.devices.find(item => item.id === dialog.id)} close={() => setDialog(undefined)} save={name => { const target = topology.devices.find(item => item.id === dialog.id); if (target) change(`Renomeado para ${name}`, state => ({ ...state, devices: state.devices.map(item => item.id === target.id ? { ...item, name } : item) })); setDialog(undefined) }} />}
    {dialog?.type === 'topology' && <TopologyDialog close={() => setDialog(undefined)} create={(name, copy) => { setDialog(undefined); topologyActions.create(name, copy ? topology : undefined) }} rename={name => { topologyActions.rename(topo.id, name); setDialog(undefined); notify('Topologia renomeada') }} current={topo.name} />}
    {dialog?.type === 'reset' && <Modal title="Restaurar dados demonstrativos" subtitle="Escolha o que deseja restaurar." close={() => setDialog(undefined)}><div className="modal-form reset-options">
      <button type="button" className="choice wide-choice" onClick={() => {
        change('Topologia restaurada', () => demoTopology(org.id, topo.id)); setOverrides({}); setDialog(undefined)
        if (topology.devices.some(item => item.id === 'gateway')) inspect('device', 'gateway'); laterFit(); notify('Topologia restaurada · Ctrl+Z para desfazer')
      }}><RotateCcw size={18} /><strong>Somente esta topologia</strong><small>Equipamentos, conexões e posições de “{topo.name}” voltam ao original. Pode ser desfeito.</small></button>
      <button type="button" className="choice wide-choice danger" onClick={() => topologyActions.resetAll()}><Trash2 size={18} /><strong>Todos os dados do protótipo</strong><small>Restaura as três organizações, remove modelos personalizados, simulações e preferências. Não pode ser desfeito.</small></button>
    </div></Modal>}
    {dialog?.type === 'help' && <Modal title="Atalhos de teclado" close={() => setDialog(undefined)}><dl className="modal-form shortcut-list">
      {([['Buscar equipamento', ['Ctrl', 'K']], ['Seleção por área', ['Shift', 'arrastar']], ['Adicionar à seleção', ['Ctrl', 'clique']], ['Mover seleção', ['←', '↑', '→', '↓']], ['Desfazer / refazer', ['Ctrl', 'Z', '/', 'Y']], ['Duplicar', ['Ctrl', 'D']], ['Renomear', ['F2']], ['Excluir', ['Del']], ['Selecionar todos', ['Ctrl', 'A']], ['Salvar', ['Ctrl', 'S']], ['Centralizar mapa', ['F']], ['Modo editar / visualizar', ['E', '/', 'V']], ['Fechar painel / limpar', ['Esc']]] as const).map(([label, keys]) => <div key={label}><dt>{label}</dt><dd>{keys.map((key, i) => key === '/' || key === 'arrastar' || key === 'clique' ? <span key={i}> {key} </span> : <kbd key={i}>{key}</kbd>)}</dd></div>)}
    </dl></Modal>}
  </div>
}

/** Lê o zoom direto do store do React Flow: o restante da tela não re-renderiza durante pan/zoom. */
function ZoomValue() {
  const zoom = useStore(state => Math.round(state.transform[2] * 100))
  return <output aria-label="Zoom atual">{zoom}%</output>
}

function Palette({ topology, models, statusOf, close, pick }: { topology: Topology; models: Map<string, Model>; statusOf: (id: string) => Status; close: () => void; pick: (id: string, port?: string) => void }) {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const results = useMemo(() => {
    const term = fold(query.trim())
    return topology.devices.map(device => {
      const model = models.get(device.modelId)
      const text = fold(`${device.name} ${device.ip} ${device.mac} ${model?.vendor} ${model?.model} ${model ? categories[model.kind] : ''} ${device.location}`)
      return { device, model, score: !term ? 1 : text.includes(term) ? (fold(device.name).startsWith(term) ? 3 : 2) : 0 }
    }).filter(item => item.score).sort((a, b) => b.score - a.score || a.device.name.localeCompare(b.device.name)).slice(0, 9)
  }, [query, topology, models])
  useEffect(() => setIndex(0), [query])
  return <div className="palette-backdrop" onClick={close}>
    <div className="palette" role="dialog" aria-label="Buscar equipamento" onClick={event => event.stopPropagation()}>
      <div className="palette-input"><Search size={17} /><input autoFocus placeholder="Nome, IP, MAC, modelo ou setor…" value={query} aria-label="Buscar equipamento" onChange={event => setQuery(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Escape') close()
          if (event.key === 'ArrowDown') { event.preventDefault(); setIndex(value => Math.min(results.length - 1, value + 1)) }
          if (event.key === 'ArrowUp') { event.preventDefault(); setIndex(value => Math.max(0, value - 1)) }
          if (event.key === 'Enter' && results[index]) pick(results[index].device.id)
        }} /><kbd>Esc</kbd></div>
      <div className="palette-results" role="listbox">
        {results.map((item, i) => <button type="button" role="option" aria-selected={i === index} key={item.device.id} className={i === index ? 'active' : ''} onMouseEnter={() => setIndex(i)} onClick={() => pick(item.device.id)}>
          <i className={`status-dot status-${statusOf(item.device.id)}`} />
          <span><strong>{item.device.name}</strong><small>{item.model ? `${item.model.vendor} ${item.model.model}` : ''}{item.device.location ? ` · ${item.device.location}` : ''}</small></span>
          <span className="mono">{item.device.ip || '—'}</span>
        </button>)}
        {!results.length && <p className="subtle">Nenhum equipamento encontrado.</p>}
      </div>
      <div className="palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> navegar</span><span><kbd>Enter</kbd> localizar no mapa</span><span>{topology.devices.length} equipamentos · {mediums.length} tipos de conexão</span></div>
    </div>
  </div>
}

function RenameDialog({ device, close, save }: { device?: Device; close: () => void; save: (name: string) => void }) {
  const [name, setName] = useState(device?.name ?? '')
  if (!device) return null
  return <Modal title="Renomear equipamento" subtitle={device.name} close={close}><form className="modal-form editor-form" onSubmit={event => { event.preventDefault(); if (name.trim()) save(name.trim()) }}>
    <label className="field"><span>Novo nome</span><input autoFocus value={name} onChange={event => setName(event.target.value)} onFocus={event => event.target.select()} /></label>
    <div className="form-actions"><button type="button" className="button" onClick={close}>Cancelar</button><button type="submit" className="button primary">Renomear</button></div>
  </form></Modal>
}

function TopologyDialog({ close, create, rename, current }: { close: () => void; create: (name: string, copy: boolean) => void; rename: (name: string) => void; current: string }) {
  const [name, setName] = useState('')
  const [mode, setMode] = useState<'blank' | 'copy' | 'rename'>('blank')
  return <Modal title={mode === 'rename' ? 'Renomear topologia' : 'Nova topologia'} subtitle="Cada organização pode documentar várias topologias (sedes, filiais, CFTV, racks)." close={close}>
    <form className="modal-form editor-form" onSubmit={event => { event.preventDefault(); if (!name.trim()) return; if (mode === 'rename') rename(name.trim()); else create(name.trim(), mode === 'copy') }}>
      <div className="segmented" role="radiogroup" aria-label="Tipo">
        <button type="button" role="radio" aria-checked={mode === 'blank'} className={mode === 'blank' ? 'active' : ''} onClick={() => setMode('blank')}>Em branco</button>
        <button type="button" role="radio" aria-checked={mode === 'copy'} className={mode === 'copy' ? 'active' : ''} onClick={() => setMode('copy')}>Copiar atual</button>
        <button type="button" role="radio" aria-checked={mode === 'rename'} className={mode === 'rename' ? 'active' : ''} onClick={() => { setMode('rename'); setName(current) }}>Renomear atual</button>
      </div>
      <label className="field"><span>Nome</span><input autoFocus required placeholder="Ex. Filial Campinas · Rack 02" value={name} onChange={event => setName(event.target.value)} /></label>
      <div className="form-actions"><button type="button" className="button" onClick={close}>Cancelar</button><button type="submit" className="button primary">{mode === 'rename' ? 'Renomear' : 'Criar topologia'}</button></div>
    </form>
  </Modal>
}
