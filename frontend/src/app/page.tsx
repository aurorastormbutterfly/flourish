import { HealthStatus } from "@/components/HealthStatus";
import styles from "./page.module.scss";

export default function HomePage() {
  return (
    <main className={styles.main}>
      <header className={styles.intro}>
        <p className={styles.eyebrow}>Flourish</p>
        <h1 className={styles.heading}>Proactive chronic condition tracking</h1>
        <p className={styles.lead}>
          Foundation scaffold is running. Next up: user authentication and your
          first migraine check-in flow.
        </p>
      </header>

      <HealthStatus />
    </main>
  );
}
