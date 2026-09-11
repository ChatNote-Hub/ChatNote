import { useParams } from "react-router-dom";
import { CONVERSATIONS } from "../../data/mockData";
import { Sidebar } from "./Sidebar";
import { ChatWindow } from "../chat/ChatWindow";
import styles from "./AppShell.module.css";

export function AppShell() {
  const { conversationId } = useParams();
  const activeConversation =
    CONVERSATIONS.find((conversation) => conversation.id === conversationId) ?? CONVERSATIONS[0];

  return (
    <div className={styles.shell}>
      <Sidebar activeConversationId={activeConversation.id} />
      <ChatWindow conversation={activeConversation} />
    </div>
  );
}
