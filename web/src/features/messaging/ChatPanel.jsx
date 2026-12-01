import { useCallback, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useConversations } from "../../context/ConversationsContext";
import { Avatar } from "../../components/ui/Avatar";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import { EmptyState } from "../../components/ui/EmptyState";
import { MessageThread } from "./MessageThread";
import { MessageComposer } from "./MessageComposer";
import { useThread } from "./useThread";
import styles from "./ChatPanel.module.css";

export function ChatPanel({ conversation, onBack }) {
  const { refresh, markRead } = useConversations();
  const { isAdmin } = useAuth();

  const onActivity = useCallback(() => {
    markRead(conversation.id);
    refresh();
  }, [conversation.id, markRead, refresh]);

  const { messages, status, send, updatePoll } = useThread(conversation.id, onActivity);

  useEffect(() => {
    if (status === "ready" && conversation.nonLus > 0) {
      markRead(conversation.id);
    }
  }, [status, conversation.id, conversation.nonLus, markRead]);

  return (
    <div className={styles.panel}>
      <header className={styles.header}>
        <button className={`btn btn-ghost btn-icon ${styles.back}`} type="button" onClick={onBack}>
          <Icon name="chevronLeft" />
          <span className="visually-hidden">Retour aux conversations</span>
        </button>
        <Avatar
          initials={conversation.avatarInitials}
          seed={conversation.id}
          shape={conversation.kind === "group" ? "square" : "round"}
        />
        <div className={styles.headerText}>
          <h2 className={styles.name}>{conversation.nom}</h2>
          <span className={styles.subtitle}>{conversation.sousTitre}</span>
        </div>
      </header>

      {status === "loading" && <Spinner label="Chargement des messages" />}
      {status === "error" && (
        <EmptyState icon="alert" title="Messages indisponibles">
          Impossible de charger cette conversation pour le moment.
        </EmptyState>
      )}
      {status === "ready" && (
        <MessageThread
          messages={messages}
          isGroup={conversation.kind === "group"}
          conversationId={conversation.id}
          canClosePolls={isAdmin}
          onPollUpdate={updatePoll}
        />
      )}

      <MessageComposer onSend={send} disabled={status !== "ready"} />
    </div>
  );
}
