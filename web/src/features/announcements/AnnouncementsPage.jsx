import { useState } from "react";
import { api } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import { useResource } from "../../hooks/useResource";
import { EmptyState } from "../../components/ui/EmptyState";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import styles from "./AnnouncementsPage.module.css";

const TITLE_MAX = 120;
const TEXT_MAX = 4000;

function formatDate(value) {
  return new Date(value).toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function Composer({ targets, onPublished }) {
  const [titre, setTitre] = useState("");
  const [contenu, setContenu] = useState("");
  const [selected, setSelected] = useState([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  const allSelected = targets.length > 0 && selected.length === targets.length;
  const toggle = (id) =>
    setSelected((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));
  const reach = targets.filter((target) => selected.includes(target.id)).reduce((sum, t) => sum + t.membres, 0);
  const ready = titre.trim() && contenu.trim() && selected.length > 0 && !pending;

  const submit = async (event) => {
    event.preventDefault();
    if (!ready) {
      return;
    }
    setPending(true);
    setError(null);
    try {
      const published = await api.announcements.publish({
        titre: titre.trim(),
        contenu: contenu.trim(),
        groupes: selected
      });
      setTitre("");
      setContenu("");
      setSelected([]);
      onPublished(published);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <form className={styles.composer} onSubmit={submit}>
      <h2 className={styles.cardTitle}>Nouvelle annonce</h2>
      <label className="field">
        <span className="field-label">Titre</span>
        <input
          className="input"
          value={titre}
          maxLength={TITLE_MAX}
          onChange={(event) => setTitre(event.target.value)}
          placeholder="Conseil de classe, sortie, fermeture…"
        />
      </label>
      <label className="field">
        <span className="field-label">Message</span>
        <textarea
          className={`input ${styles.textarea}`}
          value={contenu}
          maxLength={TEXT_MAX}
          onChange={(event) => setContenu(event.target.value)}
          placeholder="Le message publié dans chaque groupe choisi."
        />
      </label>

      <div className="field">
        <div className={styles.targetsHead}>
          <span className="field-label">Destinataires</span>
          {targets.length > 1 && (
            <button
              type="button"
              className={styles.link}
              onClick={() => setSelected(allSelected ? [] : targets.map((target) => target.id))}
            >
              {allSelected ? "Tout désélectionner" : "Tout sélectionner"}
            </button>
          )}
        </div>
        {targets.length === 0 ? (
          <p className={styles.hint}>Aucun groupe disponible : rejoins ou crée un groupe de classe pour publier.</p>
        ) : (
          <div className={styles.targets}>
            {targets.map((target) => (
              <button
                key={target.id}
                type="button"
                aria-pressed={selected.includes(target.id)}
                className={[styles.target, selected.includes(target.id) ? styles.targetOn : ""].join(" ")}
                onClick={() => toggle(target.id)}
              >
                {selected.includes(target.id) && <Icon name="check" size={14} strokeWidth={2.6} />}
                {target.nom}
                <small>{target.membres}</small>
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.actions}>
        <span className={styles.hint}>
          {selected.length > 0
            ? `${selected.length} groupe${selected.length > 1 ? "s" : ""} · ${reach} personne${reach > 1 ? "s" : ""}`
            : "Choisis au moins un groupe."}
        </span>
        <button className="btn btn-primary" type="submit" disabled={!ready}>
          <Icon name="send" size={16} />
          {pending ? "Publication…" : "Publier"}
        </button>
      </div>
    </form>
  );
}

function AnnouncementItem({ item, showAuthor }) {
  const share = item.destinataires ? Math.round((item.lus / item.destinataires) * 100) : 0;
  return (
    <li className={styles.item}>
      <div className={styles.itemHead}>
        <h3>{item.titre}</h3>
        <time dateTime={item.date}>{formatDate(item.date)}</time>
      </div>
      <p className={styles.itemText}>{item.contenu}</p>
      <div className={styles.itemTargets}>
        {item.cibles.map((target) => (
          <span key={target.id}>{target.nom}</span>
        ))}
        {showAuthor && item.auteur && <span className={styles.author}>par {item.auteur}</span>}
      </div>
      <div className={styles.read} aria-label={`Lu par ${item.lus} personnes sur ${item.destinataires}`}>
        <span className={styles.readBar}>
          <span style={{ width: `${share}%` }} />
        </span>
        <span>
          Lu par <b>{item.lus}</b> / {item.destinataires}
        </span>
      </div>
    </li>
  );
}

export function AnnouncementsPage() {
  const { isAdmin } = useAuth();
  const targets = useResource(() => api.announcements.targets(), []);
  const history = useResource(() => api.announcements.list(), []);

  const published = (item) => history.setData((list) => [item, ...(list ?? [])]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Annonces</h1>
        <p className={styles.subtitle}>
          {isAdmin
            ? "Diffuse une information à une ou plusieurs classes, puis suis qui l'a lue."
            : "Publie une information dans tes groupes et vois qui l'a lue."}
        </p>
      </header>

      <div className={styles.layout}>
        {targets.loading && !targets.data ? (
          <Spinner label="Chargement des groupes" />
        ) : (
          <Composer targets={targets.data ?? []} onPublished={published} />
        )}

        <section className={styles.history} aria-label="Annonces publiées">
          <h2 className={styles.cardTitle}>Publiées</h2>
          {history.loading && !history.data && <Spinner label="Chargement des annonces" />}
          {history.data && history.data.length === 0 && (
            <EmptyState icon="megaphone" title="Aucune annonce pour l'instant">
              Les annonces publiées apparaissent ici avec leur taux de lecture.
            </EmptyState>
          )}
          {history.data && history.data.length > 0 && (
            <ol className={styles.list}>
              {history.data.map((item) => (
                <AnnouncementItem key={item.id} item={item} showAuthor={isAdmin} />
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
