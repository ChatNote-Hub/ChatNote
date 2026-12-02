import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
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
import { useReceipts } from "./useReceipts";
import { MuteMenu } from "./MuteMenu";
import { api } from "../../api/endpoints";
import { ConversationMenu } from "../safety/ConversationMenu";
import { ReportDialog } from "../safety/ReportDialog";
import safety from "../safety/safety.module.css";
import { previewOf } from "./MessageActions";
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

  const {
    messages,
    status,
    send,
    sendMedia,
    updatePoll,
    edit,
    remove,
    react,
    reload: reloadThread
  } = useThread(conversation.id, onActivity);
  const receipts = useReceipts(conversation.id);
  const location = useLocation();
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const members = useMemo(
    () => conversation.membres.filter((id) => id !== user.id && peopleById[id]).map((id) => peopleById[id]),
    [conversation.membres, peopleById, user.id]
  );
  const [actionError, setActionError] = useState(null);
  const [reporting, setReporting] = useState(null);
  const [blockedIds, setBlockedIds] = useState(() => new Set());
  const other = conversation.kind === "direct" ? (members[0] ?? null) : null;
  const blocked = Boolean(other && blockedIds.has(other.id));

  const loadBlocks = useCallback(() => {
    api.blocks
      .list()
      .then((list) => setBlockedIds(new Set(list.map((entry) => entry.id))))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    loadBlocks();
  }, [loadBlocks]);

  const toggleBlock = async (person, block) => {
    setActionError(null);
    try {
      if (block) {
        if (!window.confirm(`Bloquer ${person.nom} ? Cette personne ne pourra plus t'écrire en privé.`)) {
          return;
        }
        await api.blocks.block(person.id);
      } else {
        await api.blocks.unblock(person.id);
      }
      loadBlocks();
      reloadThread();
    } catch (failure) {
      setActionError(failure.message);
    }
  };

  const guard =
    (action) =>
    async (...args) => {
      setActionError(null);
      try {
        await action(...args);
      } catch (failure) {
        setActionError(failure.message);
      }
    };

  const actions = {
    onReact: guard(react),
    onReply: (message) => {
      setEditing(null);
      setReplyTo({
        id: message.id,
        expediteur: message.expediteur ?? (message.auteur === "moi" ? "vous" : conversation.nom),
        apercu: previewOf(message)
      });
    },
    onEdit: (message) => {
      setReplyTo(null);
      setEditing({ id: message.id, contenu: message.contenu, apercu: previewOf(message) });
    },
    onReport: (message) =>
      setReporting({
        messageId: message.id,
        excerpt: previewOf(message),
        canBlock: conversation.kind === "direct"
      }),
    onDelete: guard(async (message) => {
      if (window.confirm("Supprimer ce message pour tout le monde ?")) {
        await remove(message.id);
      }
    })
  };
  const { typers, notifyTyping } = useTyping(conversation.id);
  const typing = typingLabel(typers);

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
        <MuteMenu conversation={conversation} onChanged={refresh} />
        {other && (
          <ConversationMenu
            person={other}
            blocked={blocked}
            onBlock={() => toggleBlock(other, true)}
            onUnblock={() => toggleBlock(other, false)}
            onReport={() => setReporting({ userId: other.id, name: other.nom, canBlock: true })}
          />
        )}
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
          isAdmin={isAdmin}
          conversationId={conversation.id}
          canClosePolls={isAdmin}
          onPollUpdate={updatePoll}
          receipts={receipts}
          focusId={location.state?.focus ?? null}
          actions={actions}
        />
      )}

      {actionError && (
        <p className={styles.mediaError} role="alert">
          {actionError}
          <button type="button" onClick={() => setActionError(null)} aria-label="Fermer">
            <Icon name="close" size={14} />
          </button>
        </p>
      )}
      {mediaError && (
        <p className={styles.mediaError} role="alert">
          {mediaError}
          <button type="button" onClick={() => setMediaError(null)} aria-label="Fermer">
            <Icon name="close" size={14} />
          </button>
        </p>
      )}
      {blocked ? (
        <div className={safety.banner}>
          <Icon name="lock" size={18} />
          <span>Tu as bloqué {other.nom}. Vous ne pouvez plus échanger en privé.</span>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => toggleBlock(other, false)}>
            Débloquer
          </button>
        </div>
      ) : (
        <MessageComposer
          members={members}
          isGroup={conversation.kind === "group"}
          onTyping={notifyTyping}
          onSend={send}
          onSendMedia={sendMedia}
          onPickMedia={pickMedia}
          disabled={status !== "ready"}
          replyTo={replyTo}
          editing={editing}
          onCancelReply={() => setReplyTo(null)}
          onCancelEdit={() => setEditing(null)}
          onEdit={async (id, contenu) => {
            await edit(id, contenu);
            setEditing(null);
          }}
        />
      )}
      {reporting && <ReportDialog target={reporting} onClose={() => setReporting(null)} />}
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
