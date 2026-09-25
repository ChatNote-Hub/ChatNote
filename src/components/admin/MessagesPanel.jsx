import { useMemo, useState } from "react";
import { useMessages } from "../../context/MessagesContext";
import { DEMO_ACCOUNT } from "../../data/mockData";
import styles from "./MessagesPanel.module.css";

function formatDateTime(horodatage) {
  return new Date(horodatage).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function senderLabel(message) {
  if (message.auteur === "moi") {
    return DEMO_ACCOUNT.profile.nom;
  }
  if (message.expediteur) {
    return message.expediteur;
  }
  return null;
}

function isStudentMessage(message) {
  return message.auteur === "moi" || Boolean(message.expediteur);
}

export function MessagesPanel() {
  const { conversations, deleteMessage } = useMessages();
  const [activeId, setActiveId] = useState(conversations[0]?.id ?? null);
  const [studentsOnly, setStudentsOnly] = useState(false);

  const activeConversation = conversations.find((conversation) => conversation.id === activeId) ?? null;

  const visibleMessages = useMemo(() => {
    if (!activeConversation) {
      return [];
    }
    return studentsOnly
      ? activeConversation.messages.filter(isStudentMessage)
      : activeConversation.messages;
  }, [activeConversation, studentsOnly]);

  return (
    <div className={styles.panel}>
      <header className={styles.header}>
        <h1 className={styles.title}>Messages</h1>
        <p className={styles.subtitle}>Accès en lecture à toutes les conversations et messages envoyés par les élèves</p>
      </header>

      <div className={styles.layout}>
        <ul className={styles.conversationList}>
          {conversations.map((conversation) => {
            const studentMessageCount = conversation.messages.filter(isStudentMessage).length;
            return (
              <li key={conversation.id}>
                <button
                  type="button"
                  className={[
                    styles.conversationItem,
                    conversation.id === activeId ? styles.conversationItemActive : ""
                  ].join(" ")}
                  onClick={() => setActiveId(conversation.id)}
                >
                  <span className={styles.conversationAvatar}>{conversation.avatarInitials}</span>
                  <span className={styles.conversationInfo}>
                    <span className={styles.conversationName}>{conversation.nom}</span>
                    <span className={styles.conversationMeta}>
                      {conversation.messages.length} message(s) · {studentMessageCount} d'élève(s)
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className={styles.thread}>
          {activeConversation ? (
            <>
              <div className={styles.threadHeader}>
                <div>
                  <span className={styles.threadName}>{activeConversation.nom}</span>
                  <span className={styles.threadRole}>{activeConversation.role}</span>
                </div>
                <label className={styles.filter}>
                  <input
                    type="checkbox"
                    checked={studentsOnly}
                    onChange={(event) => setStudentsOnly(event.target.checked)}
                  />
                  Messages des élèves uniquement
                </label>
              </div>

              <ul className={styles.messageList}>
                {visibleMessages.map((message) => {
                  const label = senderLabel(message);
                  return (
                    <li key={message.id} className={styles.messageRow}>
                      <div className={styles.messageMeta}>
                        <span className={label ? styles.messageSenderStudent : styles.messageSender}>
                          {label ?? activeConversation.nom}
                        </span>
                        <span className={styles.messageTime}>{formatDateTime(message.horodatage)}</span>
                      </div>
                      <p className={styles.messageContent}>{message.contenu}</p>
                      <button
                        className={styles.messageDelete}
                        type="button"
                        onClick={() => deleteMessage(activeConversation.id, message.id)}
                      >
                        Supprimer ce message
                      </button>
                    </li>
                  );
                })}
                {visibleMessages.length === 0 && (
                  <li className={styles.empty}>Aucun message à afficher.</li>
                )}
              </ul>
            </>
          ) : (
            <p className={styles.empty}>Aucune conversation pour le moment.</p>
          )}
        </div>
      </div>
    </div>
  );
}
