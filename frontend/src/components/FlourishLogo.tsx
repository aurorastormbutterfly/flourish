import { useId } from "react";

import styles from "./FlourishLogo.module.scss";

interface FlourishLogoProps {
  showWordmark?: boolean;
}

export function FlourishLogo({ showWordmark = true }: FlourishLogoProps) {
  const idPrefix = useId().replace(/:/g, "");
  const brainGradientId = `${idPrefix}-brain`;
  const heartGradientId = `${idPrefix}-heart`;

  return (
    <span className={styles.logo}>
      <svg
        className={styles.mark}
        viewBox="0 0 140 106"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={brainGradientId}
            x1="40"
            y1="14"
            x2="96"
            y2="88"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--colour-brand-brain-top)" />
            <stop offset="100%" stopColor="var(--colour-brand-brain-bottom)" />
          </linearGradient>
          <linearGradient
            id={heartGradientId}
            x1="54"
            y1="30"
            x2="86"
            y2="62"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--colour-brand-heart-top)" />
            <stop offset="100%" stopColor="var(--colour-brand-heart-bottom)" />
          </linearGradient>
        </defs>

        {/* Rear tapered orbital swooshes */}
        <path
          d="M23 41C16 28 21 15 41 18C52 19 60 22 65 24C51 23 33 23 26 30C22 34 22 38 23 41Z"
          fill="var(--colour-brand-orbit-soft)"
        />
        <path
          d="M107 62C119 72 122 86 108 93C104 95 99 95 95 94C106 91 112 83 108 73C106 68 103 65 100 62L107 62Z"
          fill="var(--colour-brand-orbit-soft)"
        />

        {/* Sculpted brain silhouette with lobes and brain stem */}
        <path
          d="M46 25C49 17 59 13 67 17C73 11 85 12 90 20C98 18 107 24 108 33C115 38 116 49 110 57C111 65 104 74 96 75C93 83 92 92 87 95C82 96 81 86 78 80C73 82 67 83 61 81C54 84 44 82 40 75C31 74 25 66 26 57C20 50 22 39 29 34C29 25 38 20 46 25Z"
          fill={`url(#${brainGradientId})`}
          stroke="var(--colour-brand-outline)"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />

        {/* Subtle dark shading inside lower brain folds */}
        <path
          d="M57 76C50 74 47 68 50 62C54 67 62 71 71 70C68 75 63 77 57 76Z"
          fill="var(--colour-brand-brain-crease)"
          opacity="0.45"
        />
        <path
          d="M72 24C77 19 85 19 89 24C84 24 78 26 74 30C71 28 71 26 72 24Z"
          fill="var(--colour-brand-brain-crease)"
          opacity="0.4"
        />

        {/* Crisp internal gyri / brain fold curves */}
        <path
          d="M46 25C42 32 42 40 46 47"
          stroke="var(--colour-brand-outline)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M29 34C36 33 41 37 40 44C39 49 34 52 28 53"
          stroke="var(--colour-brand-outline)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M34 65C39 60 46 60 51 64"
          stroke="var(--colour-brand-outline)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M50 76C48 69 51 62 58 59"
          stroke="var(--colour-brand-outline)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M67 17C64 22 65 27 69 30"
          stroke="var(--colour-brand-outline)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M90 20C95 27 96 36 93 44"
          stroke="var(--colour-brand-outline)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M108 33C101 35 97 41 99 48C101 53 105 55 109 56"
          stroke="var(--colour-brand-outline)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M96 75C89 74 84 69 83 62"
          stroke="var(--colour-brand-outline)"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Nested centre heart */}
        <path
          d="M70 64C70 64 53 53.5 53 42.2C53 36.4 57.5 32 62.8 32C66.1 32 68.7 33.7 70 36.3C71.3 33.7 73.9 32 77.2 32C82.5 32 87 36.4 87 42.2C87 53.5 70 64 70 64Z"
          fill={`url(#${heartGradientId})`}
          stroke="var(--colour-brand-outline)"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />

        {/* Foreground tapered orbital swoosh */}
        <path
          d="M27 72C22 86 38 96 68 85C98 73 125 46 123 26C122 19 116 15 109 15C116 19 119 25 117 34C112 52 88 70 62 79C40 87 28 84 27 72Z"
          fill="var(--colour-brand-orbit)"
        />

        {/* Four-point sparkle */}
        <path
          d="M19 52L21.2 57.3L26.5 59.5L21.2 61.7L19 67L16.8 61.7L11.5 59.5L16.8 57.3L19 52Z"
          fill="var(--colour-brand-orbit)"
        />
      </svg>

      {showWordmark && <span className={styles.wordmark}>Flourish</span>}
    </span>
  );
}
