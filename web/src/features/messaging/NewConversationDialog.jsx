import { useMemo, useState } from "react";
import { api } from "../../api/endpoints";
import { useConversations } from "../../context/ConversationsContext";
import { useResource } from "../../hooks/useResource";
import { Avatar } from "../../components/ui/Avatar";
import { Icon } from "../../components/ui/Icon";
import { Modal } from "../../components/ui/Modal";
import { Spinner } from "../../components/ui/Spinner";
import { normalize } from "../../lib/format";
import styles from "./NewConversationDialog.module.css";

const SECTIONS = [
  { role: "professeur", label: "Professeurs" },
  { role: "personnel", label: "Vie scolaire et services" },
  { role: "admin", label: "Administration" },
  { role: "eleve", label: "Élèves" },
  { role: "parent", label: "Parents" }
];

export function NewConversationDialog({ onClose, onOpened }) {
  const { openDirect } = useConversations();
  const directory = useResource(() => api.directory(), []);
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(null);
  const [error, setError] = useState(null);

  const sections = useMemo(() => {
    const needle = normalize(query.trim());
    const people = (directory.data ?? []).filter((person) =>
      normalize(`${person.nom} ${person.detail}`).includes(needle)
    );
    return SECTIONS.map((section) => ({
      ...section,
      people: people.filter((person) => person.role === section.role)
    })).filter((section) => section.people.length > 0);
  }, [directory.data, query]);

  const choose = async (person) => {
    setPending(person.id);
    setError(null);
    try {
      const conversation = await openDirect(person.id);
      onOpened(conversation.id);
    } catch (failure) {
      setError(failure.message);
      setPending(null);
    }
  };

  return (
    <Modal title="Nouvelle conversation" onClose={onClose}>
      <label className={styles.search}>
        <Icon name="search" size={16} />
        <input
          className={styles.searchInput}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Nom, classe ou fonction"
          autoFocus
        />
      </label>

      {error && <p className={styles.error}>{error}</p>}
      {directory.loading && !directory.data && <Spinner label="Chargement de l'annuaire" />}
      {directory.error && <p className={styles.notice}>{directory.error.message}</p>}
      {directory.data && sections.length === 0 && <p className={styles.notice}>Personne ne correspond.</p>}

      {sections.map((section) => (
        <section key={section.role} className={styles.section}>
          <h3 className={styles.sectionTitle}>{section.label}</h3>
          <ul className={styles.list}>
            {section.people.map((person) => (
              <li key={person.id}>
                <button
                  type="button"
                  className={styles.person}
                  onClick={() => choose(person)}
                  disabled={pending !== null}
                >
                  <Avatar initials={person.avatarInitials} seed={person.id} size="sm" />
                  <span className={styles.personText}>
                    <span className={styles.personName}>{person.nom}</span>
                    {person.detail && <span className={styles.personDetail}>{person.detail}</span>}
                  </span>
                  {pending === person.id ? (
                    <span className={styles.opening}>Ouverture…</span>
                  ) : (
                    <Icon name="chevronRight" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Modal>
  );
}
