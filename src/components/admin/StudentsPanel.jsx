import { useState } from "react";
import { useDirectory } from "../../context/DirectoryContext";
import styles from "./StudentsPanel.module.css";

export function StudentsPanel() {
  const { students, addStudent, removeStudent, renameStudent } = useDirectory();
  const [nom, setNom] = useState("");
  const [classe, setClasse] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editNom, setEditNom] = useState("");
  const [editClasse, setEditClasse] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!nom.trim() || !classe.trim()) {
      return;
    }
    addStudent({ nom, classe });
    setNom("");
    setClasse("");
  };

  const startEditing = (student) => {
    setEditingId(student.id);
    setEditNom(student.nom);
    setEditClasse(student.classe);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditNom("");
    setEditClasse("");
  };

  const confirmEditing = (event, studentId) => {
    event.preventDefault();
    if (!editNom.trim() || !editClasse.trim()) {
      return;
    }
    renameStudent(studentId, { nom: editNom, classe: editClasse });
    cancelEditing();
  };

  return (
    <div className={styles.panel}>
      <header className={styles.header}>
        <h1 className={styles.title}>Élèves</h1>
        <p className={styles.subtitle}>{students.length} élève(s) inscrit(s)</p>
      </header>

      <form className={styles.form} onSubmit={handleSubmit}>
        <input
          className={styles.input}
          type="text"
          value={nom}
          onChange={(event) => setNom(event.target.value)}
          placeholder="Nom et prénom"
          required
        />
        <input
          className={styles.input}
          type="text"
          value={classe}
          onChange={(event) => setClasse(event.target.value)}
          placeholder="Classe"
          required
        />
        <button className={styles.submit} type="submit">
          Ajouter l'élève
        </button>
      </form>

      <ul className={styles.list}>
        {students.map((student) =>
          editingId === student.id ? (
            <li key={student.id} className={styles.row}>
              <form className={styles.editForm} onSubmit={(event) => confirmEditing(event, student.id)}>
                <input
                  className={styles.editInput}
                  type="text"
                  value={editNom}
                  onChange={(event) => setEditNom(event.target.value)}
                  autoFocus
                  required
                />
                <input
                  className={styles.editInput}
                  type="text"
                  value={editClasse}
                  onChange={(event) => setEditClasse(event.target.value)}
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
            <li key={student.id} className={styles.row}>
              <div className={styles.rowInfo}>
                <span className={styles.rowName}>{student.nom}</span>
                <span className={styles.rowClasse}>{student.classe}</span>
              </div>
              <div className={styles.rowActions}>
                <button
                  className={styles.rename}
                  type="button"
                  onClick={() => startEditing(student)}
                >
                  Renommer
                </button>
                <button
                  className={styles.remove}
                  type="button"
                  onClick={() => removeStudent(student.id)}
                >
                  Supprimer
                </button>
              </div>
            </li>
          )
        )}
        {students.length === 0 && (
          <li className={styles.empty}>Aucun élève pour le moment.</li>
        )}
      </ul>
    </div>
  );
}
