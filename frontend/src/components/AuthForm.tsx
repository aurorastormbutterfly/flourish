"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";

import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { GOOGLE_SIGN_IN_URL } from "@/lib/auth";
import styles from "./AuthForm.module.scss";

export type AuthFormMode = "login" | "register";

interface AuthFormProps {
  mode: AuthFormMode;
  initialError?: string | null;
}

const MINIMUM_PASSWORD_LENGTH = 8;

export function AuthForm({ mode, initialError = null }: AuthFormProps) {
  const router = useRouter();
  const { login, register } = useAuth();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isRegisterMode = mode === "register";

  function validateInputs(): string | null {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      return "Please enter a valid email address.";
    }
    if (isRegisterMode && password.length < MINIMUM_PASSWORD_LENGTH) {
      return `Password must be at least ${MINIMUM_PASSWORD_LENGTH} characters long.`;
    }
    if (!isRegisterMode && password.length === 0) {
      return "Please enter your password.";
    }
    return null;
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const validationError = validateInputs();
    if (validationError !== null) {
      setErrorMessage(validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      if (isRegisterMode) {
        await register({
          email: email.trim(),
          password,
          full_name: fullName.trim() || null,
        });
      } else {
        await login({
          email: email.trim(),
          password,
        });
      }
      router.push("/checkin");
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(
          "Unable to reach the server. Please check your connection and try again.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const headingText = isRegisterMode ? "Create your account" : "Sign in";
  const subtitleText = isRegisterMode
    ? "Your health logs are private and isolated to your account."
    : "Welcome back to Flourish.";
  const submitLabel = isSubmitting
    ? isRegisterMode
      ? "Creating account..."
      : "Signing in..."
    : isRegisterMode
      ? "Create account"
      : "Sign in";

  return (
    <main id="main-content" tabIndex={-1} className={styles.wrapper}>
      <section className={styles.card} aria-labelledby="auth-form-heading">
        <div className={styles.header}>
          <h1 id="auth-form-heading" className={styles.heading}>
            {headingText}
          </h1>
          <p className={styles.subtitle}>{subtitleText}</p>
        </div>

        {errorMessage !== null && (
          <div className={styles.errorAlert} role="alert" aria-live="assertive">
            {errorMessage}
          </div>
        )}

        <a href={GOOGLE_SIGN_IN_URL} className={styles.googleButton}>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className={styles.googleIcon}
          >
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.29 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.29a12 12 0 0 0 0 10.78l4-3.1Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76Z"
            />
          </svg>
          <span>Continue with Google</span>
        </a>

        <div className={styles.divider} aria-hidden="true">
          <span>or</span>
        </div>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {isRegisterMode && (
            <div className={styles.field}>
              <label htmlFor="full-name-input" className={styles.label}>
                Full name <span className={styles.optional}>(optional)</span>
              </label>
              <input
                id="full-name-input"
                name="fullName"
                type="text"
                autoComplete="name"
                maxLength={120}
                className={styles.input}
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
              />
            </div>
          )}

          <div className={styles.field}>
            <label htmlFor="email-input" className={styles.label}>
              Email address
            </label>
            <input
              id="email-input"
              name="email"
              type="email"
              autoComplete="email"
              required
              aria-invalid={errorMessage !== null}
              className={styles.input}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="password-input" className={styles.label}>
              Password
            </label>
            <div className={styles.passwordRow}>
              <input
                id="password-input"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={
                  isRegisterMode ? "new-password" : "current-password"
                }
                required
                minLength={isRegisterMode ? MINIMUM_PASSWORD_LENGTH : undefined}
                aria-invalid={errorMessage !== null}
                aria-describedby={isRegisterMode ? "password-hint" : undefined}
                className={`${styles.input} ${styles.passwordInput}`}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                className={styles.visibilityButton}
                aria-pressed={showPassword}
                aria-label="Show password"
                onClick={() => setShowPassword((previous) => !previous)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {isRegisterMode && (
              <p id="password-hint" className={styles.hint}>
                Use at least {MINIMUM_PASSWORD_LENGTH} characters.
              </p>
            )}
          </div>

          <button
            type="submit"
            className={styles.submitButton}
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {submitLabel}
          </button>
        </form>

        <p className={styles.footer}>
          {isRegisterMode ? (
            <>
              Already have an account?{" "}
              <Link href="/login" className={styles.link}>
                Sign in
              </Link>
            </>
          ) : (
            <>
              New to Flourish?{" "}
              <Link href="/register" className={styles.link}>
                Create an account
              </Link>
            </>
          )}
        </p>
      </section>
    </main>
  );
}
