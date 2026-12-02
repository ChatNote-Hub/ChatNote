import { useMemo, useState } from "react";
import { api } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import { useResource } from "../../hooks/useResource";
import { useConfirm } from "../../components/feedback/ConfirmContext";
import { useToast } from "../../components/feedback/ToastContext";
import { Avatar } from "../../components/ui/Avatar";
import { Icon } from "../../components/ui/Icon";
import { Modal } from "../../components/ui/Modal";
import { Select } from "../../components/ui/Select";
import { Spinner } from "../../components/ui/Spinner";
import { normalize, plural } from "../../lib/format";
import { ROLE_LABELS, ROLE_ORDER, ROLE_PLURALS } from "../../lib/roles";
import styles from "./admin.module.css";

const ROLES = ROLE_ORDER.map((id) => ({ id, label: ROLE_LABELS[id], plural: ROLE_PLURALS[id] }));
const ROLE_TONES = { eleve: "sky", parent: "peach", professeur: "mint", personnel: "lilac", admin: "blush" };
const FUNCTION_HINTS = {
  parent: "Parent de …",
  professeur: "Professeur de SES",
  personnel: "CPE, documentaliste…",
  admin: "Direction, secrétariat…"
};

const EMPTY_FORM = { nom: "", role: "eleve", classe: "", fonction: "", identifiant: "", enfants: [] };

function ChildrenPicker({ students, value, onChange }) {
  const [query, setQuery] = useState("");
  const needle = normalize(query.trim());
  const matches = needle
    ? students
        .filter(
          (student) =>
            !value.includes(student.id) && normalize(`${student.nom} ${student.classe ?? ""}`).includes(needle)
        )
        .slice(0, 6)
    : [];
  const chosen = students.filter((student) => value.includes(student.id));

  return (
    <div className="field">
      <span className="field-label">Enfants</span>
      {chosen.length > 0 && (
        <div className={styles.chips}>
          {chosen.map((student) => (
            <button
              key={student.id}
              type="button"
              className={styles.chip}
              onClick={() => onChange(value.filter((id) => id !== student.id))}
              aria-label={`Retirer ${student.nom}`}
            >
              {student.nom}
              {student.classe && <small>{student.classe}</small>}
              <Icon name="close" size={13} />
            </button>
          ))}
        </div>
      )}
      <input
        className="input"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Chercher un élève à rattacher"
      />
      {matches.length > 0 && (
        <ul className={styles.suggestions}>
          {matches.map((student) => (
            <li key={student.id}>
              <button
                type="button"
                onClick={() => {
                  onChange([...value, student.id]);
                  setQuery("");
                }}
              >
                <Icon name="plus" size={14} />
                {student.nom}
                {student.classe && <small>{student.classe}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function UserForm({ initial, students, onCancel, onSubmit }) {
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
        identifiant: form.identifiant,
        ...(form.role === "parent" ? { enfants: form.enfants } : {})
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
            <Select
              label="Rôle"
              value={form.role}
              onChange={(role) => setForm((current) => ({ ...current, role }))}
              options={ROLES.map((role) => ({ value: role.id, label: role.label }))}
            />
          </label>
          {form.role === "eleve" ? (
            <label className="field">
              <span className="field-label">Classe</span>
              <input className="input" value={form.classe} onChange={set("classe")} placeholder="Terminale G3" />
            </label>
          ) : (
            <label className="field">
              <span className="field-label">Fonction</span>
              <input
                className="input"
                value={form.fonction}
                onChange={set("fonction")}
                placeholder={FUNCTION_HINTS[form.role]}
              />
            </label>
          )}
        </div>
        {form.role === "parent" && (
          <ChildrenPicker
            students={students}
            value={form.enfants}
            onChange={(enfants) => setForm((current) => ({ ...current, enfants }))}
          />
        )}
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
  const confirm = useConfirm();
  const toast = useToast();

  const students = useMemo(() => (users.data ?? []).filter((user) => user.role === "eleve"), [users.data]);
  const counts = useMemo(
    () => (users.data ?? []).reduce((acc, user) => ({ ...acc, [user.role]: (acc[user.role] ?? 0) + 1 }), {}),
    [users.data]
  );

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
    toast.success(editing === "new" ? `Compte de ${values.nom} créé` : "Compte enregistré");
    setEditing(null);
    users.reload();
  };

  const remove = async (user) => {
    const accepted = await confirm({
      title: `Supprimer ${user.nom} ?`,
      message: "Son compte et ses conversations privées seront supprimés définitivement.",
      confirmLabel: "Supprimer",
      danger: true
    });
    if (!accepted) {
      return;
    }
    try {
      await api.admin.users.remove(user.id);
      toast.success(`${user.nom} a été supprimé·e`);
      users.reload();
    } catch (failure) {
      toast.error(failure.message);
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
              {role.id !== "tous" && counts[role.id] > 0 && <small>{counts[role.id]}</small>}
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
                <span className={styles.rolePill} data-tone={ROLE_TONES[user.role]}>
                  {ROLE_LABELS[user.role]}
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
                        identifiant: user.identifiant ?? "",
                        enfants: user.enfants ?? []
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
          students={students}
          onCancel={() => setEditing(null)}
          onSubmit={save}
        />
      )}
    </>
  );
}
