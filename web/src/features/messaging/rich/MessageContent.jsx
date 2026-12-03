import { FileAttachment } from "./FileAttachment";
import { ImageAttachment } from "./ImageAttachment";
import { HomeworkCard } from "./HomeworkCard";
import { AnnouncementCard } from "./AnnouncementCard";
import { LessonCard } from "./LessonCard";
import { MentionText } from "./MentionText";
import { PollCard } from "./PollCard";
import { TimetableCard } from "./TimetableCard";
import { VoiceAttachment } from "./VoiceAttachment";
import { useAuth } from "../../../context/AuthContext";
import { EncryptedPlaceholder } from "../../e2ee/EncryptedPlaceholder";
import styles from "./rich.module.css";

export function isRich(message) {
  return message.type && message.type !== "texte";
}

export function MessageContent({ message, conversationId, canClosePolls, onPollUpdate, readOnly = false }) {
  const { user } = useAuth();
  const caption = message.contenu ? <p className={styles.caption}>{message.contenu}</p> : null;

  if (message.type === "chiffre") {
    return <EncryptedPlaceholder state={message.dechiffrement} />;
  }

  const media = {
    image: ImageAttachment,
    fichier: FileAttachment,
    vocal: VoiceAttachment
  }[message.type];
  if (media && message.donnees) {
    const Attachment = media;
    return (
      <>
        <Attachment media={message.donnees} />
        {caption}
      </>
    );
  }
  if (message.type === "annonce") {
    return <AnnouncementCard title={message.donnees?.titre} text={message.contenu} />;
  }
  if (message.type === "devoir" && message.donnees) {
    return (
      <>
        <HomeworkCard homework={message.donnees} />
        {caption}
      </>
    );
  }
  if (message.type === "cours" && message.donnees) {
    return (
      <>
        <LessonCard lesson={message.donnees} />
        {caption}
      </>
    );
  }
  if (message.type === "emploi_du_temps" && message.donnees) {
    return (
      <>
        <TimetableCard days={message.donnees.jours} />
        {caption}
      </>
    );
  }
  if (message.type === "sondage" && message.sondage) {
    return (
      <>
        <PollCard
          conversationId={conversationId}
          messageId={message.id}
          poll={message.sondage}
          canClose={!readOnly && (message.auteur === "moi" || canClosePolls)}
          readOnly={readOnly}
          onUpdate={(poll) => onPollUpdate?.(message.id, poll)}
        />
        {caption}
      </>
    );
  }
  return (
    <MentionText
      text={message.contenu}
      mentions={message.mentions}
      everyone={Boolean(message.donnees?.mentionTous)}
      meId={user?.id}
    />
  );
}
