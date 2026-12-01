import { useEffect, useRef, useState } from "react";
import { Icon } from "../../../components/ui/Icon";
import { formatDuration } from "../../../lib/format";
import styles from "./media.module.css";

const BARS = 28;

function waveform(seed) {
  let value = 0;
  for (const char of seed) {
    value = (value * 33 + char.charCodeAt(0)) >>> 0;
  }
  return Array.from({ length: BARS }, (_, index) => {
    value = (value * 1103515245 + 12345) >>> 0;
    return 0.3 + ((value >>> 16) % 70) / 100 - Math.abs(index - BARS / 2) / (BARS * 3);
  });
}

export function VoiceAttachment({ media }) {
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [failed, setFailed] = useState(false);
  const bars = useRef(waveform(media.pieceJointe)).current;
  const total = media.dureeMs ?? 0;

  useEffect(() => {
    const element = audio.current;
    return () => element?.pause();
  }, []);

  const toggle = () => {
    const element = audio.current;
    if (!element) {
      return;
    }
    if (element.paused) {
      element.play().catch(() => setFailed(true));
    } else {
      element.pause();
    }
  };

  const seek = (event) => {
    const element = audio.current;
    const duration = Number.isFinite(element?.duration) ? element.duration : total / 1000;
    if (!element || !duration) {
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    element.currentTime = ((event.clientX - box.left) / box.width) * duration;
  };

  return (
    <div className={styles.voice}>
      <button
        type="button"
        className={styles.play}
        onClick={toggle}
        aria-label={playing ? "Pause" : "Écouter le message vocal"}
        disabled={failed}
      >
        <Icon name={playing ? "pause" : "play"} size={16} />
      </button>
      <div className={styles.wave} onClick={seek} role="presentation">
        {bars.map((height, index) => (
          <span
            key={index}
            className={index / BARS < progress ? styles.barPlayed : styles.bar}
            style={{ height: `${Math.max(0.15, Math.min(1, height)) * 100}%` }}
          />
        ))}
      </div>
      <span className={styles.duration}>
        {failed ? "Lecture impossible" : formatDuration(playing || elapsed ? elapsed * 1000 : total)}
      </span>
      <audio
        ref={audio}
        src={media.url}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
          setElapsed(0);
        }}
        onTimeUpdate={(event) => {
          const element = event.currentTarget;
          const duration = Number.isFinite(element.duration) ? element.duration : total / 1000;
          setElapsed(element.currentTime);
          setProgress(duration ? element.currentTime / duration : 0);
        }}
        onError={() => setFailed(true)}
      />
    </div>
  );
}
