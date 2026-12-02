import { useMemo, useState } from "react";
import { api } from "../../api/endpoints";
import { useResource } from "../../hooks/useResource";
import { useConfirm } from "../../components/feedback/ConfirmContext";
import { useToast } from "../../components/feedback/ToastContext";
import { Avatar } from "../../components/ui/Avatar";
import { Icon } from "../../components/ui/Icon";
import { Modal } from "../../components/ui/Modal";
import { Spinner } from "../../components/ui/Spinner";
import { normalize, plural } from "../../lib/format";
import styles from "./admin.module.css";

function GroupForm({ initial, people, onCancel, onSubmit }) {
  const [nom, setNom] = useState(initial?.nom ?? "");
  const [membres, setMembres] = useState(() => new Set(initial?.membres ?? []));
  const [query, setQuery] = useState("");
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const visible = useMemo(() => {
    const needle = normalize(query.trim());
    return people.filter((person) => normalize(`${person.nom} ${person.detail}`).includes(needle));
  }, [people, query]);

  const toggle = (id) =>
    setMembres((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit({ nom, membres: [...membres] });
    } catch (failure) {
      setError(failure.message);
      setSaving(false);
    }
  };

  return (
    <Modal
      title={initial ? "Modifier le groupe" : "Créer un groupe"}
      onClose={onCancel}
      footer={
        <>
          <button className="btn btn-ghost" type="button" onClick={onCancel}>
            Annuler
          </button>
          <button
            className="btn btn-primary"
            type="submit"
            form="group-form"
            disabled={saving || !nom.trim() || membres.size === 0}
          >
            {saving ? "Enregistrement…" : "Enregistrer"}
          </button>
        </>
      }
    >
      <form id="group-form" className={styles.form} onSubmit={submit}>
        {error && <p className={styles.formError}>{error}</p>}
        <label className="field">
          <span className="field-label">Nom du groupe</span>
          <input className="input" value={nom} onChange={(event) => setNom(event.target.value)} autoFocus />
        </label>
        <div className="field">
          <span className="field-label">Membres · {membres.size} sélectionné(s)</span>
          <input
            className="input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filtrer"
          />
          <div className={styles.checklist}>
            {visible.map((person) => (
              <label key={person.id} className={styles.check}>
                <input type="checkbox" checked={membres.has(person.id)} onChange={() => toggle(person.id)} />
                {person.nom}
                <span className={styles.checkDetail}>{person.detail}</span>
              </label>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function GroupsPanel() {
  const groups = useResource(() => api.admin.groups.list(), []);
  const users = useResource(() => api.admin.users.list(), []);
  const [editing, setEditing] = useState(null);
  const confirm = useConfirm();
  const toast = useToast();

  const namesById = useMemo(
    () => Object.fromEntries((users.data ?? []).map((user) => [user.id, user.nom])),
    [users.data]
  );

  const save = async (values) => {
    if (editing === "new") {
      await api.admin.groups.create(values);
    } else {
      await api.admin.groups.update(editing.id, values);
    }
    toast.success(editing === "new" ? `Groupe « ${values.nom} » créé` : "Groupe enregistré");
    setEditing(null);
    groups.reload();
  };

  const remove = async (group) => {
    const accepted = await confirm({
      title: `Supprimer « ${group.nom} » ?`,
      message: "Le groupe et tous ses messages seront supprimés définitivement.",
      confirmLabel: "Supprimer",
      danger: true
    });
    if (!accepted) {
      return;
    }
    try {
      await api.admin.groups.remove(group.id);
      toast.success(`Groupe « ${group.nom} » supprimé`);
      groups.reload();
    } catch (failure) {
      toast.error(failure.message);
    }
  };

  return (
    <>
      <div className={styles.toolbar}>
        <p className={styles.count}>{groups.data ? plural(groups.data.length, "groupe") : ""}</p>
        <span className={styles.spacer} />
        <button className="btn btn-primary" type="button" onClick={() => setEditing("new")} disabled={!users.data}>
          <Icon name="plus" />
          Créer un groupe
        </button>
      </div>

      {groups.loading && !groups.data && <Spinner />}
      {groups.error && <p className={styles.empty}>{groups.error.message}</p>}

      {groups.data && (
        <ul className={styles.list}>
          {groups.data.map((group) => (
            <li key={group.id} className={styles.row}>
              <Avatar initials={group.nom.slice(0, 2).toUpperCase()} seed={group.id} size="sm" shape="square" />
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>
                  {group.nom}
                  {group.classe && (
                    <span
                      className={`${styles.pill} ${styles.pillAccent} ${styles.inlinePill}`}
                      title="Les élèves de cette classe le rejoignent automatiquement à leur connexion PRONOTE"
                    >
                      Classe auto
                    </span>
                  )}
                </span>
                <span className={styles.rowMeta}>
                  {plural(group.membres.length, "membre")} ·{" "}
                  {group.membres
                    .map((id) => namesById[id])
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </span>
              <span className={styles.rowActions}>
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => setEditing(group)}>
                  <Icon name="edit" size={15} />
                  Modifier
                </button>
                <button className="btn btn-danger btn-sm" type="button" onClick={() => remove(group)}>
                  <Icon name="trash" size={15} />
                  <span className="visually-hidden">Supprimer</span>
                </button>
              </span>
            </li>
          ))}
          {groups.data.length === 0 && <li className={styles.empty}>Aucun groupe pour le moment.</li>}
        </ul>
      )}

      {editing && users.data && (
        <GroupForm
          initial={editing === "new" ? null : editing}
          people={users.data}
          onCancel={() => setEditing(null)}
          onSubmit={save}
        />
      )}
    </>
  );
}
