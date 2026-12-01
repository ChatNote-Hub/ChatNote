import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api/endpoints";
import { usePolling } from "../hooks/usePolling";

const ConversationsContext = createContext(null);

const REFRESH_MS = 5000;

export function ConversationsProvider({ children }) {
  const [conversations, setConversations] = useState([]);
  const [status, setStatus] = useState("loading");

  const refresh = useCallback(async () => {
    try {
      setConversations(await api.conversations.list());
      setStatus("ready");
    } catch {
      setStatus((current) => (current === "loading" ? "error" : current));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  usePolling(refresh, REFRESH_MS);

  const openDirect = useCallback(
    async (membreId) => {
      const conversation = await api.conversations.openDirect(membreId);
      await refresh();
      return conversation;
    },
    [refresh]
  );

  const markRead = useCallback(async (id) => {
    setConversations((current) => current.map((c) => (c.id === id ? { ...c, nonLus: 0 } : c)));
    await api.conversations.read(id).catch(() => undefined);
  }, []);

  const unreadTotal = conversations.reduce((sum, conversation) => sum + conversation.nonLus, 0);

  const value = useMemo(
    () => ({ conversations, status, unreadTotal, refresh, openDirect, markRead }),
    [conversations, status, unreadTotal, refresh, openDirect, markRead]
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
