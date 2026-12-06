"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import styles from "./AuthForm.module.scss";

export type AuthFormMode = "login" | "register";

interface AuthFormProps {
  mode: AuthFormMode;
}

const MINIMUM_PASSWORD_LENGTH = 8;

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const { login, register } = useAuth();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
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
      router.push("/dashboard");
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
