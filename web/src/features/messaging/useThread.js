import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../api/endpoints";
import { usePolling } from "../../hooks/usePolling";

const POLL_MS = 3000;

function mergePolls(messages, polls) {
  return messages.map((message) => {
    const poll = polls[String(message.id)];
    return poll ? { ...message, sondage: poll } : message;
  });
}

export function useThread(conversationId, onActivity) {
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

  usePolling(poll, POLL_MS, status === "ready");

  const send = useCallback(
    async (body) => {
      const message = await api.conversations.send(conversationId, body);
      append([message]);
      onActivity?.();
      return message;
    },
    [conversationId, append, onActivity]
  );

  const sendMedia = useCallback(
    async (media, onProgress) => {
      const message = await api.conversations.uploadMedia(conversationId, media, { onProgress });
      append([message]);
      onActivity?.();
      return message;
    },
    [conversationId, append, onActivity]
  );

  const updatePoll = useCallback((messageId, sondage) => {
    setMessages((current) => current.map((message) => (message.id === messageId ? { ...message, sondage } : message)));
  }, []);

  return { messages, status, send, sendMedia, updatePoll };
}
