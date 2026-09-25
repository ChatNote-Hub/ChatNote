import { createContext, useContext, useMemo, useState } from "react";
import { CONVERSATIONS } from "../data/mockData";

const MessagesContext = createContext(null);

export function MessagesProvider({ children }) {
  const [conversations, setConversations] = useState(CONVERSATIONS);

  const sendMessage = (conversationId, contenu) => {
    const trimmed = contenu.trim();
    if (!trimmed) {
      return;
    }
    const nextMessage = {
      id: `local-${Date.now()}`,
      auteur: "moi",
      contenu: trimmed,
      horodatage: new Date().toISOString()
    };
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              dernierMessageA: nextMessage.horodatage,
              messages: [...conversation.messages, nextMessage]
            }
          : conversation
      )
    );
  };

  const deleteMessage = (conversationId, messageId) => {
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              messages: conversation.messages.filter((message) => message.id !== messageId)
            }
          : conversation
      )
    );
  };

  const value = useMemo(
    () => ({ conversations, sendMessage, deleteMessage }),
    [conversations]
  );

  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>;
}

export function useMessages() {
  const context = useContext(MessagesContext);
  if (!context) {
    throw new Error("useMessages must be used within a MessagesProvider");
  }
  return context;
}
