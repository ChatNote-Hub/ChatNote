import { useCallback, useMemo } from "react";
import { api } from "../../api/endpoints";
import { useConversations } from "../../context/ConversationsContext";
import { useE2ee } from "../../context/E2eeContext";
import { sealFile } from "../../lib/e2ee/crypto";
import { innerFromBody, prepareMedia } from "./content";

const ENCRYPTED = "bout-en-bout";

export function useSecureTransport() {
  const { conversations, refresh } = useConversations();
  const { encrypt } = useE2ee();

  const conversationOf = useCallback((id) => conversations.find((item) => item.id === id), [conversations]);

  const deliver = useCallback(
    async (id, plain, sealed) => {
      const conversation = conversationOf(id);
      if (conversation?.chiffrement !== ENCRYPTED) {
        try {
          return await plain();
        } catch (failure) {
          if (failure.status !== 409) {
            throw failure;
          }
          const latest = (await api.conversations.list()).find((item) => item.id === id);
          await refresh();
          if (latest?.chiffrement !== ENCRYPTED) {
            throw failure;
          }
          return sealed(latest, true);
        }
      }
      try {
        return await sealed(conversation, false);
      } catch (failure) {
        if (failure.status !== 409) {
          throw failure;
        }
        return sealed(conversation, true);
      }
    },
    [conversationOf, refresh]
  );

  const send = useCallback(
    (id, body) =>
      deliver(
        id,
        () => api.conversations.send(id, body),
        async (conversation, fresh) => {
          const chiffre = await encrypt(conversation, innerFromBody(body), fresh);
          return api.conversations.send(id, {
            type: "chiffre",
            chiffre,
            ...(body.reponseA ? { reponseA: body.reponseA } : {})
          });
        }
      ),
    [deliver, encrypt]
  );

  const sendMedia = useCallback(
    (id, media, options) =>
      deliver(
        id,
        () => api.conversations.uploadMedia(id, media, options),
        async (conversation, fresh) => {
          const { blob, inner } = await prepareMedia(media);
          const sealed = await sealFile(blob);
          const chiffre = await encrypt(
            conversation,
            { ...inner, donnees: { ...inner.donnees, cle: sealed.cle, iv: sealed.iv } },
            fresh
          );
          return api.conversations.uploadEncrypted(id, sealed.blob, chiffre, options);
        }
      ),
    [deliver, encrypt]
  );

  const edit = useCallback(
    async (id, message, contenu) => {
      if (message.type !== "chiffre") {
        return api.conversations.edit(id, message.id, contenu);
      }
      const conversation = conversationOf(id);
      try {
        return await api.conversations.editEncrypted(
          id,
          message.id,
          await encrypt(conversation, { type: "texte", contenu, donnees: null })
        );
      } catch (failure) {
        if (failure.status !== 409) {
          throw failure;
        }
        return api.conversations.editEncrypted(
          id,
          message.id,
          await encrypt(conversation, { type: "texte", contenu, donnees: null }, true)
        );
      }
    },
    [conversationOf, encrypt]
  );

  return useMemo(() => ({ send, sendMedia, edit }), [send, sendMedia, edit]);
}
