import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../../api/endpoints";
import { useResource } from "../../hooks/useResource";
import { useConfirm } from "../../components/feedback/ConfirmContext";
import { useToast } from "../../components/feedback/ToastContext";
import { Avatar } from "../../components/ui/Avatar";
import { EmptyState } from "../../components/ui/EmptyState";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import { formatDateTime, formatListDate, plural } from "../../lib/format";
import { MessageContent } from "../messaging/rich/MessageContent";
import styles from "./admin.module.css";

function Thread({ conversation, onChanged }) {
  const messages = useResource(() => api.admin.conversations.messages(conversation.id), [conversation.id]);
  const [studentsOnly, setStudentsOnly] = useState(false);
  const confirm = useConfirm();
  const toast = useToast();

  const visible = useMemo(
    () => (messages.data ?? []).filter((message) => !studentsOnly || message.auteurRole === "eleve"),
    [messages.data, studentsOnly]
  );

  const remove = async (message) => {
    const accepted = await confirm({
      title: "Supprimer ce message ?",
      message: "Il sera supprimé définitivement pour tous les membres.",
      confirmLabel: "Supprimer",
      danger: true
    });
    if (!accepted) {
      return;
    }
    try {
      await api.admin.messages.remove(message.id);
      messages.setData((current) => current.filter((item) => item.id !== message.id));
      toast.success("Message supprimé");
      onChanged();
    } catch (failure) {
      toast.error(failure.message);
    }
  };

  return (
    <section className={styles.messages}>
      <header className={styles.messagesHeader}>
        <div>
          <h2 className={styles.messagesTitle}>{conversation.nom}</h2>
          <span className={styles.rowMeta}>{conversation.sousTitre}</span>
        </div>
        <label className={styles.switch}>
          <input type="checkbox" checked={studentsOnly} onChange={(event) => setStudentsOnly(event.target.checked)} />
          Élèves uniquement
        </label>
      </header>
      {messages.loading && !messages.data && <Spinner />}
      {messages.data && visible.length === 0 && <p className={styles.empty}>Aucun message à afficher.</p>}
      {visible.map((message) => (
        <article key={message.id} className={styles.message}>
          <div className={styles.messageBody}>
            <div className={styles.messageMeta}>
              <span
                className={[
                  styles.messageAuthor,
                  message.auteurRole === "eleve" ? styles.messageAuthorStudent : ""
                ].join(" ")}
              >
                {message.expediteur}
              </span>
              <time className={styles.messageTime}>{formatDateTime(message.horodatage)}</time>
            </div>
            <div className={styles.messageText}>
              <MessageContent message={message} conversationId={conversation.id} readOnly />
            </div>
          </div>
          <button className="btn btn-danger btn-sm" type="button" onClick={() => remove(message)}>
            <Icon name="trash" size={15} />
            <span className="visually-hidden">Supprimer ce message</span>
          </button>
        </article>
      ))}
    </section>
  );
}

export function ModerationPanel() {
  const conversations = useResource(() => api.admin.conversations.list(), []);
  const [params] = useSearchParams();
  const [activeId, setActiveId] = useState(() => params.get("conversation"));

  useEffect(() => {
    if (!activeId && conversations.data?.length) {
      setActiveId(conversations.data[0].id);
    }
  }, [activeId, conversations.data]);

  const active = conversations.data?.find((conversation) => conversation.id === activeId) ?? null;

  if (conversations.loading && !conversations.data) {
    return <Spinner />;
  }
  if (conversations.error) {
    return <p className={styles.empty}>{conversations.error.message}</p>;
  }
  if (conversations.data?.length === 0) {
    return <EmptyState icon="messages" title="Aucune conversation" />;
  }

  return (
    <div className={styles.moderation}>
      <ul className={styles.list}>
        {conversations.data?.map((conversation) => (
          <li key={conversation.id}>
            <button
              type="button"
              className={[
                styles.row,
                styles.threadItem,
                conversation.id === activeId ? styles.threadItemActive : ""
              ].join(" ")}
              onClick={() => setActiveId(conversation.id)}
            >
              <Avatar
                initials={conversation.avatarInitials}
                seed={conversation.id}
                size="sm"
                shape={conversation.kind === "group" ? "square" : "round"}
              />
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>{conversation.nom}</span>
                <span className={styles.rowMeta}>
                  {plural(conversation.nombreMessages, "message")} · {formatListDate(conversation.dernierMessageA)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {active && <Thread key={active.id} conversation={active} onChanged={conversations.reload} />}
    </div>
  );
}
