import { useEffect, useRef } from "react";
import { useMatch } from "react-router-dom";
import { useConversations } from "../../context/ConversationsContext";
import { useRealtimeEvent } from "../../context/RealtimeContext";
import { useToast } from "../../components/feedback/ToastContext";

const ALERT_ICONS = { notes: "star", devoirs: "book", emploi_du_temps: "calendar", vie_scolaire: "shield" };

function messageToast(conversation) {
  const last = conversation.dernierMessage;
  const group = conversation.kind !== "direct";
  const author = last.expediteur?.split(" ")[0];
  return {
    key: `conversation-${conversation.id}`,
    icon: "chat",
    title: conversation.mentionsNonLues > 0 ? `${last.expediteur} t'a mentionné·e` : conversation.nom,
    body: group && author ? `${author} : ${last.contenu}` : last.contenu,
    action: { label: "Ouvrir", to: `/messagerie/${conversation.id}` }
  };
}

export function LiveToasts() {
  const toast = useToast();
  const { conversations, status } = useConversations();
  const active = useMatch("/messagerie/:conversationId")?.params.conversationId;
  const seen = useRef(null);

  useRealtimeEvent(
    (event) => {
      if (event.type === "confidentialite") {
        toast.show({
          key: "confidentialite",
          icon: "lock",
          title: "Un de tes messages a été consulté",
          body: "L'administration traite un signalement. Le détail est dans Confidentialité.",
          duration: 10000,
          action: { label: "Voir", to: "/confidentialite" }
        });
      }
      if (event.alerte && ALERT_ICONS[event.type]) {
        toast.show({
          key: `alert-${event.type}`,
          icon: ALERT_ICONS[event.type],
          title: event.alerte.titre,
          body: event.alerte.texte,
          duration: 8000,
          action: { label: "Voir", to: event.alerte.url }
        });
      }
    },
    [toast]
  );

  useEffect(() => {
    if (status !== "ready") {
      return;
    }
    const previous = seen.current;
    seen.current = Object.fromEntries(conversations.map((item) => [item.id, item.dernierMessageA]));
    if (!previous || document.visibilityState !== "visible") {
      return;
    }
    conversations
      .filter(
        (item) =>
          item.dernierMessage &&
          !item.dernierMessage.deMoi &&
          item.nonLus > 0 &&
          (!item.sourdine || item.mentionsNonLues > 0) &&
          item.id !== active &&
          previous[item.id] !== item.dernierMessageA
      )
      .forEach((item) => toast.show(messageToast(item)));
  }, [conversations, status]);

  return null;
}
