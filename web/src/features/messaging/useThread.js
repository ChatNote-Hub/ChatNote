import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../api/endpoints";
import { useRealtime, useRealtimeEvent } from "../../context/RealtimeContext";
import { usePolling } from "../../hooks/usePolling";

const FALLBACK_MS = 3000;
const CONNECTED_MS = 30000;

function mergePolls(messages, polls) {
  return messages.map((message) => {
    const poll = polls[String(message.id)];
    return poll ? { ...message, sondage: poll } : message;
  });
}

const DIRECT = {
  send: (id, body) => api.conversations.send(id, body),
  sendMedia: (id, media, options) => api.conversations.uploadMedia(id, media, options),
  edit: (id, message, contenu) => api.conversations.edit(id, message.id, contenu)
};

export function useThread(conversationId, onActivity, transport = DIRECT) {
  const { connected } = useRealtime();
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState("loading");
  const lastId = useRef(0);
  const hasPolls = messages.some((message) => message.type === "sondage");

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
      const [incoming, polls] = await Promise.all([
        api.conversations.messages(conversationId, lastId.current),
        hasPolls ? api.conversations.polls(conversationId) : Promise.resolve(null)
      ]);
      if (polls) {
        setMessages((current) => mergePolls(current, polls));
      }
      if (incoming.length > 0) {
        append(incoming);
        onActivity?.();
      }
    } catch {
      return;
    }
  }, [conversationId, status, hasPolls, append, onActivity]);

  usePolling(poll, connected ? CONNECTED_MS : FALLBACK_MS, status === "ready");

  const reload = useCallback(async () => {
    try {
      const fresh = await api.conversations.messages(conversationId, 0);
      setMessages(fresh);
      lastId.current = Math.max(lastId.current, ...fresh.map((message) => message.id), 0);
    } catch {
      return;
    }
  }, [conversationId]);

  const refreshPolls = useCallback(async () => {
    try {
      const polls = await api.conversations.polls(conversationId);
      setMessages((current) => mergePolls(current, polls));
    } catch {
      return;
    }
  }, [conversationId]);

  useRealtimeEvent(
    (event) => {
      if (event.conversationId !== conversationId) {
        return;
      }
      if (event.type === "message") {
        poll();
      } else if (event.type === "poll") {
        refreshPolls();
      } else if (event.type === "message_deleted") {
        setMessages((current) => current.filter((message) => message.id !== event.messageId));
      } else if (event.type === "message_updated") {
        reload();
      }
    },
    [conversationId, poll, refreshPolls, reload]
  );

  const replace = useCallback((updated) => {
    setMessages((current) => current.map((message) => (message.id === updated.id ? updated : message)));
  }, []);

  const latest = useRef(messages);
  latest.current = messages;

  const edit = useCallback(
    async (messageId, contenu) => {
      const original = latest.current.find((message) => message.id === messageId);
      if (original) {
        replace(await transport.edit(conversationId, original, contenu));
      }
    },
    [conversationId, replace, transport]
  );

  const remove = useCallback(
    async (messageId) => {
      await api.conversations.remove(conversationId, messageId);
      setMessages((current) => current.filter((message) => message.id !== messageId));
    },
    [conversationId]
  );

  const react = useCallback(
    async (messageId, emoji) => {
      const reactions = await api.conversations.react(conversationId, messageId, emoji);
      setMessages((current) =>
        current.map((message) => (message.id === messageId ? { ...message, reactions } : message))
      );
    },
    [conversationId]
  );

  const send = useCallback(
    async (body) => {
      const message = await transport.send(conversationId, body);
      append([message]);
      onActivity?.();
      return message;
    },
    [conversationId, append, onActivity, transport]
  );

  const sendMedia = useCallback(
    async (media, onProgress) => {
      const message = await transport.sendMedia(conversationId, media, { onProgress });
      append([message]);
      onActivity?.();
      return message;
    },
    [conversationId, append, onActivity, transport]
  );

  const updatePoll = useCallback((messageId, sondage) => {
    setMessages((current) => current.map((message) => (message.id === messageId ? { ...message, sondage } : message)));
  }, []);

  return { messages, status, send, sendMedia, updatePoll, edit, remove, react, reload };
}
