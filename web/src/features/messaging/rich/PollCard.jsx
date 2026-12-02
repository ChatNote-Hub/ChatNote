import { useState } from "react";
import { api } from "../../../api/endpoints";
import { useConfirm } from "../../../components/feedback/ConfirmContext";
import { Icon } from "../../../components/ui/Icon";
import { formatDateTime, plural } from "../../../lib/format";
import styles from "./rich.module.css";

function nextChoice(poll, optionId) {
  const mine = new Set(poll.mesVotes);
  if (!poll.multiple) {
    return mine.has(optionId) ? [] : [optionId];
  }
  if (mine.has(optionId)) {
    mine.delete(optionId);
  } else {
    mine.add(optionId);
  }
  return [...mine];
}

export function PollCard({ conversationId, messageId, poll, canClose, onUpdate, readOnly = false }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const confirm = useConfirm();
  const mine = new Set(poll.mesVotes);
  const total = poll.options.reduce((sum, option) => sum + option.votes, 0);
  const showResults = readOnly || poll.cloture || poll.mesVotes.length > 0;

  const run = async (action) => {
    setPending(true);
    setError(null);
    try {
      onUpdate(await action());
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  };

  const choose = (optionId) => run(() => api.conversations.vote(conversationId, messageId, nextChoice(poll, optionId)));

  const close = async () => {
    const accepted = await confirm({
      title: "Clore ce sondage ?",
      message: "Plus personne ne pourra voter. Les résultats restent visibles.",
      confirmLabel: "Clore",
      icon: "poll"
    });
    if (accepted) {
      run(() => api.conversations.closePoll(conversationId, messageId));
    }
  };

  return (
    <article className={styles.card}>
      <span className={styles.kicker}>
        <Icon name="poll" size={14} />
        Sondage
      </span>
      <h4 className={styles.pollQuestion}>{poll.question}</h4>
      <div className={styles.badges}>
        <span className={styles.badge}>{poll.anonyme ? "Anonyme" : "Votes visibles"}</span>
        <span className={styles.badge}>{poll.multiple ? "Plusieurs réponses" : "Une seule réponse"}</span>
        {poll.cloture ? (
          <span className={`${styles.badge} ${styles.badgeDanger}`}>Clos</span>
        ) : (
          poll.clotureA && <span className={styles.badge}>Jusqu'au {formatDateTime(poll.clotureA)}</span>
        )}
      </div>

      <ul className={styles.options}>
        {poll.options.map((option) => {
          const share = total ? Math.round((option.votes / total) * 100) : 0;
          const selected = mine.has(option.id);
          return (
            <li key={option.id}>
              <button
                type="button"
                className={[styles.option, selected ? styles.optionSelected : ""].join(" ")}
                onClick={() => choose(option.id)}
                disabled={readOnly || pending || poll.cloture}
                aria-pressed={selected}
                title={option.votants?.length ? option.votants.join(", ") : undefined}
              >
                {showResults && <span className={styles.optionBar} style={{ width: `${share}%` }} />}
                <span className={poll.multiple ? styles.checkbox : styles.radio} aria-hidden="true">
                  {selected && <Icon name="check" size={12} strokeWidth={3} />}
                </span>
                <span className={styles.optionLabel}>{option.label}</span>
                {showResults && (
                  <span className={styles.optionCount}>
                    {option.votes} · {share}%
                  </span>
                )}
              </button>
              {showResults && option.votants?.length > 0 && (
                <p className={styles.voters}>{option.votants.join(", ")}</p>
              )}
            </li>
          );
        })}
      </ul>

      {error && <p className={styles.error}>{error}</p>}

      <footer className={styles.pollFooter}>
        <span className={styles.muted}>{plural(poll.votants, "votant")}</span>
        {!readOnly && !poll.cloture && poll.mesVotes.length > 0 && (
          <button
            type="button"
            className={styles.link}
            disabled={pending}
            onClick={() => run(() => api.conversations.vote(conversationId, messageId, []))}
          >
            Retirer mon vote
          </button>
        )}
        {!poll.cloture && canClose && (
          <button type="button" className={styles.link} disabled={pending} onClick={close}>
            Clore
          </button>
        )}
      </footer>
    </article>
  );
}
