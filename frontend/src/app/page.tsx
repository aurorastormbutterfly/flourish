import Link from "next/link";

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
          Reduce the cognitive load of tracking recurring migraines. Spot
          compounding triggers early and keep your data private to your account.
        </p>

        <div className={styles.actions}>
          <Link href="/register" className={styles.primaryLink}>
            Create an account
          </Link>
          <Link href="/login" className={styles.secondaryLink}>
            Sign in
          </Link>
        </div>
      </section>

      <HealthStatus />
    </main>
  );
}
