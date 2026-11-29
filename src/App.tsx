import { useEffect, useState } from 'react'
import { Sidebar, type SidebarItem, type SidebarSearch } from './components/Sidebar'
import { ModelPicker } from './components/ModelPicker'
import { MessageList } from './components/MessageList'
import { Composer } from './components/Composer'
import { ArenaSetup } from './components/arena/ArenaSetup'
import { ArenaRun } from './components/arena/ArenaRun'
import { ModelPage } from './components/ModelPage'
import { ModelsLeaderboard } from './components/ModelsLeaderboard'
import { api } from './api'
import { loadRuns, saveRuns } from './storage'
import { modelsWithHistory } from './modelStats'
import { shortName } from './format'
import type { ChatMessage, EvalSummary, ModelInfo } from '../shared/types.ts'
import type { Conversation, EvalRun, Message, ModelRun, View } from './types'

const uid = () => Math.random().toString(36).slice(2, 10)
const DEFAULT_CHAT_MODEL = 'openai/gpt-4o-mini'
const LEADERBOARD_ID = '__leaderboard' // sidebar item for the all-evals leaderboard in the Models view

type SetupDraft = { key: string; evalId?: string; modelIds?: string[]; setId?: string }
type Loadable<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; error: string }

export default function App() {
  const [view, setView] = useState<View>('chat')
  const [sidebarOpen, setSidebarOpen] = useState(true)

  // Data from the BFF
  const [models, setModels] = useState<Loadable<ModelInfo[]>>({ status: 'loading' })
  const [evals, setEvals] = useState<Loadable<EvalSummary[]>>({ status: 'loading' })
  const [keyMissing, setKeyMissing] = useState(false)

  // Chat state
  const [conversations, setConversations] = useState<Conversation[]>(() => [{ id: uid(), title: 'New chat', messages: [] }])
  const [activeId, setActiveId] = useState(conversations[0].id)
  const [modelId, setModelId] = useState('')

  // Arena state
  const [runs, setRuns] = useState<EvalRun[]>(loadRuns)
  const [activeRunId, setActiveRunId] = useState<string | null>(null)
  const [draft, setDraft] = useState<SetupDraft>({ key: uid() })

  // Models state
  const [activeModelId, setActiveModelId] = useState<string | null>(null)
  const [modelQuery, setModelQuery] = useState('')

  // Keep run history in localStorage.
  useEffect(() => saveRuns(runs), [runs])

  const fetchData = () => {
    api
      .health()
      .then((h) => setKeyMissing(h.openrouterKey === 'missing'))
      .catch(() => setKeyMissing(false)) // the models/evals errors below cover an unreachable server
    api
      .models()
      .then((data) => {
        setModels({ status: 'ready', data })
        setModelId((cur) => cur || (data.find((m) => m.id === DEFAULT_CHAT_MODEL) ?? data[0])?.id || '')
      })
      .catch((e: Error) => setModels({ status: 'error', error: e.message }))
    api
      .evals()
      .then((data) => setEvals({ status: 'ready', data }))
      .catch((e: Error) => setEvals({ status: 'error', error: e.message }))
  }
  useEffect(fetchData, [])
  const reloadData = () => {
    setModels({ status: 'loading' })
    setEvals({ status: 'loading' })
    fetchData()
  }

  const modelList = models.status === 'ready' ? models.data : []
  const evalList = evals.status === 'ready' ? evals.data : []
  const loadError = models.status === 'error' ? models.error : evals.status === 'error' ? evals.error : null

  const active = conversations.find((c) => c.id === activeId)!
  const activeRun = runs.find((r) => r.id === activeRunId)
  const evalName = (id: string) => evalList.find((e) => e.id === id)?.name ?? id

  // --- Chat -------------------------------------------------------------------

  const updateConv = (convId: string, fn: (c: Conversation) => Conversation) =>
    setConversations((cs) => cs.map((c) => (c.id === convId ? fn(c) : c)))

  const setMessage = (convId: string, msgId: string, patch: Partial<Message>) =>
    updateConv(convId, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === msgId ? { ...m, ...patch } : m)) }))

  // Calls the model with the finished messages so far and fills in the pending reply.
  const complete = (convId: string, replyId: string, model: string, history: Message[]) => {
    const messages: ChatMessage[] = history
      .filter((m) => m.status === undefined)
      .map((m) => ({ role: m.role, content: m.content }))
    api
      .chat(model, messages)
      .then((r) =>
        setMessage(convId, replyId, { status: undefined, content: r.content, latencyMs: r.latencyMs, costUsd: r.costUsd }),
      )
      .catch((e: Error) => setMessage(convId, replyId, { status: 'error', content: e.message }))
  }

  const send = (text: string) => {
    if (!modelId) return
    const convId = activeId
    const user: Message = { id: uid(), role: 'user', content: text }
    const reply: Message = { id: uid(), role: 'assistant', modelId, content: '', status: 'pending' }
    const history = [...active.messages, user]
    updateConv(convId, (c) => ({
      ...c,
      title: c.messages.length === 0 ? text.slice(0, 40) : c.title,
      messages: [...history, reply],
    }))
    complete(convId, reply.id, modelId, history)
  }

  const retry = (replyId: string) => {
    const idx = active.messages.findIndex((m) => m.id === replyId)
    const reply = active.messages[idx]
    if (!reply) return
    setMessage(active.id, replyId, { status: 'pending', content: '' })
    complete(active.id, replyId, reply.modelId ?? modelId, active.messages.slice(0, idx))
  }

  const newChat = () => {
    const c: Conversation = { id: uid(), title: 'New chat', messages: [] }
    setConversations((cs) => [c, ...cs])
    setActiveId(c.id)
  }

  const chatBusy = active.messages.some((m) => m.status === 'pending')

  // --- Arena ------------------------------------------------------------------

  // One request per model, all at once; each row fills in as its request finishes.
  const startRun = (evalId: string, modelIds: string[], setId: string) => {
    const run: EvalRun = {
      id: uid(),
      evalId,
      modelIds,
      setId,
      startedAt: Date.now(),
      byModel: Object.fromEntries(modelIds.map((id) => [id, { status: 'loading' } as ModelRun])),
    }
    setRuns((rs) => [run, ...rs])
    setActiveRunId(run.id)

    const setModelRun = (id: string, state: ModelRun) =>
      setRuns((rs) => rs.map((r) => (r.id === run.id ? { ...r, byModel: { ...r.byModel, [id]: state } } : r)))

    for (const id of modelIds) {
      api
        .runEval(evalId, id, setId)
        .then((result) => setModelRun(id, { status: 'done', result }))
        .catch((e: Error) => setModelRun(id, { status: 'error', error: e.message }))
    }
  }

  const newRun = () => {
    setDraft({ key: uid() })
    setActiveRunId(null)
  }

  const editRun = (run: EvalRun) => {
    setDraft({ key: uid(), evalId: run.evalId, modelIds: run.modelIds, setId: run.setId ?? 'full' })
    setActiveRunId(null)
  }

  const runIsLive = (r: EvalRun) => Object.values(r.byModel).some((s) => s.status === 'loading')

  // --- Models -----------------------------------------------------------------

  const historyModelIds = modelsWithHistory(runs)
  const shownModelId = activeModelId // null = the all-evals leaderboard

  const openModel = (id: string) => {
    setActiveModelId(id)
    setView('models')
  }
  const openRun = (id: string) => {
    setActiveRunId(id)
    setView('arena')
  }

  // Models sidebar stays minimal: the leaderboard, the open model, and search results only while typing.
  const modelItem = (id: string): SidebarItem => {
    const n = runs.filter((r) => r.modelIds.includes(id)).length
    return { id, title: shortName(modelList.find((m) => m.id === id), id), meta: `${n} run${n === 1 ? '' : 's'}` }
  }
  const q = modelQuery.trim().toLowerCase()
  const modelMatches = q
    ? historyModelIds.filter((id) => `${id} ${shortName(modelList.find((m) => m.id === id), id)}`.toLowerCase().includes(q))
    : []
  const modelSearch: SidebarSearch = {
    query: modelQuery,
    onQuery: setModelQuery,
    placeholder: `Find a model (${historyModelIds.length})…`,
    hint: q ? undefined : historyModelIds.length ? 'Type to search, or click a name in the leaderboard.' : 'Run an eval to see models here.',
  }

  const sidebarItems: SidebarItem[] =
    view === 'chat'
      ? conversations.map((c) => ({ id: c.id, title: c.title }))
      : view === 'models'
        ? [
            { id: LEADERBOARD_ID, title: '◆ Leaderboard' },
            ...(q ? modelMatches : shownModelId ? [shownModelId] : []).map(modelItem),
          ]
        : runs.map((r) => ({
          id: r.id,
          title: evalName(r.evalId),
          subtitle: `${r.modelIds.length} model${r.modelIds.length === 1 ? '' : 's'} · ${
            runIsLive(r) ? 'running…' : new Date(r.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
          }`,
        }))

  return (
    <div className="app">
      <Sidebar
        view={view}
        onViewChange={setView}
        items={sidebarItems}
        activeId={view === 'chat' ? activeId : view === 'models' ? (shownModelId ?? LEADERBOARD_ID) : activeRunId}
        onSelect={
          view === 'chat'
            ? setActiveId
            : view === 'models'
              ? (id) => setActiveModelId(id === LEADERBOARD_ID ? null : id)
              : setActiveRunId
        }
        onNew={view === 'chat' ? newChat : view === 'arena' ? newRun : undefined}
        search={view === 'models' ? modelSearch : undefined}
        open={sidebarOpen}
      />
      <main className="main">
        <header className="topbar">
          <button className="icon-btn" onClick={() => setSidebarOpen((o) => !o)} aria-label="Toggle sidebar">
            <svg width="18" height="18" viewBox="0 0 18 18">
              <rect x="2" y="3" width="14" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="M7 3v12" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
          {view === 'chat' ? (
            <ModelPicker models={modelList} value={modelId} onChange={setModelId} />
          ) : view === 'models' ? (
            <div className="topbar-title">
              Models
              <span className="muted">
                {' / '}
                {shownModelId ? shortName(modelList.find((m) => m.id === shownModelId), shownModelId) : 'Leaderboard'}
              </span>
            </div>
          ) : (
            <div className="topbar-title">
              Arena
              {activeRun && <span className="muted"> / {evalName(activeRun.evalId)}</span>}
            </div>
          )}
        </header>

        {loadError && (
          <div className="banner-error">
            <span>Couldn't load data from the server: {loadError}</span>
            <button className="ghost-btn small-btn" onClick={reloadData}>
              Retry
            </button>
          </div>
        )}

        {keyMissing && !loadError && (
          <div className="banner-error">
            <span>
              OPENROUTER_API_KEY isn't set. Add it to <code>.env</code> in the project root and restart the server.
            </span>
          </div>
        )}

        {view === 'chat' ? (
          <>
            {active.messages.length === 0 ? (
              <div className="empty">
                <h1>{models.status === 'loading' ? 'Loading models…' : 'What can I help with?'}</h1>
              </div>
            ) : (
              <MessageList messages={active.messages} models={modelList} onRetry={retry} />
            )}
            <Composer onSend={send} busy={chatBusy || !modelId} />
          </>
        ) : view === 'models' ? (
          shownModelId ? (
            <ModelPage
              key={shownModelId}
              modelId={shownModelId}
              models={modelList}
              evals={evalList}
              runs={runs}
              onOpenRun={openRun}
            />
          ) : (
            <ModelsLeaderboard models={modelList} evals={evalList} runs={runs} onOpenModel={openModel} />
          )
        ) : activeRun ? (
          <ArenaRun
            key={activeRun.id}
            run={activeRun}
            evalDef={evalList.find((e) => e.id === activeRun.evalId)}
            models={modelList}
            onRerun={() => startRun(activeRun.evalId, activeRun.modelIds, activeRun.setId ?? 'full')}
            onEdit={() => editRun(activeRun)}
            onOpenModel={openModel}
          />
        ) : evals.status === 'loading' || models.status === 'loading' ? (
          <div className="empty">
            <h1 className="muted">Loading evals and models…</h1>
          </div>
        ) : (
          <ArenaSetup
            key={draft.key}
            evals={evalList}
            models={modelList}
            initialEvalId={draft.evalId}
            initialModelIds={draft.modelIds}
            initialSetId={draft.setId}
            onRun={startRun}
          />
        )}
      </main>
    </div>
  )
}
