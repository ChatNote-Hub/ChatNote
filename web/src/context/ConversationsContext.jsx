import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api/endpoints";
import { usePolling } from "../hooks/usePolling";
import { useRealtime, useRealtimeEvent } from "./RealtimeContext";

const ConversationsContext = createContext(null);

const FALLBACK_MS = 5000;
const CONNECTED_MS = 30000;
const DEBOUNCE_MS = 150;
const REFRESH_EVENTS = new Set(["message", "conversations", "read", "message_deleted", "cles"]);

export function ConversationsProvider({ children }) {
  const { connected } = useRealtime();
  const [conversations, setConversations] = useState([]);
  const [people, setPeople] = useState([]);
  const [status, setStatus] = useState("loading");
  const pending = useRef(null);

  const refresh = useCallback(async () => {
    try {
      setConversations(await api.conversations.list());
      setStatus("ready");
    } catch {
      setStatus((current) => (current === "loading" ? "error" : current));
    }
  }, []);

  const refreshPeople = useCallback(() => {
    api
      .directory()
      .then(setPeople)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    refresh();
    refreshPeople();
  }, [refresh, refreshPeople]);

  useEffect(() => {
    if (connected) {
      refresh();
    }
  }, [connected, refresh]);

  usePolling(refresh, connected ? CONNECTED_MS : FALLBACK_MS);

  useRealtimeEvent(
    (event) => {
      if (!REFRESH_EVENTS.has(event.type)) {
        return;
      }
      if (event.type === "conversations") {
        refreshPeople();
      }
      window.clearTimeout(pending.current);
      pending.current = window.setTimeout(refresh, DEBOUNCE_MS);
    },
    [refresh, refreshPeople]
  );

  const openDirect = useCallback(
    async (membreId) => {
      const conversation = await api.conversations.openDirect(membreId);
      await refresh();
      return conversation;
    },
    [refresh]
  );

  const markRead = useCallback(async (id) => {
    setConversations((current) => current.map((c) => (c.id === id ? { ...c, nonLus: 0, mentionsNonLues: 0 } : c)));
    await api.conversations.read(id).catch(() => undefined);
  }, []);

  const unreadTotal = conversations.reduce((sum, conversation) => sum + conversation.nonLus, 0);
  const peopleById = useMemo(() => Object.fromEntries(people.map((person) => [person.id, person])), [people]);

  const value = useMemo(
    () => ({ conversations, status, unreadTotal, peopleById, refresh, openDirect, markRead }),
    [conversations, status, unreadTotal, peopleById, refresh, openDirect, markRead]
  );

  return <ConversationsContext.Provider value={value}>{children}</ConversationsContext.Provider>;
}

export function useConversations() {
  const context = useContext(ConversationsContext);
  if (!context) {
    throw new Error("useConversations must be used within a ConversationsProvider");
  }
  return context;
}
