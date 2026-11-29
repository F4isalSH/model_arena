import type { View } from '../types'

export type SidebarItem = { id: string; title: string; subtitle?: string }

type Props = {
  view: View
  onViewChange: (v: View) => void
  items: SidebarItem[]
  activeId: string | null
  onSelect: (id: string) => void
  onNew?: () => void
  open: boolean
}

const LABELS: Record<View, { list: string; empty: string; new?: string }> = {
  chat: { list: 'Recent', empty: 'No chats yet', new: 'New chat' },
  arena: { list: 'Recent runs', empty: 'No runs yet', new: 'New eval run' },
  models: { list: 'Models with runs', empty: 'Run an eval to see models here' },
}

export function Sidebar({ view, onViewChange, items, activeId, onSelect, onNew, open }: Props) {
  const labels = LABELS[view]
  return (
    <aside className={open ? 'sidebar' : 'sidebar collapsed'}>
      <div className="sidebar-top">
        <div className="brand">
          <span className="prompt">~$</span>model_arena<span className="cursor" />
        </div>
        <div className="view-switch" role="tablist">
          <button role="tab" aria-selected={view === 'chat'} className={view === 'chat' ? 'active' : ''} onClick={() => onViewChange('chat')}>
            <svg width="15" height="15" viewBox="0 0 16 16">
              <path d="M3 3.5h10a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H7l-3 2.5v-2.5H3a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1Z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
            </svg>
            Chat
          </button>
          <button role="tab" aria-selected={view === 'arena'} className={view === 'arena' ? 'active' : ''} onClick={() => onViewChange('arena')}>
            <svg width="15" height="15" viewBox="0 0 16 16">
              <path d="M3 13V8M8 13V3M13 13V6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            Arena
          </button>
          <button role="tab" aria-selected={view === 'models'} className={view === 'models' ? 'active' : ''} onClick={() => onViewChange('models')}>
            <svg width="15" height="15" viewBox="0 0 16 16">
              <rect x="2.5" y="2.5" width="4.5" height="4.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <rect x="9" y="2.5" width="4.5" height="4.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <rect x="2.5" y="9" width="4.5" height="4.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <rect x="9" y="9" width="4.5" height="4.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
            </svg>
            Models
          </button>
        </div>
        {onNew && labels.new && (
          <button className="new-chat" onClick={onNew}>
            <span>+</span> {labels.new}
          </button>
        )}
      </div>
      <nav className="conv-list">
        <div className="conv-label">{labels.list}</div>
        {view !== 'chat' && items.length === 0 && <div className="conv-empty">{labels.empty}</div>}
        {items.map((c) => (
          <button
            key={c.id}
            className={c.id === activeId ? 'conv-item active' : 'conv-item'}
            onClick={() => onSelect(c.id)}
            title={c.title}
          >
            <span className="conv-title">{c.title}</span>
            {c.subtitle && <span className="conv-sub">{c.subtitle}</span>}
          </button>
        ))}
      </nav>
      <div className="sidebar-footer">
        <div className="avatar">U</div>
        <span>user@local</span>
      </div>
    </aside>
  )
}
