import { useState } from "react";
import { useDirectory } from "../../context/DirectoryContext";
import styles from "./StudentsPanel.module.css";

export function StudentsPanel() {
  const { students, addStudent, removeStudent } = useDirectory();
  const [nom, setNom] = useState("");
  const [classe, setClasse] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!nom.trim() || !classe.trim()) {
      return;
    }
    addStudent({ nom, classe });
    setNom("");
    setClasse("");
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
        {students.map((student) => (
          <li key={student.id} className={styles.row}>
            <div className={styles.rowInfo}>
              <span className={styles.rowName}>{student.nom}</span>
              <span className={styles.rowClasse}>{student.classe}</span>
            </div>
            <button
              className={styles.remove}
              type="button"
              onClick={() => removeStudent(student.id)}
            >
              Supprimer
            </button>
          </li>
        ))}
        {students.length === 0 && (
          <li className={styles.empty}>Aucun élève pour le moment.</li>
        )}
      </ul>
    </div>
  );
}
