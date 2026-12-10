import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Check, CheckCheck, ChevronLeft, MessageCircle, Search, Send } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { supabase } from "@/lib/supabase"
import { markMessagesRead } from "@/lib/messaging"
import { useIsUserOnline } from "@/lib/presence"
import { useConversationsQuery, useMessagesQuery } from "@/hooks/queries/useMessagesQuery"
import { formatDay, formatWhen, useTx } from "../../tx"
import { Avatar, Empty, ErrorBlock, Screen, Skeletons, useOnline } from "../../ui"

function ConversationRow({ item, userId, onOpen }) {
  const { tx, language } = useTx()
  const online = useIsUserOnline(item.participantId)
  const last = item.latestMessage
  const unread = item.unreadCount > 0
  const name = item.participant?.name || tx("Utilisateur KORA", "KORA user")
  return (
    <button type="button" className="ka-conv" onClick={() => onOpen(item.id)}>
      <Avatar src={item.participant?.avatar} name={name} size={52} online={online} />
      <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <span className="ka-between" style={{ gap: 8 }}>
          <span style={{ fontWeight: 600, fontSize: 15 }} className="ka-ellipsis">{name}</span>
          <span style={{ fontSize: 12, color: unread ? "var(--ka-gold)" : "var(--ka-muted)", flexShrink: 0 }}>{formatWhen(last?.created_at || item.created_at, language)}</span>
        </span>
        {item.title && <span className="ka-gold ka-ellipsis" style={{ fontSize: 12 }}>{item.title}</span>}
        <span className="ka-between" style={{ gap: 8 }}>
          <span className="ka-ellipsis" style={{ fontSize: 14, fontWeight: unread ? 600 : 400, color: unread ? "var(--ka-text)" : "var(--ka-muted)" }}>
            {last?.sender_id === userId && <Ticks read={Boolean(last.read_at)} delivered={Boolean(last.delivered_at) || online} />}{last ? ` ${last.body}` : tx("Nouvelle conversation", "New conversation")}
          </span>
          {unread && <span className="ka-badge">{item.unreadCount}</span>}
        </span>
      </span>
    </button>
  )
}

function Inbox({ userId, onOpen }) {
  const { tx } = useTx()
  const { user } = useAuth()
  const isManager = user?.role === "manager"
  const [search, setSearch] = useState("")
  const [unreadOnly, setUnreadOnly] = useState(false)
  const query = useConversationsQuery({ userId, pageSize: 50 })
  const items = query.data?.data || []
  const visible = items.filter((c) => {
    if (unreadOnly && !c.unreadCount) return false
    const term = search.trim().toLowerCase()
    if (!term) return true
    return [c.participant?.name, c.title, c.latestMessage?.body].some((v) => String(v || "").toLowerCase().includes(term))
  })
  return (
    <Screen tabs>
      <div className="ka-stack">
        <h1 className="ka-h1">{tx("Messages", "Messages")}</h1>
        <label className="ka-search">
          <Search size={18} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tx("Rechercher une conversation", "Search conversations")} aria-label={tx("Rechercher une conversation", "Search conversations")} />
        </label>
        <div className="ka-chips">
          <button type="button" className={`ka-chip${!unreadOnly ? " on" : ""}`} onClick={() => setUnreadOnly(false)}>{tx("Toutes", "All")}</button>
          <button type="button" className={`ka-chip${unreadOnly ? " on" : ""}`} onClick={() => setUnreadOnly(true)}>{tx("Non lues", "Unread")}</button>
        </div>
        {query.isLoading ? <Skeletons count={5} height={64} />
          : query.isError && !items.length ? <ErrorBlock error={query.error} onRetry={() => query.refetch()} />
          : visible.length === 0 ? (
            <Empty icon={MessageCircle} title={unreadOnly || search ? tx("Aucun résultat", "No results") : tx("Aucune conversation", "No conversations")}
              text={isManager ? tx("Quand un client écrit à propos d'un de tes talents, la discussion s'ouvre ici.", "When a client writes about one of your talents, the chat opens here.") : tx("Ouvre le profil d'un talent et touche « Message » pour écrire à son manager.", "Open a talent's profile and tap “Message” to write to their manager.")}
              action={!isManager && !search && !unreadOnly ? <Link to="/explorer" className="ka-btn sm">{tx("Trouver un talent", "Find a talent")}</Link> : null} />
          ) : (
            <div className="ka-stagger">{visible.map((c) => <ConversationRow key={c.id} item={c} userId={userId} onOpen={onOpen} />)}</div>
          )}
      </div>
    </Screen>
  )
}

/** Coches façon WhatsApp : une = envoyé, deux grises = distribué (le destinataire a ouvert l'app), deux bleues = lu. */
function Ticks({ read, delivered }) {
  const { tx } = useTx()
  const state = read ? "read" : delivered ? "delivered" : "sent"
  const label = { read: tx("Lu", "Read"), delivered: tx("Reçu", "Delivered"), sent: tx("Envoyé", "Sent") }[state]
  return (
    <span className={`ka-ticks ${state}`} role="img" aria-label={label}>
      {state === "sent" ? <Check size={14} strokeWidth={2.5} /> : <CheckCheck size={14} strokeWidth={2.5} />}
    </span>
  )
}

function Conversation({ conversationId, userId, onBack }) {
  const { tx, language } = useTx()
  const queryClient = useQueryClient()
  const online = useOnline()
  const listRef = useRef(null)
  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)
  const conversations = useConversationsQuery({ userId, pageSize: 50 })
  const meta = (conversations.data?.data || []).find((c) => c.id === conversationId)
  const messagesQuery = useMessagesQuery({ conversationId, pageSize: 100 })
  const messages = messagesQuery.data?.data || []
  const participantOnline = useIsUserOnline(meta?.participantId)
  const name = meta?.participant?.name || tx("Conversation", "Conversation")

  useEffect(() => {
    markMessagesRead(conversationId).then(() => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] })
      queryClient.invalidateQueries({ queryKey: ["app", "badges"] })
    }).catch(() => {})
  }, [conversationId, messages.length, queryClient])

  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length])

  const grouped = useMemo(() => {
    const out = []
    let lastDay = ""
    for (const m of messages) {
      const day = new Date(m.created_at).toDateString()
      if (day !== lastDay) { out.push({ day: m.created_at }); lastDay = day }
      out.push(m)
    }
    return out
  }, [messages])

  const send = async () => {
    const body = text.trim()
    if (!body || sending) return
    if (!online) { toast.error(tx("Tu es hors ligne.", "You're offline.")); return }
    if (body.length > 4000) { toast.error(tx("Message trop long.", "Message too long.")); return }
    setSending(true)
    try {
      const { error } = await supabase.from("messages").insert({ conversation_id: conversationId, sender_id: userId, body })
      if (error) throw error
      setText("")
      queryClient.invalidateQueries({ queryKey: ["messages"] })
      queryClient.invalidateQueries({ queryKey: ["conversations"] })
    } catch (err) {
      toast.error(err?.message || tx("Envoi impossible", "Could not send"))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="ka-chat">
      <div className="ka-chat-head">
        <button type="button" className="ka-icon-btn bare" onClick={onBack} aria-label={tx("Retour aux messages", "Back to messages")}><ChevronLeft size={24} /></button>
        <Avatar src={meta?.participant?.avatar} name={name} size={40} online={participantOnline} />
        <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ fontWeight: 600 }} className="ka-ellipsis">{name}</span>
          <span style={{ fontSize: 12, color: participantOnline ? "var(--ka-green)" : "var(--ka-muted)" }}>
            {participantOnline ? tx("En ligne", "Online") : tx("Hors ligne", "Offline")}
            {meta?.title ? <span style={{ color: "var(--ka-muted)" }}> · {meta.title}</span> : null}
          </span>
        </span>
        {meta?.talentId && <Link to={`/talent/${meta.talentId}`} className="ka-link" style={{ fontSize: 13 }}>{tx("Profil", "Profile")}</Link>}
      </div>
      <div ref={listRef} className="ka-chat-body" aria-live="polite">
        {messagesQuery.isLoading ? <Skeletons count={4} height={44} />
          : messagesQuery.isError ? <ErrorBlock error={messagesQuery.error} onRetry={() => messagesQuery.refetch()} />
          : messages.length === 0 ? <Empty icon={MessageCircle} title={tx("Dis bonjour", "Say hello")} text={tx("Présente ton projet ou pose ta question.", "Introduce your project or ask your question.")} />
          : grouped.map((m, i) => m.day
            ? <span key={`d${i}`} className="ka-daychip">{formatDay(m.day, language)}</span>
            : (
              <div key={m.id} className={`ka-bubble ${m.sender_id === userId ? "out" : "in"}`}>
                {m.body}
                <time dateTime={m.created_at}>{new Date(m.created_at).toLocaleTimeString(language === "en" ? "en-GB" : "fr-FR", { hour: "2-digit", minute: "2-digit" })}{m.sender_id === userId && <Ticks read={Boolean(m.read_at)} delivered={Boolean(m.delivered_at) || participantOnline} />}</time>
              </div>
            ))}
      </div>
      <form className="ka-chat-input" onSubmit={(e) => { e.preventDefault(); send() }}>
        <textarea
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) { e.preventDefault(); send() } }}
          placeholder={tx("Message…", "Message…")}
          aria-label={tx("Écrire un message", "Write a message")}
        />
        <button type="submit" className="ka-send" disabled={!text.trim() || sending} aria-label={tx("Envoyer", "Send")}><Send size={20} /></button>
      </form>
    </div>
  )
}

export default function Messages() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const conversationId = params.get("conversation")
  const userId = user?.authId

  if (conversationId) {
    return (
      <div style={{ position: "fixed", inset: 0, zIndex: 45, background: "var(--ka-bg)" }}>
        <Conversation
          conversationId={conversationId}
          userId={userId}
          onBack={() => (window.history.state?.idx > 0 ? navigate(-1) : setParams({}, { replace: true }))}
        />
      </div>
    )
  }
  return <Inbox userId={userId} onOpen={(id) => setParams({ conversation: id })} />
}
