import { useCallback, useEffect, useState } from "react";
import { api } from "../../api/endpoints";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";

const GEO_ERRORS = {
  1: "Autorisez la localisation dans votre navigateur pour trouver les établissements proches.",
  2: "Position indisponible pour le moment.",
  3: "La localisation a pris trop de temps."
};

export function useSchoolSearch() {
  const [query, setQuery] = useState("");
  const debounced = useDebouncedValue(query.trim(), 300);
  const [results, setResults] = useState([]);
  const [mode, setMode] = useState("idle");
  const [error, setError] = useState(null);

  useEffect(() => {
    if (debounced.length < 2) {
      if (mode === "search") {
        setResults([]);
        setMode("idle");
      }
      return undefined;
    }
    const controller = new AbortController();
    setMode("search");
    setError(null);
    api.establishments
      .search(debounced, controller.signal)
      .then(setResults)
      .catch((failure) => {
        if (failure.name !== "AbortError") {
          setError(failure.message);
        }
      });
    return () => controller.abort();
  }, [debounced]);

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setError("La localisation n'est pas disponible sur cet appareil.");
      return;
    }
    setMode("locating");
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          setResults(await api.establishments.nearby(coords.latitude, coords.longitude));
          setMode("nearby");
        } catch (failure) {
          setError(failure.message);
          setMode("idle");
        }
      },
      (failure) => {
        setError(GEO_ERRORS[failure.code] ?? "Localisation impossible.");
        setMode("idle");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
    );
  }, []);

  return { query, setQuery, results, mode, error, locate };
}
