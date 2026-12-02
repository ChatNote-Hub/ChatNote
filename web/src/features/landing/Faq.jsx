import { Icon } from "../../components/ui/Icon";
import { FAQ } from "./content";
import { stagger } from "./useReveal";
import styles from "./LandingPage.module.css";

export function Faq() {
  return (
    <div className={styles.faq}>
      {FAQ.map((item, index) => (
        <details key={item.question} className={styles.faqItem} data-reveal="" style={stagger(index, 50)}>
          <summary>
            {item.question}
            <span className={styles.faqToggle} aria-hidden="true">
              <Icon name="plus" size={18} />
            </span>
          </summary>
          <p>{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
