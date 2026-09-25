import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useMessages } from "../../context/MessagesContext";
import { ESTABLISHMENT } from "../../data/mockData";
import styles from "./Sidebar.module.css";

function formatPreview(conversation) {
  const lastMessage = conversation.messages[conversation.messages.length - 1];
  const prefix = lastMessage.expediteur ? `${lastMessage.expediteur} : ` : "";
  return `${prefix}${lastMessage.contenu}`;
}

export function Sidebar({ activeConversationId }) {
  const { user, logout, isAdmin } = useAuth();
  const { conversations } = useMessages();

  return (
    <aside className={styles.sidebar}>
      <div className={styles.header}>
        <span className={styles.establishment}>{ESTABLISHMENT.name}</span>
        <span className={styles.city}>{ESTABLISHMENT.city}</span>
      </div>

      <div className={styles.userCard}>
        <div className={styles.userAvatar}>{user.avatarInitials}</div>
        <div className={styles.userInfo}>
          <span className={styles.userName}>{user.nom}</span>
          <span className={styles.userClasse}>{user.classe}</span>
        </div>
        <button className={styles.logoutButton} onClick={logout} type="button">
          Déconnexion
        </button>
      </div>

      <nav className={styles.list}>
        {conversations.map((conversation) => (
          <NavLink
            key={conversation.id}
            to={`/messagerie/${conversation.id}`}
            className={[
              styles.item,
              conversation.id === activeConversationId ? styles.itemActive : ""
            ].join(" ")}
          >
            <div className={styles.itemAvatar}>{conversation.avatarInitials}</div>
            <div className={styles.itemBody}>
              <div className={styles.itemTopRow}>
                <span className={styles.itemName}>{conversation.nom}</span>
              </div>
              <span className={styles.itemPreview}>{formatPreview(conversation)}</span>
            </div>
          </NavLink>
        ))}
      </nav>

      {isAdmin && (
        <NavLink to="/administration" className={styles.adminLink}>
          Administration
        </NavLink>
      )}
    </aside>
  );
}
