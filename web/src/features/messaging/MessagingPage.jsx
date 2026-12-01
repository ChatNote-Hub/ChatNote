import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useConversations } from "../../context/ConversationsContext";
import { EmptyState } from "../../components/ui/EmptyState";
import { ConversationList } from "./ConversationList";
import { ChatPanel } from "./ChatPanel";
import { NewConversationDialog } from "./NewConversationDialog";
import styles from "./MessagingPage.module.css";

export function MessagingPage() {
  const { conversationId } = useParams();
  const { conversations, status } = useConversations();
  const navigate = useNavigate();
  const [composing, setComposing] = useState(false);

  const active = conversations.find((conversation) => conversation.id === conversationId) ?? null;

  return (
    <div className={styles.page} data-selected={Boolean(conversationId)}>
      <ConversationList
        conversations={conversations}
        status={status}
        activeId={conversationId}
        onCompose={() => setComposing(true)}
      />

      <section className={styles.panel}>
        {active ? (
          <ChatPanel key={active.id} conversation={active} onBack={() => navigate("/messagerie")} />
        ) : (
          <EmptyState
            icon="chat"
            title={conversationId && status === "ready" ? "Conversation introuvable" : "Vos messages"}
            action={
              <button className="btn btn-primary" type="button" onClick={() => setComposing(true)}>
                Nouvelle conversation
              </button>
            }
          >
            Choisissez une conversation à gauche ou écrivez à un professeur, un camarade ou la vie scolaire.
          </EmptyState>
        )}
      </section>

      {composing && (
        <NewConversationDialog
          onClose={() => setComposing(false)}
          onOpened={(id) => {
            setComposing(false);
            navigate(`/messagerie/${id}`);
          }}
        />
      )}
    </div>
  );
}
