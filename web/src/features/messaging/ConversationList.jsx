import { useEffect, useMemo, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { api } from "../../api/endpoints";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { Avatar } from "../../components/ui/Avatar";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import { AppPrompts } from "../pwa/AppPrompts";
import { formatListDate, normalize } from "../../lib/format";
import styles from "./ConversationList.module.css";
import { useDecryptedPreview } from "../e2ee/useDecryptedMessages";

function ConversationPreview({ conversation, fallback }) {
  const text = useDecryptedPreview(conversation);
  if (!text) {
    return fallback;
  }
  return conversation.dernierMessage.deMoi ? `Vous : ${text}` : text;
}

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

const SEARCH_MIN = 2;

function highlight(text, needle) {
  const index = normalize(text).indexOf(normalize(needle));
  if (index < 0 || !needle) {
    return text;
  }
  return (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + needle.length)}</mark>
      {text.slice(index + needle.length)}
    </>
  );
}

function useMessageSearch(query) {
  const debounced = useDebouncedValue(query.trim(), 250);
  const [state, setState] = useState({ status: "idle", results: [] });

  useEffect(() => {
    if (debounced.length < SEARCH_MIN) {
      setState({ status: "idle", results: [] });
      return undefined;
    }
    const controller = new AbortController();
    setState((current) => ({ ...current, status: "loading" }));
    api
      .search(debounced, controller.signal)
      .then((results) => setState({ status: "ready", results }))
      .catch((error) => {
        if (error.name !== "AbortError") {
          setState({ status: "error", results: [] });
        }
      });
    return () => controller.abort();
  }, [debounced]);

  return { ...state, term: debounced };
}

function SearchResults({ search, conversations }) {
  const navigate = useNavigate();
  const names = Object.fromEntries(conversations.map((conversation) => [conversation.id, conversation]));
  if (search.status === "idle") {
    return null;
  }
  return (
    <section className={styles.results} aria-label="Messages et fichiers trouvés">
      <h2 className={styles.resultsTitle}>Messages et fichiers</h2>
      {search.status === "loading" && search.results.length === 0 && <p className={styles.notice}>Recherche…</p>}
      {search.status === "ready" && search.results.length === 0 && (
        <p className={styles.notice}>Aucun message ne contient « {search.term} ».</p>
      )}
      {search.results.map((result) => {
        const conversation = names[result.conversationId];
        return (
          <button
            key={result.id}
            type="button"
            className={styles.result}
            onClick={() => navigate(`/messagerie/${result.conversationId}`, { state: { focus: result.id } })}
          >
            <span className={styles.resultIcon}>
              <Icon name={result.fichier ? "file" : result.type === "image" ? "image" : "chat"} size={16} />
            </span>
            <span className={styles.body}>
              <span className={styles.row}>
                <span className={styles.name}>{conversation?.nom ?? "Conversation"}</span>
                <span className={styles.date}>{formatListDate(result.horodatage)}</span>
              </span>
              <span className={styles.resultText}>
                <b>{result.expediteur} : </b>
                {highlight(result.apercu, search.term)}
              </span>
            </span>
          </button>
        );
      })}
    </section>
  );
}

export function ConversationList({ conversations, status, activeId, onCompose }) {
  const [query, setQuery] = useState("");
  const search = useMessageSearch(query);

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
          placeholder="Rechercher messages et fichiers"
        />
      </label>

      <AppPrompts />

      <nav className={styles.list} aria-label="Conversations">
        {status === "loading" && <Spinner label="Chargement des conversations" />}
        {status === "error" && <p className={styles.notice}>Impossible de charger les conversations.</p>}
        {status === "ready" && visible.length === 0 && !query && <p className={styles.notice}>Aucune conversation.</p>}
        {query && visible.length > 0 && <h2 className={styles.resultsTitle}>Conversations</h2>}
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
                {conversation.sourdine && (
                  <Icon name="bellOff" size={14} className={styles.muted} title="Notifications coupées" />
                )}
                <span className={styles.date}>{formatListDate(conversation.dernierMessageA)}</span>
              </span>
              <span className={styles.row}>
                <span className={styles.preview}>
                  <ConversationPreview conversation={conversation} fallback={preview(conversation)} />
                </span>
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
        <SearchResults search={search} conversations={conversations} />
      </nav>
    </aside>
  );
}
