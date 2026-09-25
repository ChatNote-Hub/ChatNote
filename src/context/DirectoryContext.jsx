import { createContext, useContext, useMemo, useState } from "react";
import { INITIAL_GROUPS, INITIAL_STUDENTS } from "../data/mockData";

const DirectoryContext = createContext(null);

function buildStudentId(nom) {
  const slug = nom
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `eleve-${slug}-${Date.now()}`;
}

export function DirectoryProvider({ children }) {
  const [students, setStudents] = useState(INITIAL_STUDENTS);
  const [groups, setGroups] = useState(INITIAL_GROUPS);

  const addStudent = ({ nom, classe }) => {
    const trimmedNom = nom.trim();
    const trimmedClasse = classe.trim();
    if (!trimmedNom || !trimmedClasse) {
      return;
    }
    setStudents((current) => [
      ...current,
      { id: buildStudentId(trimmedNom), nom: trimmedNom, classe: trimmedClasse }
    ]);
  };

  const renameStudent = (studentId, { nom, classe }) => {
    const trimmedNom = nom?.trim();
    const trimmedClasse = classe?.trim();
    setStudents((current) =>
      current.map((student) =>
        student.id === studentId
          ? {
              ...student,
              nom: trimmedNom || student.nom,
              classe: trimmedClasse || student.classe
            }
          : student
      )
    );
  };

  const removeStudent = (studentId) => {
    setStudents((current) => current.filter((student) => student.id !== studentId));
    setGroups((current) =>
      current.map((group) => ({
        ...group,
        membres: group.membres.filter((memberId) => memberId !== studentId)
      }))
    );
  };

  const addGroup = ({ nom, membres }) => {
    const trimmedNom = nom.trim();
    if (!trimmedNom || membres.length === 0) {
      return;
    }
    setGroups((current) => [
      ...current,
      { id: `groupe-${Date.now()}`, nom: trimmedNom, membres }
    ]);
  };

  const renameGroup = (groupId, nom) => {
    const trimmedNom = nom.trim();
    if (!trimmedNom) {
      return;
    }
    setGroups((current) =>
      current.map((group) => (group.id === groupId ? { ...group, nom: trimmedNom } : group))
    );
  };

  const removeGroup = (groupId) => {
    setGroups((current) => current.filter((group) => group.id !== groupId));
  };

  const value = useMemo(
    () => ({
      students,
      groups,
      addStudent,
      removeStudent,
      renameStudent,
      addGroup,
      removeGroup,
      renameGroup
    }),
    [students, groups]
  );

  return <DirectoryContext.Provider value={value}>{children}</DirectoryContext.Provider>;
}

export function useDirectory() {
  const context = useContext(DirectoryContext);
  if (!context) {
    throw new Error("useDirectory must be used within a DirectoryProvider");
  }
  return context;
}
