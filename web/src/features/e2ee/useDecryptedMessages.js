import { useEffect, useMemo, useState } from "react";
import { useE2ee } from "../../context/E2eeContext";
import { openFile } from "../../lib/e2ee/crypto";
import { isMedia, previewText } from "./content";

const cache = new Map();

function cacheKey(conversationId, envelope, url) {
  return `${conversationId}|${envelope.iv}|${url ? "media" : "text"}`;
}

async function mediaUrl(url, donnees) {
  const response = await fetch(url, { credentials: "same-origin" });
  if (!response.ok) {
    throw new Error("Fichier introuvable.");
  }
  const blob = await openFile(await response.arrayBuffer(), donnees.cle, donnees.iv, donnees.mime);
  return URL.createObjectURL(blob);
}

async function reveal(decrypt, conversationId, envelope, authorId, url) {
  const inner = await decrypt(conversationId, envelope, authorId);
  if (!isMedia(inner) || !url) {
    return inner;
  }
  const objectUrl = await mediaUrl(url, inner.donnees);
  return { ...inner, donnees: { ...inner.donnees, url: objectUrl, miniature: objectUrl } };
}

function revealOnce(decrypt, conversationId, envelope, authorId, url) {
  const key = cacheKey(conversationId, envelope, url);
  if (!cache.has(key)) {
    cache.set(
      key,
      reveal(decrypt, conversationId, envelope, authorId, url).then(
        (inner) => ({ inner }),
        (error) => {
          cache.delete(key);
          return { error: error.message || "Message illisible." };
        }
      )
    );
  }
  return cache.get(key);
}

function envelopeOf(donnees) {
  return donnees && { v: donnees.v, iv: donnees.iv, donnees: donnees.donnees, cles: donnees.cles };
}

export function useDecryptedMessages(conversationId, messages) {
  const { decrypt, status } = useE2ee();
  const [revealed, setRevealed] = useState({});

  useEffect(() => {
    if (status !== "ready") {
      return undefined;
    }
    let active = true;
    const pending = [];
    for (const message of messages) {
      if (message.type === "chiffre" && message.donnees) {
        pending.push(
          revealOnce(decrypt, conversationId, envelopeOf(message.donnees), message.auteurId, message.donnees.url).then(
            (result) => [cacheKey(conversationId, message.donnees, message.donnees.url), result]
          )
        );
      }
      const quoted = message.reponseA?.chiffre;
      if (quoted) {
        pending.push(
          revealOnce(decrypt, conversationId, envelopeOf(quoted), message.reponseA.auteurId, null).then((result) => [
            cacheKey(conversationId, quoted, null),
            result
          ])
        );
      }
    }
    Promise.all(pending).then((entries) => {
      if (active && entries.length) {
        setRevealed((current) => ({ ...current, ...Object.fromEntries(entries) }));
      }
    });
    return () => {
      active = false;
    };
  }, [conversationId, messages, decrypt, status]);

  return useMemo(
    () =>
      messages.map((message) => {
        let shown = message;
        if (message.type === "chiffre" && message.donnees) {
          const result = revealed[cacheKey(conversationId, message.donnees, message.donnees.url)];
          if (result?.inner) {
            shown = {
              ...message,
              type: result.inner.type,
              contenu: result.inner.contenu,
              donnees: result.inner.donnees
                ? { ...result.inner.donnees, pieceJointe: message.donnees.pieceJointe }
                : null,
              chiffreDeBoutEnBout: true,
              original: message
            };
          } else {
            shown = { ...message, dechiffrement: result?.error ?? (status === "ready" ? "pending" : "locked") };
          }
        }
        const quoted = message.reponseA?.chiffre;
        if (quoted) {
          const result = revealed[cacheKey(conversationId, quoted, null)];
          if (result?.inner) {
            shown = { ...shown, reponseA: { ...shown.reponseA, apercu: previewText(result.inner).slice(0, 160) } };
          }
        }
        return shown;
      }),
    [messages, revealed, conversationId, status]
  );
}

export function useDecryptedPreview(conversation) {
  const { decrypt, status, userId } = useE2ee();
  const envelope = conversation.dernierMessage?.chiffre;
  const [text, setText] = useState(null);

  useEffect(() => {
    if (!envelope || status !== "ready") {
      setText(null);
      return undefined;
    }
    let active = true;
    const authorId = conversation.dernierMessage.deMoi
      ? userId
      : conversation.membres.find((member) => member !== userId);
    revealOnce(decrypt, conversation.id, envelopeOf(envelope), authorId, null).then((result) => {
      if (active) {
        setText(result.inner ? previewText(result.inner) : null);
      }
    });
    return () => {
      active = false;
    };
  }, [envelope, status, decrypt, conversation.id, conversation.dernierMessage, conversation.membres, userId]);

  return text;
}
