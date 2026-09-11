import { useEffect, useState } from "react";
import { MessageList } from "./MessageList";
import { MessageInput } from "./MessageInput";
import styles from "./ChatWindow.module.css";

export function ChatWindow({ conversation }) {
  const [messages, setMessages] = useState(conversation.messages);

  useEffect(() => {
    setMessages(conversation.messages);
  }, [conversation]);

  const handleSend = (contenu) => {
    const nextMessage = {
      id: `local-${Date.now()}`,
      auteur: "moi",
      contenu,
      horodatage: new Date().toISOString()
    };
    setMessages((current) => [...current, nextMessage]);
  };

  return (
    <section className={styles.window}>
      <header className={styles.header}>
        <div className={styles.avatar}>{conversation.avatarInitials}</div>
        <div className={styles.headerInfo}>
          <span className={styles.name}>{conversation.nom}</span>
          <span className={styles.role}>{conversation.role}</span>
        </div>
      </header>

      <MessageList messages={messages} />
      <MessageInput onSend={handleSend} />
    </section>
  );
}
