import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../api/endpoints";
import { usePolling } from "../../hooks/usePolling";

const POLL_MS = 3000;

export function useThread(conversationId, onActivity) {
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState("loading");
  const lastId = useRef(0);

  const append = useCallback((incoming) => {
    if (incoming.length === 0) {
      return;
    }
    setMessages((current) => {
      const known = new Set(current.map((message) => message.id));
      return [...current, ...incoming.filter((message) => !known.has(message.id))];
    });
    lastId.current = Math.max(lastId.current, ...incoming.map((message) => message.id));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setMessages([]);
    setStatus("loading");
    lastId.current = 0;
    api.conversations
      .messages(conversationId, 0, controller.signal)
      .then((initial) => {
        append(initial);
        setStatus("ready");
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          setStatus("error");
        }
      });
    return () => controller.abort();
  }, [conversationId, append]);

  const poll = useCallback(async () => {
    if (status !== "ready") {
      return;
    }
    try {
      const incoming = await api.conversations.messages(conversationId, lastId.current);
      if (incoming.length > 0) {
        append(incoming);
        onActivity?.();
      }
    } catch {
      return;
    }
  }, [conversationId, status, append, onActivity]);

  usePolling(poll, POLL_MS, status === "ready");

  const send = useCallback(
    async (contenu) => {
      const message = await api.conversations.send(conversationId, contenu);
      append([message]);
      onActivity?.();
      return message;
    },
    [conversationId, append, onActivity]
  );

  return { messages, status, send };
}
