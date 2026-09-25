import { useState } from "react";
import { useDirectory } from "../../context/DirectoryContext";
import styles from "./GroupsPanel.module.css";

export function GroupsPanel() {
  const { students, groups, addGroup, removeGroup, renameGroup } = useDirectory();
  const [nom, setNom] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editNom, setEditNom] = useState("");

  const toggleMember = (studentId) => {
    setSelectedIds((current) =>
      current.includes(studentId)
        ? current.filter((id) => id !== studentId)
        : [...current, studentId]
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!nom.trim() || selectedIds.length === 0) {
      return;
    }
    addGroup({ nom, membres: selectedIds });
    setNom("");
    setSelectedIds([]);
  };

  const startEditing = (group) => {
    setEditingId(group.id);
    setEditNom(group.nom);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditNom("");
  };

  const confirmEditing = (event, groupId) => {
    event.preventDefault();
    if (!editNom.trim()) {
      return;
    }
    renameGroup(groupId, editNom);
    cancelEditing();
  };

  const memberNames = (membreIds) =>
    membreIds
      .map((id) => students.find((student) => student.id === id)?.nom)
      .filter(Boolean)
      .join(", ");

  return (
    <div className={styles.panel}>
      <header className={styles.header}>
        <h1 className={styles.title}>Groupes</h1>
        <p className={styles.subtitle}>{groups.length} groupe(s) créé(s)</p>
      </header>

      <form className={styles.form} onSubmit={handleSubmit}>
        <input
          className={styles.input}
          type="text"
          value={nom}
          onChange={(event) => setNom(event.target.value)}
          placeholder="Nom du groupe"
          required
        />

        <fieldset className={styles.members}>
          <legend className={styles.membersLabel}>Membres</legend>
          {students.map((student) => (
            <label key={student.id} className={styles.memberOption}>
              <input
                type="checkbox"
                checked={selectedIds.includes(student.id)}
                onChange={() => toggleMember(student.id)}
              />
              {student.nom}
            </label>
          ))}
          {students.length === 0 && (
            <span className={styles.membersEmpty}>Ajoutez d'abord des élèves.</span>
          )}
        </fieldset>

        <button className={styles.submit} type="submit">
          Créer le groupe
        </button>
      </form>

      <ul className={styles.list}>
        {groups.map((group) =>
          editingId === group.id ? (
            <li key={group.id} className={styles.row}>
              <form className={styles.editForm} onSubmit={(event) => confirmEditing(event, group.id)}>
                <input
                  className={styles.editInput}
                  type="text"
                  value={editNom}
                  onChange={(event) => setEditNom(event.target.value)}
                  autoFocus
                  required
                />
                <div className={styles.editActions}>
                  <button className={styles.save} type="submit">
                    Enregistrer
                  </button>
                  <button className={styles.cancel} type="button" onClick={cancelEditing}>
                    Annuler
                  </button>
                </div>
              </form>
            </li>
          ) : (
            <li key={group.id} className={styles.row}>
              <div className={styles.rowInfo}>
                <span className={styles.rowName}>{group.nom}</span>
                <span className={styles.rowMembers}>{memberNames(group.membres) || "Aucun membre"}</span>
              </div>
              <div className={styles.rowActions}>
                <button className={styles.rename} type="button" onClick={() => startEditing(group)}>
                  Renommer
                </button>
                <button className={styles.remove} type="button" onClick={() => removeGroup(group.id)}>
                  Supprimer
                </button>
              </div>
            </li>
          )
        )}
        {groups.length === 0 && <li className={styles.empty}>Aucun groupe pour le moment.</li>}
      </ul>
    </div>
  );
}
