import { useEffect, useMemo, useRef } from "react";
import { EmptyState } from "../../components/ui/EmptyState";
import { formatDayHeading, formatTime, isSameDay } from "../../lib/format";
import { MessageContent, isRich } from "./rich/MessageContent";
import styles from "./MessageThread.module.css";

const GROUPING_MS = 5 * 60 * 1000;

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
      isSameDay(new Date(previous.horodatage), date) &&
      date - new Date(previous.horodatage) < GROUPING_MS;
    blocks.push({ type: "message", key: message.id, message, continues });
  });
  return blocks;
}

export function MessageThread({ messages, isGroup, conversationId, canClosePolls, onPollUpdate }) {
  const scroller = useRef(null);
  const stickToBottom = useRef(true);
  const blocks = useMemo(() => buildBlocks(messages), [messages]);

  useEffect(() => {
    const element = scroller.current;
    if (element && stickToBottom.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [blocks]);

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
          <div
            key={block.key}
            className={[
              styles.row,
              block.message.auteur === "moi" ? styles.mine : "",
              block.continues ? styles.continued : ""
            ].join(" ")}
          >
            <div
              className={[
                styles.bubble,
                isRich(block.message) ? styles.bubbleRich : "",
                block.message.mentionneMoi ? styles.mentionsMe : ""
              ].join(" ")}
            >
              {isGroup && block.message.expediteur && !block.continues && (
                <span className={styles.sender}>{block.message.expediteur}</span>
              )}
              <MessageContent
                message={block.message}
                conversationId={conversationId}
                canClosePolls={canClosePolls}
                onPollUpdate={onPollUpdate}
              />
              <time className={styles.time} dateTime={block.message.horodatage}>
                {formatTime(block.message.horodatage)}
              </time>
            </div>
          </div>
        )
      )}
    </div>
  );
}
