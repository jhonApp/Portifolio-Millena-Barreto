import { z } from "zod";
import { TESTER_ACCESS } from "./constants";

// Environment configuration, validated per group and only when a group is used,
// so a missing payment key never blocks work that only needs the database.
// Error messages list variable names, never values.

export class ConfigError extends Error {
  group: string;
  missing: string[];

  constructor(group: string, missing: string[]) {
    super(
      `Missing or invalid environment variable(s): ${missing.join(", ")} (group: ${group})`,
    );
    this.name = "ConfigError";
    this.group = group;
    this.missing = missing;
  }
}

const required = z.string().trim().min(1);

function readGroup<S extends z.ZodRawShape>(
  group: string,
  shape: S,
): z.infer<z.ZodObject<S>> {
  const schema = z.object(shape);
  const input: Record<string, unknown> = {};
  for (const key of Object.keys(shape)) input[key] = process.env[key];
  const result = schema.safeParse(input);
  if (!result.success) {
    const missing = Array.from(
      new Set(result.error.issues.map((issue) => String(issue.path[0]))),
    );
    throw new ConfigError(group, missing);
  }
  return result.data;
}

export function getDatabaseEnv() {
  return readGroup("database", {
    SUPABASE_URL: z.string().trim().url(),
    SUPABASE_ANON_KEY: required,
    SUPABASE_SERVICE_ROLE_KEY: required,
  });
}

export function getPaymentEnv() {
  return readGroup("payment", {
    ABACATEPAY_API_KEY: required,
    ABACATEPAY_WEBHOOK_SECRET: required,
  });
}

// RF-05 only creates charges, so it needs the API key alone (the webhook secret belongs to RF-06).
export function getPaymentApiEnv() {
  return readGroup("payment-api", {
    ABACATEPAY_API_KEY: required,
  });
}

// RF-06 webhook: the shared secret (32 characters or more, an AbacatePay rule) and the public key
// AbacatePay signs every delivery with (copied from its security page into the environment).
export function getWebhookEnv() {
  return readGroup("webhook", {
    ABACATEPAY_WEBHOOK_SECRET: z.string().trim().min(32),
    ABACATEPAY_WEBHOOK_PUBLIC_KEY: required,
  });
}

// RF-07 cron route: Vercel Cron sends this value as "Authorization: Bearer <CRON_SECRET>".
export function getCronEnv() {
  return readGroup("cron", {
    CRON_SECRET: z.string().trim().min(16),
  });
}

export function getEmailEnv() {
  return readGroup("email", {
    RESEND_API_KEY: required,
    EMAIL_FROM: required,
  });
}

// Links in e-mails only need the public address of the site (getAppEnv also asks for the privacy contact).
export function getAppUrlEnv() {
  return readGroup("app-url", {
    APP_URL: z.string().trim().url(),
  });
}

export function getAdminEnv() {
  return readGroup("admin", {
    ADMIN_EMAIL: z.string().trim().toLowerCase().email(),
  });
}

export function getAppEnv() {
  return readGroup("app", {
    APP_URL: z.string().trim().url(),
    PRIVACY_CONTACT_EMAIL: z.string().trim().email(),
  });
}

export function getSessionEnv() {
  return readGroup("session", {
    SESSION_SECRET: z.string().min(32),
  });
}

/**
 * RF-01 tester access: the secret and the allowed e-mails. Unlike the other readers this one never
 * throws: a missing, empty or too short setting simply turns the access off (returns null), so the
 * registration stays the normal one. Values are never logged.
 */
export function getTesterAccessConfig(): { secret: string; emails: string[] } | null {
  const secret = (process.env.TESTER_ACCESS_SECRET ?? "").trim();
  if (secret.length < TESTER_ACCESS.SECRET_MIN_LENGTH) return null;
  const emails = (process.env.TESTER_ACCESS_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (emails.length === 0) return null;
  return { secret, emails };
}
