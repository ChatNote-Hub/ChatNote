import { useEffect, useState } from "react";

let deferred = null;
const listeners = new Set();

function emit() {
  listeners.forEach((listener) => listener());
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    emit();
  });
}

export function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

export function isIos() {
  const { userAgent, maxTouchPoints, platform } = window.navigator;
  return /iPhone|iPad|iPod/.test(userAgent) || (platform === "MacIntel" && maxTouchPoints > 1);
}

export function useInstall() {
  const [, setVersion] = useState(0);

  useEffect(() => {
    const listener = () => setVersion((version) => version + 1);
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, []);

  const standalone = isStandalone();
  const ios = isIos();

  const prompt = async () => {
    if (!deferred) {
      return false;
    }
    const event = deferred;
    deferred = null;
    emit();
    await event.prompt();
    const choice = await event.userChoice;
    return choice.outcome === "accepted";
  };

  return {
    standalone,
    ios,
    canPrompt: !standalone && deferred !== null,
    needsManual: !standalone && ios,
    prompt
  };
}

export function setAppBadge(count) {
  if (!("setAppBadge" in navigator)) {
    return;
  }
  const action = count > 0 ? navigator.setAppBadge(count) : navigator.clearAppBadge();
  action.catch(() => undefined);
}
