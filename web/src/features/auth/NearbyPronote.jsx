import { useEffect, useState } from "react";
import { api } from "../../api/endpoints";
import { Icon } from "../../components/ui/Icon";
import styles from "./auth.module.css";

const MAX_DISTANCE_KM = 1.5;
const MAX_RESULTS = 3;

function sameUrl(first, second) {
  return (first ?? "").replace(/\/+$/, "").toLowerCase() === (second ?? "").replace(/\/+$/, "").toLowerCase();
}

export function NearbyPronote({ school, onSwitch }) {
  const [options, setOptions] = useState([]);
  const hasPosition = typeof school.latitude === "number" && typeof school.longitude === "number";

  useEffect(() => {
    if (!hasPosition) {
      return undefined;
    }
    let active = true;
    api.establishments
      .nearby(school.latitude, school.longitude)
      .then((found) => {
        if (active) {
          setOptions(
            found
              .filter((item) => !sameUrl(item.pronoteUrl, school.pronoteUrl))
              .filter((item) => item.distanceKm === null || item.distanceKm <= MAX_DISTANCE_KM)
              .slice(0, MAX_RESULTS)
          );
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [hasPosition, school.latitude, school.longitude, school.pronoteUrl]);

  if (options.length === 0) {
    return null;
  }

  return (
    <div className={styles.nearby}>
      <p className={styles.nearbyTitle}>Ton établissement utilise peut-être le PRONOTE d'un voisin :</p>
      {options.map((option) => (
        <button key={option.pronoteUrl} type="button" className={styles.nearbyItem} onClick={() => onSwitch(option)}>
          <Icon name="school" size={18} />
          <span>
            <b>{option.nom}</b>
            {option.distanceKm !== null && <small>à {Math.round(option.distanceKm * 1000)} m</small>}
          </span>
          <Icon name="chevronRight" size={16} />
        </button>
      ))}
    </div>
  );
}
