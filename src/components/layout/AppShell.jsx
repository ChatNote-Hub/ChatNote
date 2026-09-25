import { useParams } from "react-router-dom";
import { useMessages } from "../../context/MessagesContext";
import { Sidebar } from "./Sidebar";
import { ChatWindow } from "../chat/ChatWindow";
import styles from "./AppShell.module.css";

export function AppShell() {
  const { conversationId } = useParams();
  const { conversations } = useMessages();
  const activeConversation =
    conversations.find((conversation) => conversation.id === conversationId) ?? conversations[0];

  return (
    <div className={styles.shell}>
      <Sidebar activeConversationId={activeConversation.id} />
      <ChatWindow conversation={activeConversation} />
    </div>
  );
}
