import type { Metadata } from "next";

import { AuthForm } from "@/components/AuthForm";
import { getOAuthErrorMessage } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Sign in | Flourish",
};

interface LoginPageProps {
  searchParams: Promise<{ error?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const rawError = Array.isArray(params.error) ? params.error[0] : params.error;
  const initialError = getOAuthErrorMessage(rawError);

  return <AuthForm mode="login" initialError={initialError} />;
}
