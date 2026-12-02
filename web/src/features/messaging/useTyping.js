import { useCallback, useEffect, useRef, useState } from "react";
import { useRealtime, useRealtimeEvent } from "../../context/RealtimeContext";

const SEND_EVERY_MS = 2500;
const SHOW_FOR_MS = 5000;

export function useTyping(conversationId) {
  const { send } = useRealtime();
  const [typers, setTypers] = useState({});
  const lastSent = useRef(0);

  useEffect(() => {
    setTypers({});
    lastSent.current = 0;
  }, [conversationId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setTypers((current) => {
        const alive = Object.fromEntries(Object.entries(current).filter(([, entry]) => entry.until > now));
        return Object.keys(alive).length === Object.keys(current).length ? current : alive;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useRealtimeEvent(
    (event) => {
      if (event.conversationId !== conversationId) {
        return;
      }
      if (event.type === "typing") {
        setTypers((current) => ({
          ...current,
          [event.user.id]: { nom: event.user.nom, until: Date.now() + SHOW_FOR_MS }
        }));
      } else if (event.type === "message") {
        setTypers({});
      }
    },
    [conversationId]
  );

  const notifyTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastSent.current > SEND_EVERY_MS) {
      lastSent.current = now;
      send({ type: "typing", conversationId });
    }
  }, [conversationId, send]);

  return { typers: Object.values(typers).map((entry) => entry.nom), notifyTyping };
}

export function typingLabel(names) {
  const first = names.map((name) => name.split(" ")[0]);
  if (first.length === 0) {
    return null;
  }
  if (first.length === 1) {
    return `${first[0]} écrit…`;
  }
  if (first.length === 2) {
    return `${first[0]} et ${first[1]} écrivent…`;
  }
  return "Plusieurs personnes écrivent…";
}
