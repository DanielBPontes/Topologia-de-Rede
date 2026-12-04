/*
 * Canvas isolado do restante da tela.
 *
 * O estado dos nós (posição durante o arraste, seleção) vive aqui dentro. Assim, cada movimento do mouse
 * re-renderiza apenas o canvas e os cabos afetados, e não a sidebar, a biblioteca e os painéis.
 */
import { memo, useEffect, useMemo, useState, type MouseEvent as ReactMouseEvent, type RefObject } from 'react'
import {
  Background, BackgroundVariant, ConnectionMode, MiniMap, ReactFlow, SelectionMode, applyNodeChanges,
  type Connection, type Edge, type FitViewOptions, type NodeChange, type EdgeChange,
} from '@xyflow/react'
import { edgeTypes, graphEdges, miniColor, nodeTypes, type StudioNode } from './Graph'
import type { Model, Topology } from './domain'

export type CanvasHandlers = {
  nodeClick: (node: StudioNode) => void
  edgeClick: (id: string) => void
  nodeDoubleClick: (node: StudioNode) => void
  context: (event: ReactMouseEvent | MouseEvent, id?: string, wire?: string) => void
  paneClick: () => void
  dragStop: (nodes: StudioNode[]) => void
  connect: (connection: Connection) => void
  selection: (nodeIds: string[], edgeIds: string[]) => void
}
export type CanvasApi = { clear: () => void; selectAll: () => void }

type Props = {
  baseNodes: StudioNode[]; topology: Topology; models: Map<string, Model>; handlers: CanvasHandlers; api: RefObject<CanvasApi | null>
  active?: string; device?: string; path: Set<string>; labels: boolean; focus?: Set<string>
  edit: boolean; snap: boolean; minimap: boolean; theme: 'dark' | 'light'; fitOptions: FitViewOptions
}

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id, index) => id === b[index])

export const FlowCanvas = memo(function FlowCanvas({ baseNodes, topology, models, handlers, api, active, device, path, labels, focus, edit, snap, minimap, theme, fitOptions }: Props) {
  const [nodes, setNodes] = useState(baseNodes)
  const [selectedEdges, setSelectedEdges] = useState<Set<string>>(() => new Set())

  // Novo estado da topologia: substitui os nós preservando a seleção atual.
  useEffect(() => {
    setNodes(previous => {
      const selected = new Set(previous.filter(node => node.selected).map(node => node.id))
      return selected.size ? baseNodes.map(node => selected.has(node.id) ? { ...node, selected: true } : node) : baseNodes
    })
  }, [baseNodes])

  // Cabos roteados a partir das posições ao vivo: acompanham o equipamento enquanto ele é arrastado.
  const edges = useMemo(() => graphEdges(topology, models, nodes, { active, device, path, labels, focus, selected: selectedEdges }),
    [topology, models, nodes, active, device, path, labels, focus, selectedEdges])

  // Informa a seleção ao restante da tela somente quando ela muda (não a cada quadro do arraste).
  const nodeIds = useMemo(() => nodes.filter(node => node.selected).map(node => node.id), [nodes])
  const [reported, setReported] = useState<string[]>([])
  const edgeIds = useMemo(() => [...selectedEdges].sort(), [selectedEdges])
  useEffect(() => {
    if (sameIds(nodeIds, reported)) return
    setReported(nodeIds)
  }, [nodeIds, reported])
  useEffect(() => { handlers.selection(reported, edgeIds) }, [reported, edgeIds, handlers])

  useEffect(() => {
    api.current = {
      clear: () => {
        setNodes(previous => previous.some(node => node.selected) ? previous.map(node => node.selected ? { ...node, selected: false } : node) : previous)
        setSelectedEdges(previous => previous.size ? new Set() : previous)
      },
      selectAll: () => setNodes(previous => previous.map(node => node.type === 'device' ? { ...node, selected: true } : node)),
    }
  }, [api])

  function onNodesChange(changes: NodeChange<StudioNode>[]) {
    if (changes.length) setNodes(previous => applyNodeChanges(changes, previous))
  }
  function onEdgesChange(changes: EdgeChange<Edge>[]) {
    const selects = changes.filter(item => item.type === 'select')
    if (!selects.length) return
    setSelectedEdges(previous => {
      const next = new Set(previous)
      for (const item of selects) if (item.selected) next.add(item.id); else next.delete(item.id)
      return next.size === previous.size && [...next].every(id => previous.has(id)) ? previous : next
    })
  }

  return <ReactFlow<StudioNode> nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
    onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
    onNodeClick={(_, node) => handlers.nodeClick(node)} onEdgeClick={(_, edge) => handlers.edgeClick(edge.id)}
    onNodeDoubleClick={(_, node) => handlers.nodeDoubleClick(node)}
    onNodeContextMenu={(event, node) => handlers.context(event, node.id)} onEdgeContextMenu={(event, edge) => handlers.context(event, undefined, edge.id)}
    onPaneContextMenu={event => handlers.context(event)} onPaneClick={handlers.paneClick}
    onNodeDragStop={(_, __, dragged) => handlers.dragStop(dragged)} onSelectionDragStop={(_, dragged) => handlers.dragStop(dragged)} onConnect={handlers.connect}
    fitView fitViewOptions={fitOptions}
    zIndexMode="manual" colorMode={theme} minZoom={0.12} maxZoom={2.5} onlyRenderVisibleElements={topology.devices.length > 120}
    connectionMode={ConnectionMode.Loose} nodesDraggable={edit} nodesConnectable={edit} snapToGrid={snap} snapGrid={[10, 10]}
    selectionMode={SelectionMode.Partial} multiSelectionKeyCode={['Control', 'Meta', 'Shift']} selectionKeyCode="Shift"
    deleteKeyCode={null} zoomOnDoubleClick={false} elevateNodesOnSelect={false}
    defaultEdgeOptions={{ focusable: true }} aria-label="Mapa editável de equipamentos">
    <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="var(--grid-dot)" />
    {minimap && <MiniMap className="studio-minimap" nodeColor={miniColor} nodeStrokeWidth={0} maskColor="var(--minimap-mask)" maskStrokeColor="var(--minimap-stroke)" maskStrokeWidth={1.8} zoomable pannable ariaLabel="Minimapa da topologia" position="bottom-right" />}
  </ReactFlow>
})
