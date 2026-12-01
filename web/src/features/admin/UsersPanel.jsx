import { useMemo, useState } from "react";
import { api } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import { useResource } from "../../hooks/useResource";
import { Avatar } from "../../components/ui/Avatar";
import { Icon } from "../../components/ui/Icon";
import { Modal } from "../../components/ui/Modal";
import { Spinner } from "../../components/ui/Spinner";
import { normalize, plural } from "../../lib/format";
import styles from "./admin.module.css";

const ROLES = [
  { id: "eleve", label: "Élève", plural: "Élèves" },
  { id: "personnel", label: "Personnel", plural: "Personnel" },
  { id: "admin", label: "Administration", plural: "Administration" }
];

const EMPTY_FORM = { nom: "", role: "eleve", classe: "", fonction: "", identifiant: "" };

function UserForm({ initial, onCancel, onSubmit }) {
  const [form, setForm] = useState(initial ?? EMPTY_FORM);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        nom: form.nom,
        role: form.role,
        classe: form.role === "eleve" ? form.classe : "",
        fonction: form.role === "eleve" ? "" : form.fonction,
        identifiant: form.identifiant
      });
    } catch (failure) {
      setError(failure.message);
      setSaving(false);
    }
  };

  return (
    <Modal
      title={initial ? "Modifier l'utilisateur" : "Ajouter un utilisateur"}
      onClose={onCancel}
      footer={
        <>
          <button className="btn btn-ghost" type="button" onClick={onCancel}>
            Annuler
          </button>
          <button className="btn btn-primary" type="submit" form="user-form" disabled={saving || !form.nom.trim()}>
            {saving ? "Enregistrement…" : "Enregistrer"}
          </button>
        </>
      }
    >
      <form id="user-form" className={styles.form} onSubmit={submit}>
        {error && <p className={styles.formError}>{error}</p>}
        <label className="field">
          <span className="field-label">Nom et prénom</span>
          <input className="input" value={form.nom} onChange={set("nom")} required autoFocus />
        </label>
        <div className={styles.formRow}>
          <label className="field">
            <span className="field-label">Rôle</span>
            <select className="input" value={form.role} onChange={set("role")}>
              {ROLES.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.label}
                </option>
              ))}
            </select>
          </label>
          {form.role === "eleve" ? (
            <label className="field">
              <span className="field-label">Classe</span>
              <input className="input" value={form.classe} onChange={set("classe")} placeholder="Terminale G3" />
            </label>
          ) : (
            <label className="field">
              <span className="field-label">Fonction</span>
              <input className="input" value={form.fonction} onChange={set("fonction")} placeholder="Professeur de SES" />
            </label>
          )}
        </div>
        <label className="field">
          <span className="field-label">Identifiant PRONOTE (facultatif)</span>
          <input
            className="input"
            value={form.identifiant}
            onChange={set("identifiant")}
            placeholder="Relie ce compte à une connexion PRONOTE"
            autoCapitalize="none"
          />
        </label>
      </form>
    </Modal>
  );
}

export function UsersPanel() {
  const { user: me } = useAuth();
  const users = useResource(() => api.admin.users.list(), []);
  const [filter, setFilter] = useState("tous");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);

  const visible = useMemo(() => {
    const needle = normalize(query.trim());
    return (users.data ?? []).filter(
      (user) =>
        (filter === "tous" || user.role === filter) &&
        normalize(`${user.nom} ${user.detail} ${user.identifiant ?? ""}`).includes(needle)
    );
  }, [users.data, filter, query]);

  const save = async (values) => {
    if (editing === "new") {
      await api.admin.users.create(values);
    } else {
      await api.admin.users.update(editing.id, values);
    }
    setEditing(null);
    users.reload();
  };

  const remove = async (user) => {
    if (!window.confirm(`Supprimer ${user.nom} ? Ses conversations privées seront supprimées.`)) {
      return;
    }
    try {
      await api.admin.users.remove(user.id);
      users.reload();
    } catch (failure) {
      window.alert(failure.message);
    }
  };

  return (
    <>
      <div className={styles.toolbar}>
        <input
          className={`input ${styles.search}`}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher un nom, une classe…"
        />
        <div className={styles.filters} role="tablist">
          {[{ id: "tous", plural: "Tous" }, ...ROLES].map((role) => (
            <button
              key={role.id}
              type="button"
              role="tab"
              aria-selected={filter === role.id}
              className={[styles.filter, filter === role.id ? styles.filterActive : ""].join(" ")}
              onClick={() => setFilter(role.id)}
            >
              {role.plural}
            </button>
          ))}
        </div>
        <span className={styles.spacer} />
        <button className="btn btn-primary" type="button" onClick={() => setEditing("new")}>
          <Icon name="plus" />
          Ajouter
        </button>
      </div>

      {users.loading && !users.data && <Spinner />}
      {users.error && <p className={styles.empty}>{users.error.message}</p>}

      {users.data && (
        <>
          <p className={styles.count}>{plural(visible.length, "utilisateur")}</p>
          <ul className={styles.list}>
            {visible.map((user) => (
              <li key={user.id} className={styles.row}>
                <Avatar initials={user.avatarInitials} seed={user.id} size="sm" />
                <span className={styles.rowText}>
                  <span className={styles.rowTitle}>{user.nom}</span>
                  <span className={styles.rowMeta}>
                    {[user.detail, user.identifiant && `PRONOTE : ${user.identifiant}`].filter(Boolean).join(" · ") ||
                      "—"}
                  </span>
                </span>
                <span className={[styles.pill, user.role === "admin" ? styles.pillAccent : ""].join(" ")}>
                  {ROLES.find((role) => role.id === user.role)?.label}
                </span>
                <span className={styles.rowActions}>
                  <button
                    className="btn btn-ghost btn-sm"
                    type="button"
                    onClick={() =>
                      setEditing({
                        id: user.id,
                        nom: user.nom,
                        role: user.role,
                        classe: user.classe ?? "",
                        fonction: user.fonction ?? "",
                        identifiant: user.identifiant ?? ""
                      })
                    }
                  >
                    <Icon name="edit" size={15} />
                    Modifier
                  </button>
                  {user.id !== me.id && (
                    <button className="btn btn-danger btn-sm" type="button" onClick={() => remove(user)}>
                      <Icon name="trash" size={15} />
                      <span className="visually-hidden">Supprimer</span>
                    </button>
                  )}
                </span>
              </li>
            ))}
            {visible.length === 0 && <li className={styles.empty}>Aucun utilisateur ne correspond.</li>}
          </ul>
        </>
      )}

      {editing && (
        <UserForm
          initial={editing === "new" ? null : editing}
          onCancel={() => setEditing(null)}
          onSubmit={save}
        />
      )}
    </>
  );
}
