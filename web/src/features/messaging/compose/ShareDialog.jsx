import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSecureTransport } from "../../e2ee/useSecureTransport";
import { useConversations } from "../../../context/ConversationsContext";
import { Avatar } from "../../../components/ui/Avatar";
import { Icon } from "../../../components/ui/Icon";
import { Modal } from "../../../components/ui/Modal";
import { normalize } from "../../../lib/format";
import { MessageContent } from "../rich/MessageContent";
import styles from "./compose.module.css";

export function ShareDialog({ title, message, onClose }) {
  const { conversations, refresh } = useConversations();
  const transport = useSecureTransport();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [comment, setComment] = useState("");
  const [pending, setPending] = useState(null);
  const [error, setError] = useState(null);

  const visible = useMemo(() => {
    const needle = normalize(query.trim());
    return conversations.filter((conversation) =>
      normalize(`${conversation.nom} ${conversation.sousTitre}`).includes(needle)
    );
  }, [conversations, query]);

  const share = async (conversation) => {
    setPending(conversation.id);
    setError(null);
    try {
      await transport.send(conversation.id, { ...message, contenu: comment.trim() });
      await refresh();
      navigate(`/messagerie/${conversation.id}`);
    } catch (failure) {
      setError(failure.message);
      setPending(null);
    }
  };

  return (
    <Modal title={title} onClose={onClose}>
      <div className={styles.form}>
        <MessageContent
          message={{ ...message, donnees: message.cours ?? message.devoir ?? { jours: message.jours } }}
        />
        <label className="field">
          <span className="field-label">Message (facultatif)</span>
          <input
            className="input"
            value={comment}
            maxLength={4000}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Ajouter un mot"
          />
        </label>
        <label className="field">
          <span className="field-label">Envoyer à</span>
          <input
            className="input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher une conversation"
          />
        </label>
        {error && <p className={styles.error}>{error}</p>}
        <ul className={styles.conversations}>
          {visible.map((conversation) => (
            <li key={conversation.id}>
              <button
                type="button"
                className={styles.conversation}
                disabled={pending !== null}
                onClick={() => share(conversation)}
              >
                <Avatar
                  initials={conversation.avatarInitials}
                  seed={conversation.id}
                  size="sm"
                  shape={conversation.kind === "group" ? "square" : "round"}
                />
                <span className={styles.conversationText}>
                  <span className={styles.conversationName}>{conversation.nom}</span>
                  <span className={styles.conversationMeta}>{conversation.sousTitre}</span>
                </span>
                {pending === conversation.id ? "Envoi…" : <Icon name="send" size={16} />}
              </button>
            </li>
          ))}
          {visible.length === 0 && <li className={styles.conversationMeta}>Aucune conversation.</li>}
        </ul>
      </div>
    </Modal>
  );
}
