import { useCallback, useEffect, useState } from "react";
import { api } from "../../api/endpoints";
import { useRealtimeEvent } from "../../context/RealtimeContext";

export function useReceipts(conversationId) {
  const [receipts, setReceipts] = useState(null);

  const load = useCallback(() => {
    api.conversations
      .receipts(conversationId)
      .then(setReceipts)
      .catch(() => setReceipts(null));
  }, [conversationId]);

  useEffect(() => {
    setReceipts(null);
    load();
  }, [load]);

  useRealtimeEvent(
    (event) => {
      if (event.conversationId !== conversationId) {
        return;
      }
      if (event.type === "receipt") {
        setReceipts(
          (current) =>
            current?.map((entry) =>
              entry.id === event.userId ? { ...entry, dernierLu: Math.max(entry.dernierLu, event.dernierLu) } : entry
            ) ?? current
        );
      } else if (event.type === "conversations") {
        load();
      }
    },
    [conversationId, load]
  );

  return receipts;
}
