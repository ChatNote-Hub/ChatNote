import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useConfig } from "../../context/ConfigContext";
import { useConversations } from "../../context/ConversationsContext";
import { Avatar } from "../../components/ui/Avatar";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import { EmptyState } from "../../components/ui/EmptyState";
import { MessageThread } from "./MessageThread";
import { MessageComposer } from "./MessageComposer";
import { MediaPreviewDialog } from "./compose/MediaPreviewDialog";
import { useThread } from "./useThread";
import { typingLabel, useTyping } from "./useTyping";
import styles from "./ChatPanel.module.css";

export function ChatPanel({ conversation, onBack }) {
  const { refresh, markRead, peopleById } = useConversations();
  const { isAdmin, user } = useAuth();
  const { medias } = useConfig();
  const [pendingMedia, setPendingMedia] = useState(null);
  const [mediaError, setMediaError] = useState(null);
  const [dragging, setDragging] = useState(false);

  const onActivity = useCallback(() => {
    markRead(conversation.id);
    refresh();
  }, [conversation.id, markRead, refresh]);

  const { messages, status, send, sendMedia, updatePoll } = useThread(conversation.id, onActivity);
  const { typers, notifyTyping } = useTyping(conversation.id);
  const typing = typingLabel(typers);
  const members = useMemo(
    () => conversation.membres.filter((id) => id !== user.id && peopleById[id]).map((id) => peopleById[id]),
    [conversation.membres, peopleById, user.id]
  );

  const pickMedia = useCallback(
    (file, kind) => {
      if (file.size > medias.maxMo * 1024 * 1024) {
        setMediaError(`« ${file.name} » dépasse ${medias.maxMo} Mo.`);
        return;
      }
      setMediaError(null);
      setPendingMedia({ file, kind: kind ?? (file.type.startsWith("image/") ? "image" : "fichier") });
    },
    [medias.maxMo]
  );

  const onPaste = (event) => {
    const file = [...(event.clipboardData?.files ?? [])][0];
    if (file && status === "ready") {
      event.preventDefault();
      pickMedia(file);
    }
  };

  const onDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (file && status === "ready") {
      pickMedia(file);
    }
  };

  useEffect(() => {
    if (status === "ready" && conversation.nonLus > 0) {
      markRead(conversation.id);
    }
  }, [status, conversation.id, conversation.nonLus, markRead]);

  return (
    <div
      className={[styles.panel, dragging ? styles.dragging : ""].join(" ")}
      onPaste={onPaste}
      onDragOver={(event) => {
        if ([...(event.dataTransfer?.types ?? [])].includes("Files")) {
          event.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setDragging(false);
        }
      }}
      onDrop={onDrop}
    >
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
          <span className={[styles.subtitle, typing ? styles.typing : ""].join(" ")} aria-live="polite">
            {typing ?? conversation.sousTitre}
          </span>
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

      {mediaError && (
        <p className={styles.mediaError} role="alert">
          {mediaError}
          <button type="button" onClick={() => setMediaError(null)} aria-label="Fermer">
            <Icon name="close" size={14} />
          </button>
        </p>
      )}
      <MessageComposer
        members={members}
        isGroup={conversation.kind === "group"}
        onTyping={notifyTyping}
        onSend={send}
        onSendMedia={sendMedia}
        onPickMedia={pickMedia}
        disabled={status !== "ready"}
      />
      {pendingMedia && (
        <MediaPreviewDialog
          file={pendingMedia.file}
          kind={pendingMedia.kind}
          onClose={() => setPendingMedia(null)}
          onSend={(contenu, onProgress) =>
            sendMedia({ file: pendingMedia.file, type: pendingMedia.kind, contenu }, onProgress)
          }
        />
      )}
    </div>
  );
}
