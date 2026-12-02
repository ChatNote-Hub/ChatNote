import { useState } from "react";
import { Icon } from "../../components/ui/Icon";
import { Sheet } from "../../components/ui/Sheet";
import styles from "./MessageActions.module.css";

export const QUICK_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏", "🎉", "🔥"];
export const EDIT_WINDOW_MS = 15 * 60 * 1000;

const TYPE_LABELS = {
  image: "Photo",
  fichier: "Fichier",
  vocal: "Message vocal",
  sondage: "Sondage",
  cours: "Cours partagé",
  emploi_du_temps: "Emploi du temps partagé",
  devoir: "Devoir partagé",
  annonce: "Annonce"
};

export function previewOf(message) {
  if (message.type === "texte" || !TYPE_LABELS[message.type]) {
    return message.contenu;
  }
  return [TYPE_LABELS[message.type], message.contenu].filter(Boolean).join(" · ");
}

function EmojiRow({ onPick, large = false }) {
  return (
    <div className={[styles.emojis, large ? styles.emojisLarge : ""].join(" ")} role="group" aria-label="Réagir">
      {QUICK_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          className={styles.emoji}
          onClick={() => onPick(emoji)}
          aria-label={`Réagir ${emoji}`}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}

export function HoverActions({ mine, canEdit, canDelete, canReport, onReact, onReply, onEdit, onDelete, onReport }) {
  const [picking, setPicking] = useState(false);
  return (
    <div className={[styles.toolbar, mine ? styles.toolbarMine : ""].join(" ")} onMouseLeave={() => setPicking(false)}>
      {picking && (
        <div className={styles.popover}>
          <EmojiRow
            onPick={(emoji) => {
              setPicking(false);
              onReact(emoji);
            }}
          />
        </div>
      )}
      <button type="button" className={styles.tool} onClick={() => setPicking((open) => !open)} title="Réagir">
        <Icon name="smile" size={17} />
        <span className="visually-hidden">Réagir</span>
      </button>
      <button type="button" className={styles.tool} onClick={onReply} title="Répondre">
        <Icon name="reply" size={17} />
        <span className="visually-hidden">Répondre</span>
      </button>
      {canEdit && (
        <button type="button" className={styles.tool} onClick={onEdit} title="Modifier">
          <Icon name="edit" size={16} />
          <span className="visually-hidden">Modifier</span>
        </button>
      )}
      {canReport && (
        <button type="button" className={styles.tool} onClick={onReport} title="Signaler">
          <Icon name="flag" size={16} />
          <span className="visually-hidden">Signaler</span>
        </button>
      )}
      {canDelete && (
        <button type="button" className={`${styles.tool} ${styles.danger}`} onClick={onDelete} title="Supprimer">
          <Icon name="trash" size={16} />
          <span className="visually-hidden">Supprimer</span>
        </button>
      )}
    </div>
  );
}

export function MessageSheet({
  message,
  canEdit,
  canDelete,
  canReport,
  onClose,
  onReact,
  onReply,
  onEdit,
  onDelete,
  onReport
}) {
  const run = (action) => () => {
    onClose();
    action();
  };
  return (
    <Sheet label="Actions sur le message" onClose={onClose}>
      <p className={styles.sheetPreview}>{previewOf(message)}</p>
      <EmojiRow large onPick={(emoji) => run(() => onReact(emoji))()} />
      <div className={styles.sheetActions}>
        <button type="button" onClick={run(onReply)}>
          <Icon name="reply" size={18} />
          Répondre
        </button>
        {message.contenu && (
          <button type="button" onClick={run(() => navigator.clipboard?.writeText(message.contenu))}>
            <Icon name="file" size={18} />
            Copier le texte
          </button>
        )}
        {canEdit && (
          <button type="button" onClick={run(onEdit)}>
            <Icon name="edit" size={18} />
            Modifier
          </button>
        )}
        {canReport && (
          <button type="button" onClick={run(onReport)}>
            <Icon name="flag" size={18} />
            Signaler
          </button>
        )}
        {canDelete && (
          <button type="button" className={styles.danger} onClick={run(onDelete)}>
            <Icon name="trash" size={18} />
            Supprimer
          </button>
        )}
      </div>
    </Sheet>
  );
}

export function ReactionChips({ reactions, onToggle }) {
  if (!reactions?.length) {
    return null;
  }
  return (
    <div className={styles.reactions}>
      {reactions.map((reaction) => (
        <button
          key={reaction.emoji}
          type="button"
          className={[styles.reaction, reaction.moi ? styles.reactionMine : ""].join(" ")}
          onClick={() => onToggle(reaction.emoji)}
          title={reaction.noms.join(", ")}
          aria-pressed={reaction.moi}
        >
          <span>{reaction.emoji}</span>
          {reaction.total > 1 && <b>{reaction.total}</b>}
        </button>
      ))}
    </div>
  );
}

export function ReplyQuote({ reply, onJump }) {
  return (
    <button type="button" className={styles.quote} onClick={onJump}>
      <b>{reply.expediteur}</b>
      <span>{reply.apercu}</span>
    </button>
  );
}
