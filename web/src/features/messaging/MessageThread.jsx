import { useEffect, useMemo, useRef, useState } from "react";
import { EmptyState } from "../../components/ui/EmptyState";
import { formatDayHeading, formatTime, isSameDay } from "../../lib/format";
import { MessageContent, isRich } from "./rich/MessageContent";
import { EDIT_WINDOW_MS, HoverActions, MessageSheet, ReactionChips, ReplyQuote } from "./MessageActions";
import styles from "./MessageThread.module.css";

const GROUPING_MS = 5 * 60 * 1000;
const LONG_PRESS_MS = 450;

function buildBlocks(messages) {
  const blocks = [];
  messages.forEach((message, index) => {
    const previous = messages[index - 1];
    const date = new Date(message.horodatage);
    if (!previous || !isSameDay(new Date(previous.horodatage), date)) {
      blocks.push({ type: "day", key: `day-${message.id}`, date });
    }
    const continues =
      previous &&
      previous.auteurId === message.auteurId &&
      !message.reponseA &&
      isSameDay(new Date(previous.horodatage), date) &&
      date - new Date(previous.horodatage) < GROUPING_MS;
    blocks.push({ type: "message", key: message.id, message, continues });
  });
  return blocks;
}

function receiptLabel(message, receipts, isGroup) {
  if (!receipts) {
    return null;
  }
  const readers = receipts.filter((entry) => entry.dernierLu >= message.id);
  if (readers.length === 0) {
    return { text: "Envoyé", names: "" };
  }
  if (!isGroup || readers.length === receipts.length) {
    return { text: isGroup ? "Vu par tous" : "Vu", names: readers.map((entry) => entry.nom).join(", ") };
  }
  return { text: `Vu par ${readers.length}`, names: readers.map((entry) => entry.nom).join(", ") };
}

function useLongPress(onLongPress) {
  const timer = useRef(null);
  const start = (event) => {
    if (event.pointerType !== "touch") {
      return;
    }
    timer.current = window.setTimeout(onLongPress, LONG_PRESS_MS);
  };
  const cancel = () => window.clearTimeout(timer.current);
  return { onPointerDown: start, onPointerUp: cancel, onPointerLeave: cancel, onPointerMove: cancel };
}

function MessageRow({ block, isGroup, isAdmin, conversationId, canClosePolls, onPollUpdate, actions, receipt, flash }) {
  const { message, continues } = block;
  const mine = message.auteur === "moi";
  const [sheet, setSheet] = useState(false);
  const longPress = useLongPress(() => setSheet(true));
  const canEdit = mine && message.type === "texte" && Date.now() - new Date(message.horodatage) < EDIT_WINDOW_MS;
  const canDelete = mine || isAdmin;
  const canReport = !mine && Boolean(message.auteurId);
  const [revealed, setRevealed] = useState(false);
  const hidden = message.auteurBloque && !revealed;
  const handlers = {
    onReact: (emoji) => actions.onReact(message.id, emoji),
    onReply: () => actions.onReply(message),
    onEdit: () => actions.onEdit(message),
    onDelete: () => actions.onDelete(message),
    onReport: () => actions.onReport(message)
  };

  if (hidden) {
    return (
      <div id={`message-${message.id}`} className={["message-row", styles.row, styles.continued].join(" ")}>
        <p className={styles.blocked}>
          Message d'une personne que tu as bloquée
          <button type="button" onClick={() => setRevealed(true)}>
            Afficher
          </button>
        </p>
      </div>
    );
  }

  return (
    <div
      id={`message-${message.id}`}
      className={[
        "message-row",
        styles.row,
        mine ? styles.mine : "",
        continues ? styles.continued : "",
        flash ? styles.flash : ""
      ].join(" ")}
    >
      <div className={styles.stack}>
        <div
          className={[
            styles.bubble,
            isRich(message) ? styles.bubbleRich : "",
            message.mentionneMoi ? styles.mentionsMe : ""
          ].join(" ")}
          onContextMenu={(event) => {
            event.preventDefault();
            setSheet(true);
          }}
          {...longPress}
        >
          <HoverActions mine={mine} canEdit={canEdit} canDelete={canDelete} canReport={canReport} {...handlers} />
          {isGroup && message.expediteur && !continues && <span className={styles.sender}>{message.expediteur}</span>}
          {message.reponseA && (
            <ReplyQuote reply={message.reponseA} onJump={() => actions.onJump(message.reponseA.id)} />
          )}
          <MessageContent
            message={message}
            conversationId={conversationId}
            canClosePolls={canClosePolls}
            onPollUpdate={onPollUpdate}
          />
          <span className={styles.meta}>
            {message.modifie && <span className={styles.edited}>modifié</span>}
            <time className={styles.time} dateTime={message.horodatage}>
              {formatTime(message.horodatage)}
            </time>
          </span>
        </div>
        <ReactionChips reactions={message.reactions} onToggle={handlers.onReact} />
        {receipt && (
          <span className={styles.receipt} title={receipt.names || undefined}>
            {receipt.text}
          </span>
        )}
      </div>
      {sheet && (
        <MessageSheet
          message={message}
          canEdit={canEdit}
          canDelete={canDelete}
          canReport={canReport}
          onClose={() => setSheet(false)}
          {...handlers}
        />
      )}
    </div>
  );
}

export function MessageThread({
  messages,
  isGroup,
  isAdmin,
  conversationId,
  canClosePolls,
  onPollUpdate,
  receipts,
  focusId,
  actions
}) {
  const scroller = useRef(null);
  const stickToBottom = useRef(true);
  const [flashId, setFlashId] = useState(null);
  const blocks = useMemo(() => buildBlocks(messages), [messages]);
  const lastMineId = useMemo(
    () => [...messages].reverse().find((message) => message.auteur === "moi")?.id ?? null,
    [messages]
  );

  const jumpTo = (id) => {
    const element = document.getElementById(`message-${id}`);
    if (!element) {
      return;
    }
    stickToBottom.current = false;
    element.scrollIntoView({ block: "center", behavior: "smooth" });
    setFlashId(id);
    window.setTimeout(() => setFlashId(null), 1600);
  };

  useEffect(() => {
    const element = scroller.current;
    if (element && stickToBottom.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [blocks]);

  useEffect(() => {
    if (focusId && messages.some((message) => message.id === focusId)) {
      window.requestAnimationFrame(() => jumpTo(focusId));
    }
  }, [focusId, messages.length > 0]);

  const onScroll = () => {
    const element = scroller.current;
    stickToBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
  };

  if (messages.length === 0) {
    return (
      <div className={styles.thread}>
        <EmptyState icon="send" title="Démarrez la conversation">
          Votre premier message apparaîtra ici.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className={styles.thread} ref={scroller} onScroll={onScroll} aria-live="polite">
      {blocks.map((block) =>
        block.type === "day" ? (
          <div key={block.key} className={styles.day}>
            <span>{formatDayHeading(block.date)}</span>
          </div>
        ) : (
          <MessageRow
            key={block.key}
            block={block}
            isGroup={isGroup}
            isAdmin={isAdmin}
            conversationId={conversationId}
            canClosePolls={canClosePolls}
            onPollUpdate={onPollUpdate}
            actions={{ ...actions, onJump: jumpTo }}
            receipt={block.message.id === lastMineId ? receiptLabel(block.message, receipts, isGroup) : null}
            flash={flashId === block.message.id}
          />
        )
      )}
    </div>
  );
}
