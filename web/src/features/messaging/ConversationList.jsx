import { useMemo, useState } from "react";
import { NavLink } from "react-router-dom";
import { Avatar } from "../../components/ui/Avatar";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import { AppPrompts } from "../pwa/AppPrompts";
import { formatListDate, normalize } from "../../lib/format";
import styles from "./ConversationList.module.css";

function preview(conversation) {
  const last = conversation.dernierMessage;
  if (!last) {
    return "Aucun message pour le moment";
  }
  if (last.deMoi) {
    return `Vous : ${last.contenu}`;
  }
  if (conversation.kind === "group" && last.expediteur) {
    return `${last.expediteur.split(" ")[0]} : ${last.contenu}`;
  }
  return last.contenu;
}

export function ConversationList({ conversations, status, activeId, onCompose }) {
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const needle = normalize(query.trim());
    if (!needle) {
      return conversations;
    }
    return conversations.filter((conversation) =>
      normalize(`${conversation.nom} ${conversation.sousTitre}`).includes(needle)
    );
  }, [conversations, query]);

  return (
    <aside className={styles.column}>
      <header className={styles.header}>
        <h1 className={styles.title}>Messagerie</h1>
        <button className="btn btn-primary btn-icon" type="button" onClick={onCompose} title="Nouvelle conversation">
          <Icon name="plus" />
          <span className="visually-hidden">Nouvelle conversation</span>
        </button>
      </header>

      <label className={styles.search}>
        <Icon name="search" size={16} />
        <span className="visually-hidden">Rechercher une conversation</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher"
        />
      </label>

      <AppPrompts />

      <nav className={styles.list} aria-label="Conversations">
        {status === "loading" && <Spinner label="Chargement des conversations" />}
        {status === "error" && <p className={styles.notice}>Impossible de charger les conversations.</p>}
        {status === "ready" && visible.length === 0 && (
          <p className={styles.notice}>{query ? "Aucun résultat." : "Aucune conversation."}</p>
        )}
        {visible.map((conversation) => (
          <NavLink
            key={conversation.id}
            to={`/messagerie/${conversation.id}`}
            className={[
              styles.item,
              conversation.id === activeId ? styles.itemActive : "",
              conversation.nonLus > 0 ? styles.itemUnread : ""
            ].join(" ")}
          >
            <Avatar
              initials={conversation.avatarInitials}
              seed={conversation.id}
              shape={conversation.kind === "group" ? "square" : "round"}
            />
            <span className={styles.body}>
              <span className={styles.row}>
                <span className={styles.name}>{conversation.nom}</span>
                <span className={styles.date}>{formatListDate(conversation.dernierMessageA)}</span>
              </span>
              <span className={styles.row}>
                <span className={styles.preview}>{preview(conversation)}</span>
                {conversation.mentionsNonLues > 0 && (
                  <span className={styles.mentionBadge} title="On t'a mentionné·e">
                    @
                  </span>
                )}
                {conversation.nonLus > 0 && <span className={styles.unread}>{conversation.nonLus}</span>}
              </span>
            </span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
