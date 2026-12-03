import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useConfig } from "../../context/ConfigContext";
import { useConversations } from "../../context/ConversationsContext";
import { useConfirm } from "../../components/feedback/ConfirmContext";
import { useToast } from "../../components/feedback/ToastContext";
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
import { EncryptionBadge } from "../e2ee/EncryptionBadge";
import { EncryptionNotice } from "../e2ee/EncryptionNotice";
import { useDecryptedMessages } from "../e2ee/useDecryptedMessages";
import { useSecureTransport } from "../e2ee/useSecureTransport";
import { useE2ee } from "../../context/E2eeContext";
import styles from "./ChatPanel.module.css";

export function ChatPanel({ conversation, onBack }) {
  const { refresh, markRead, peopleById } = useConversations();
  const { isAdmin, user } = useAuth();
  const { medias } = useConfig();
  const confirm = useConfirm();
  const toast = useToast();
  const [pendingMedia, setPendingMedia] = useState(null);
  const [dragging, setDragging] = useState(false);
  const transport = useSecureTransport();
  const e2ee = useE2ee();
  const encrypted = conversation.chiffrement === "bout-en-bout";
  const locked = encrypted && e2ee.status !== "ready";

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
  } = useThread(conversation.id, onActivity, transport);
  const shown = useDecryptedMessages(conversation.id, messages);
  const receipts = useReceipts(conversation.id);
  const location = useLocation();
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const members = useMemo(
    () => conversation.membres.filter((id) => id !== user.id && peopleById[id]).map((id) => peopleById[id]),
    [conversation.membres, peopleById, user.id]
  );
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
    try {
      if (block) {
        const accepted = await confirm({
          title: `Bloquer ${person.nom} ?`,
          message: "Cette personne ne pourra plus t'écrire en privé et ses messages de groupe seront masqués.",
          confirmLabel: "Bloquer",
          icon: "lock",
          danger: true
        });
        if (!accepted) {
          return;
        }
        await api.blocks.block(person.id);
        toast.success(`${person.nom} est bloqué·e`);
      } else {
        await api.blocks.unblock(person.id);
        toast.success(`${person.nom} est débloqué·e`);
      }
      loadBlocks();
      reloadThread();
    } catch (failure) {
      toast.error(failure.message);
    }
  };

  const guard =
    (action) =>
    async (...args) => {
      try {
        await action(...args);
      } catch (failure) {
        toast.error(failure.message);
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
        canBlock: conversation.kind === "direct",
        chiffre: Boolean(message.chiffreDeBoutEnBout)
      }),
    onDelete: guard(async (message) => {
      const accepted = await confirm({
        title: "Supprimer ce message ?",
        message: "Il disparaîtra pour tout le monde.",
        confirmLabel: "Supprimer",
        danger: true
      });
      if (accepted) {
        await remove(message.id);
      }
    })
  };
  const { typers, notifyTyping } = useTyping(conversation.id);
  const typing = typingLabel(typers);

  const pickMedia = useCallback(
    (file, kind) => {
      if (file.size > medias.maxMo * 1024 * 1024) {
        toast.error(`« ${file.name} » est trop lourd`, { body: `La limite est de ${medias.maxMo} Mo.` });
        return;
      }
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
        {other && <EncryptionBadge conversation={conversation} person={other} />}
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
          messages={shown}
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

      {blocked ? (
        <div className={safety.banner}>
          <Icon name="lock" size={18} />
          <span>Tu as bloqué {other.nom}. Vous ne pouvez plus échanger en privé.</span>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => toggleBlock(other, false)}>
            Débloquer
          </button>
        </div>
      ) : (
        <>
          {other && <EncryptionNotice conversation={conversation} person={other} />}
          {!locked && (
            <MessageComposer
              members={members}
              encrypted={encrypted}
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
        </>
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
