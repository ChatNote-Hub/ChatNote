import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api/endpoints";
import {
  conversationKey,
  createIdentity,
  importPublic,
  open,
  rewrapIdentity,
  seal,
  unlockIdentity
} from "../lib/e2ee/crypto";
import { forgetIdentity, loadIdentity, saveIdentity } from "../lib/e2ee/keystore";
import { useAuth } from "./AuthContext";
import { useRealtimeEvent } from "./RealtimeContext";

const E2eeContext = createContext(null);

export class E2eeLocked extends Error {
  constructor() {
    super("Déverrouille le chiffrement de bout en bout pour écrire dans cette conversation.");
  }
}

export function E2eeProvider({ children }) {
  const { user } = useAuth();
  const [status, setStatus] = useState("loading");
  const [server, setServer] = useState(null);
  const identity = useRef(null);
  const peers = useRef(new Map());
  const current = useRef(new Map());
  const derived = useRef(new Map());

  const refresh = useCallback(async () => {
    const local = await loadIdentity();
    let remote = null;
    try {
      remote = await api.keys.mine();
    } catch (failure) {
      if (failure.status !== 404) {
        setStatus((previous) => (previous === "loading" ? "error" : previous));
        return;
      }
    }
    setServer(remote);
    if (!remote) {
      await forgetIdentity();
      identity.current = null;
      setStatus("absent");
      return;
    }
    if (local && local.userId === user.id && local.version === remote.version) {
      identity.current = local;
      setStatus("ready");
      return;
    }
    identity.current = null;
    setStatus("locked");
  }, [user.id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useRealtimeEvent(
    (event) => {
      if (event.type !== "cles") {
        return;
      }
      current.current.delete(event.userId);
      if (event.userId === user.id) {
        refresh();
      }
    },
    [refresh, user.id]
  );

  const adopt = useCallback(
    async (version, privateKey, publicKey) => {
      const stored = { userId: user.id, version, privateKey, publicKey };
      await saveIdentity(stored);
      identity.current = stored;
      derived.current.clear();
      await refresh();
    },
    [user.id, refresh]
  );

  const setup = useCallback(
    async (passphrase) => {
      const created = await createIdentity(passphrase);
      const { version } = await api.keys.create(created.publicKey, created.sauvegarde);
      await adopt(version, created.privateKey, created.publicKey);
    },
    [adopt]
  );

  const unlock = useCallback(
    async (passphrase) => {
      const remote = server ?? (await api.keys.mine());
      const privateKey = await unlockIdentity(remote.sauvegarde, passphrase);
      await adopt(remote.version, privateKey, remote.clePublique);
    },
    [server, adopt]
  );

  const changePassphrase = useCallback(
    async (oldPassphrase, newPassphrase) => {
      const sauvegarde = await rewrapIdentity(server.sauvegarde, oldPassphrase, newPassphrase);
      await api.keys.updateBackup(server.version, sauvegarde);
      await refresh();
    },
    [server, refresh]
  );

  const forget = useCallback(async () => {
    await forgetIdentity();
    identity.current = null;
    await refresh();
  }, [refresh]);

  const publicKey = useCallback(async (userId, version) => {
    const cacheKey = `${userId}:${version}`;
    if (!peers.current.has(cacheKey)) {
      const record = await api.keys.version(userId, version);
      peers.current.set(cacheKey, { spki: record.clePublique, key: await importPublic(record.clePublique) });
    }
    return peers.current.get(cacheKey);
  }, []);

  const currentVersion = useCallback(async (userId, fresh = false) => {
    if (fresh || !current.current.has(userId)) {
      const record = await api.keys.current(userId);
      current.current.set(userId, record.version);
      return record.version;
    }
    return current.current.get(userId);
  }, []);

  const keyFor = useCallback(
    async (conversationId, versions) => {
      const me = identity.current;
      if (!me) {
        throw new E2eeLocked();
      }
      const peerId = Object.keys(versions).find((id) => id !== me.userId);
      if (versions[me.userId] !== me.version) {
        throw new Error("Message chiffré avec une ancienne clé de cet appareil.");
      }
      const cacheKey = `${conversationId}|${peerId}:${versions[peerId]}|${me.version}`;
      if (!derived.current.has(cacheKey)) {
        const peer = await publicKey(peerId, versions[peerId]);
        derived.current.set(cacheKey, conversationKey(me.privateKey, peer.key, conversationId, versions));
      }
      return derived.current.get(cacheKey);
    },
    [publicKey]
  );

  const encrypt = useCallback(
    async (conversation, inner, fresh = false) => {
      const me = identity.current;
      if (!me) {
        throw new E2eeLocked();
      }
      const peerId = conversation.membres.find((id) => id !== me.userId);
      const versions = { [me.userId]: me.version, [peerId]: await currentVersion(peerId, fresh) };
      const key = await keyFor(conversation.id, versions);
      return { v: 1, ...(await seal(key, inner, `${conversation.id}|${me.userId}`)), cles: versions };
    },
    [currentVersion, keyFor]
  );

  const decrypt = useCallback(
    async (conversationId, envelope, authorId) => {
      const key = await keyFor(conversationId, envelope.cles);
      return open(key, envelope, `${conversationId}|${authorId}`);
    },
    [keyFor]
  );

  const value = useMemo(
    () => ({
      status,
      server,
      userId: user.id,
      setup,
      unlock,
      reset: setup,
      changePassphrase,
      forget,
      encrypt,
      decrypt,
      publicKey,
      currentVersion,
      refresh
    }),
    [
      status,
      server,
      user.id,
      setup,
      unlock,
      changePassphrase,
      forget,
      encrypt,
      decrypt,
      publicKey,
      currentVersion,
      refresh
    ]
  );

  return <E2eeContext.Provider value={value}>{children}</E2eeContext.Provider>;
}

export function useE2ee() {
  const context = useContext(E2eeContext);
  if (!context) {
    throw new Error("useE2ee must be used within an E2eeProvider");
  }
  return context;
}
