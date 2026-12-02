import { createContext, useContext, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { readStored, writeStored } from "../../lib/storage";

const ChildContext = createContext({ child: null, children: [], select: () => undefined });

export function ChildProvider({ children: content }) {
  const { children } = useAuth();
  const [selectedId, setSelectedId] = useState(() => readStored("child"));
  const child = children.find((item) => item.id === selectedId) ?? children[0] ?? null;

  const value = useMemo(
    () => ({
      child,
      children,
      select: (id) => {
        writeStored("child", id);
        setSelectedId(id);
      }
    }),
    [child, children]
  );

  return <ChildContext.Provider value={value}>{content}</ChildContext.Provider>;
}

export function useChild() {
  return useContext(ChildContext);
}
