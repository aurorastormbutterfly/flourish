import { HealthStatus } from "@/components/HealthStatus";
import styles from "./page.module.scss";

export default function HomePage() {
  return (
    <main id="main-content" tabIndex={-1} className={styles.main}>
      <section className={styles.intro} aria-labelledby="page-heading">
        <h1 id="page-heading" className={styles.heading}>
          Proactive chronic condition tracking
        </h1>
        <p className={styles.lead}>
          Foundation scaffold is running. Next up: user authentication and your
          first migraine check-in flow.
        </p>
      </section>

      <HealthStatus />
    </main>
  );
}
