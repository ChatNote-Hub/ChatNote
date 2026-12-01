import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { UNAUTHORIZED_EVENT } from "../api/client";

const RealtimeContext = createContext(null);

const PING_MS = 25000;
const MAX_BACKOFF_MS = 30000;
const UNAUTHORIZED = 4401;

function socketUrl() {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/api/ws`;
}

export function RealtimeProvider({ children }) {
  const [connected, setConnected] = useState(false);
  const listeners = useRef(new Set());
  const socket = useRef(null);

  useEffect(() => {
    let closed = false;
    let attempt = 0;
    let reconnectTimer;
    let pingTimer;

    const connect = () => {
      const ws = new WebSocket(socketUrl());
      socket.current = ws;

      ws.onmessage = (message) => {
        let event;
        try {
          event = JSON.parse(message.data);
        } catch {
          return;
        }
        if (event.type === "ready") {
          attempt = 0;
          setConnected(true);
        }
        listeners.current.forEach((listener) => listener(event));
      };

      ws.onclose = (event) => {
        setConnected(false);
        window.clearInterval(pingTimer);
        if (closed) {
          return;
        }
        if (event.code === UNAUTHORIZED) {
          window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
          return;
        }
        const delay = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** attempt) * (0.7 + Math.random() * 0.6);
        attempt += 1;
        reconnectTimer = window.setTimeout(connect, delay);
      };

      ws.onopen = () => {
        pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "ping" }));
          }
        }, PING_MS);
      };
    };

    connect();

    const reconnectNow = () => {
      if (document.visibilityState === "visible" && socket.current?.readyState === WebSocket.CLOSED && !closed) {
        window.clearTimeout(reconnectTimer);
        attempt = 0;
        connect();
      }
    };
    document.addEventListener("visibilitychange", reconnectNow);
    window.addEventListener("online", reconnectNow);

    return () => {
      closed = true;
      window.clearTimeout(reconnectTimer);
      window.clearInterval(pingTimer);
      document.removeEventListener("visibilitychange", reconnectNow);
      window.removeEventListener("online", reconnectNow);
      socket.current?.close();
    };
  }, []);

  const subscribe = useCallback((listener) => {
    listeners.current.add(listener);
    return () => listeners.current.delete(listener);
  }, []);

  const send = useCallback((payload) => {
    if (socket.current?.readyState === WebSocket.OPEN) {
      socket.current.send(JSON.stringify(payload));
    }
  }, []);

  const value = useMemo(() => ({ connected, subscribe, send }), [connected, subscribe, send]);

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const context = useContext(RealtimeContext);
  if (!context) {
    throw new Error("useRealtime must be used within a RealtimeProvider");
  }
  return context;
}

export function useRealtimeEvent(handler, deps) {
  const { subscribe } = useRealtime();
  const saved = useRef(handler);

  useEffect(() => {
    saved.current = handler;
  });

  useEffect(() => subscribe((event) => saved.current(event)), [subscribe, ...deps]);
}
