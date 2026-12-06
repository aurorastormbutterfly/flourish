import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { test as setup } from "@playwright/test";

import { AUTH_STATE_PATH } from "./authStatePath";
import { AuthPage } from "./pages/AuthPage";
import { DashboardPage } from "./pages/DashboardPage";

setup("register a fresh E2E user and store browser auth state", async ({ page }) => {
  const uniqueSuffix = crypto.randomUUID().slice(0, 8);
  const fullName = "E2E Test User";
  const email = `e2e-${uniqueSuffix}@example.com`;
  const password = "FlourishE2ePassword123!";

  const authPage = new AuthPage(page);
  const dashboardPage = new DashboardPage(page);

  await authPage.gotoRegister();
  await authPage.registerAccount({ fullName, email, password });
  await dashboardPage.waitUntilReady(fullName);

  fs.mkdirSync(path.dirname(AUTH_STATE_PATH), { recursive: true });
  await page.context().storageState({ path: AUTH_STATE_PATH });
});
