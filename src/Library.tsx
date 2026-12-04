import { useState } from 'react'
import { Box, ChevronDown, CirclePlus, PanelLeftClose, Plus, Search, Trash2, X } from 'lucide-react'
import { categories, fold, groups, type Model } from './domain'
import { Hardware } from './Hardware'

export function Library({ models, custom, edit, onAdd, onModel, onRemoveModel, close }: {
  models: Model[]; custom: Model[]; edit: boolean; onAdd: (item: Model) => void; onModel: () => void; onRemoveModel: (id: string) => void; close: () => void
}) {
  const [query, setQuery] = useState('')
  const [closed, setClosed] = useState<string[]>(['Voz e segurança', 'Infraestrutura'])
  const search = fold(query.trim())
  const shown = models.filter(item => fold(`${item.name} ${item.vendor} ${item.model} ${categories[item.kind]}`).includes(search))
  const customIds = new Set(custom.map(item => item.id))
  const sections = groups.map(group => ({ name: group.name, items: shown.filter(item => !customIds.has(item.id) && group.kinds.includes(item.kind)) }))
  const mine = shown.filter(item => customIds.has(item.id))
  if (mine.length) sections.unshift({ name: 'Meus modelos', items: mine })
  return <>
    <div className="panel-heading"><div><span className="panel-heading-icon"><Box size={16} /></span><strong>Equipamentos</strong></div><button type="button" className="icon-btn quiet" aria-label="Recolher biblioteca" title="Recolher biblioteca" onClick={close}><PanelLeftClose size={17} /></button></div>
    <div className="library-search"><Search size={15} /><input type="search" aria-label="Buscar equipamentos" placeholder="Buscar modelo, marca ou categoria" value={query} onChange={event => setQuery(event.target.value)} />{query && <button type="button" className="icon-btn quiet" aria-label="Limpar busca" onClick={() => setQuery('')}><X size={14} /></button>}</div>
    <div className="library-caption"><span>BIBLIOTECA GLOBAL</span><small>{shown.length} modelos</small></div>
    <div className="library-list">
      {sections.filter(group => group.items.length).map(group => {
        const open = Boolean(search) || !closed.includes(group.name)
        return <section className="library-group" key={group.name}>
          <button type="button" className="library-group-heading" aria-expanded={open} onClick={() => setClosed(current => current.includes(group.name) ? current.filter(name => name !== group.name) : [...current, group.name])}><ChevronDown size={14} className={open ? '' : 'folded'} /><span>{group.name}</span><small>{group.items.length}</small></button>
          {open && group.items.map(item => <div className="library-row" key={item.id}>
            <button type="button" className="library-item" disabled={!edit} draggable={edit}
              onDragStart={event => { event.dataTransfer.setData('application/network-studio', item.id); event.dataTransfer.effectAllowed = 'copy' }} onClick={() => onAdd(item)}
              title={edit ? `Arraste para o mapa ou clique para adicionar · ${item.vendor} ${item.model}` : 'Ative o modo Editar para adicionar'}>
              <span className={`library-art kind-${item.kind}`}>{item.front ? <img src={item.front} alt="" draggable={false} /> : <Hardware compact kind={item.kind} />}</span>
              <span className="library-item-name"><strong>{item.name}</strong><small>{item.vendor === 'Operadora' ? 'WAN · operadora' : `${item.vendor} · ${item.model}`}</small></span>
              <Plus size={14} className="library-add" />
            </button>
            {customIds.has(item.id) && edit && <button type="button" className="icon-btn quiet library-remove" aria-label={`Remover modelo ${item.name}`} title="Remover modelo" onClick={() => onRemoveModel(item.id)}><Trash2 size={13} /></button>}
          </div>)}
        </section>
      })}
      {!shown.length && <p className="library-empty">Nenhum modelo encontrado.</p>}
    </div>
    <div className="library-foot"><button type="button" className="button add-model" onClick={onModel} disabled={!edit}><CirclePlus size={16} />Criar modelo</button><span>Arraste um modelo para o canvas</span></div>
  </>
}
