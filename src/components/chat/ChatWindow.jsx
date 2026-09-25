import { useMessages } from "../../context/MessagesContext";
import { MessageList } from "./MessageList";
import { MessageInput } from "./MessageInput";
import styles from "./ChatWindow.module.css";

export function ChatWindow({ conversation }) {
  const { sendMessage } = useMessages();

  const handleSend = (contenu) => {
    sendMessage(conversation.id, contenu);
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

      <MessageList messages={conversation.messages} />
      <MessageInput onSend={handleSend} />
    </section>
  );
}
