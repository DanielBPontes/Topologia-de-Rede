import { useState } from 'react'
import { Box, ChevronDown, CirclePlus, PanelLeftClose, Plus, Search } from 'lucide-react'
import { categories, builtInModels, groups, type Model } from './domain'
import { Hardware } from './Hardware'

function fold(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

export function Library({ models, edit, onAdd, onModel, close }: { models: Model[]; edit: boolean; onAdd: (item: Model) => void; onModel: () => void; close: () => void }) {
  const [query, setQuery] = useState('')
  const [closed, setClosed] = useState<string[]>(['Voz e segurança', 'Infraestrutura'])
  const search = fold(query.trim())
  const shown = models.filter(item => fold(`${item.name} ${item.vendor} ${item.model} ${categories[item.kind]}`).includes(search))
  const customs = shown.filter(item => !builtInModels.some(model => model.id === item.id))
  const sections = groups.map(group => ({ name: group.name, items: shown.filter(item => builtInModels.includes(item) && group.kinds.includes(item.kind)) }))
  if (customs.length) sections.unshift({ name: 'Meus modelos', items: customs })
  return <>
    <div className="panel-heading"><div><span className="panel-heading-icon"><Box size={17} /></span><strong>Equipamentos</strong></div><button type="button" className="icon-btn quiet" aria-label="Recolher biblioteca" title="Recolher biblioteca" onClick={close}><PanelLeftClose size={17} /></button></div>
    <div className="library-search"><Search size={16} /><input type="search" aria-label="Buscar equipamentos" placeholder="Buscar equipamento..." value={query} onChange={event => setQuery(event.target.value)} /></div>
    <div className="library-caption"><span>BIBLIOTECA</span><small>{shown.length} modelos</small></div>
    <div className="library-list">
      {sections.filter(group => group.items.length).map(group => {
        const open = Boolean(search) || !closed.includes(group.name)
        return <section className="library-group" key={group.name}>
          <button type="button" className="library-group-heading" aria-expanded={open} onClick={() => setClosed(current => current.includes(group.name) ? current.filter(name => name !== group.name) : [...current, group.name])}><ChevronDown size={14} className={open ? '' : 'folded'} /><span>{group.name}</span><small>{group.items.length}</small></button>
          {open && group.items.map(item => <button type="button" className="library-item" key={item.id} disabled={!edit} draggable={edit}
            onDragStart={event => { event.dataTransfer.setData('application/network-studio', item.id); event.dataTransfer.effectAllowed = 'copy' }} onClick={() => onAdd(item)}
            title={`Adicionar ${item.name} ao mapa`}>
            <span className={`library-art kind-${item.kind}`}>{item.front ? <img src={item.front} alt="" draggable={false} /> : <Hardware compact kind={item.kind} />}</span>
            <span className="library-item-name"><strong>{item.name}</strong><small>{item.vendor === 'Operadora' ? 'WAN' : item.model}</small></span>
            <Plus size={14} className="library-add" />
          </button>)}
        </section>
      })}
      {!shown.length && <p className="library-empty">Nenhum modelo encontrado.</p>}
    </div>
    <div className="library-foot"><button type="button" className="button add-model" onClick={onModel} disabled={!edit}><CirclePlus size={17} />Criar modelo</button><span>Arraste um modelo para o canvas</span></div>
  </>
}
