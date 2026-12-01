import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { getDatabaseEnv } from "@/lib/diagnostico/env";
import type { Database } from "@/lib/diagnostico/database.types";
import { EmailProviderError, type EmailProvider } from "@/lib/diagnostico/email-provider";
import { generateDiagnosis } from "@/lib/diagnostico/generation";
import { DIAGNOSIS_BUCKET, diagnosisPdfPath } from "@/lib/diagnostico/diagnosis-storage";
import { mintResultToken } from "@/lib/diagnostico/result-token";
import { type StepSpec, version2Steps } from "../../support/version2-set";
import { PixGatewayError, type ChargeStatus, type PixCharge, type PixGateway } from "@/lib/diagnostico/pix-gateway";

const options = { auth: { persistSession: false, autoRefreshToken: false } };

export function adminClient(): SupabaseClient<Database> {
  const env = getDatabaseEnv();
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, options);
}

export function anonClient(): SupabaseClient<Database> {
  const env = getDatabaseEnv();
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, options);
}

export const TABLES = [
  "customers",
  "purchase_attempts",
  "consent_records",
  "questionnaire_versions",
  "questions",
  "alternatives",
  "answers",
  "orders",
  "payments",
  "webhook_events",
  "results",
  "deliveries",
  "result_tokens",
  "content_versions",
  "content_templates",
  "automation_errors",
  "deletion_requests",
  "rate_limits",
  "tester_access_checks",
] as const;

export function uniqueVersion(): number {
  return 100000 + Math.floor(Math.random() * 900000);
}

export async function createCustomer(db: SupabaseClient<Database>) {
  const { data, error } = await db
    .from("customers")
    .insert({
      name: "Maria Teste Silva",
      email: `teste-${randomUUID()}@example.com`,
      whatsapp: "+5511912345678",
    })
    .select()
    .single();
  if (error) throw new Error(`createCustomer: ${error.message}`);
  return data;
}

export async function createAttempt(
  db: SupabaseClient<Database>,
  customerId: string,
  preference: "email" | "whatsapp" | "both" = "both",
) {
  const { data, error } = await db
    .from("purchase_attempts")
    .insert({ customer_id: customerId, delivery_preference: preference })
    .select()
    .single();
  if (error) throw new Error(`createAttempt: ${error.message}`);
  return data;
}

export async function createOrder(
  db: SupabaseClient<Database>,
  attemptId: string,
  status: string = "PENDING",
) {
  const { data, error } = await db
    .from("orders")
    .insert({
      attempt_id: attemptId,
      amount_cents: 990,
      status,
      failure_reason: status === "FAILED" ? "PIX_EXPIRED" : null,
    })
    .select()
    .single();
  if (error) throw new Error(`createOrder: ${error.message}`);
  return data;
}

export async function createVersion(
  db: SupabaseClient<Database>,
  status: "draft" | "published" | "archived" = "archived",
) {
  const { data, error } = await db
    .from("questionnaire_versions")
    .insert({ version: uniqueVersion(), status })
    .select()
    .single();
  if (error) throw new Error(`createVersion: ${error.message}`);
  return data;
}

export async function createQuestion(
  db: SupabaseClient<Database>,
  versionId: string,
  position: number,
) {
  const { data, error } = await db
    .from("questions")
    .insert({ version_id: versionId, position, text: `Pergunta ${position}` })
    .select()
    .single();
  if (error) throw new Error(`createQuestion: ${error.message}`);
  return data;
}

export const validContent = { blocks: [] };
export const validPoints = {
  esportivo_natural: 1,
  tradicional: 2,
  elegante: 6,
  romantico: 4,
  criativo: 1,
  dramatico: 1,
};

/**
 * Throwaway questionnaire version with 15 questions x 4 alternatives (styles from `styleFor`).
 * Returns the version and its questions with their alternatives.
 */
export async function createFullVersion(
  db: SupabaseClient<Database>,
  status: "draft" | "published" | "archived" = "archived",
  styleFor: (questionPosition: number, alternativePosition: number) => Database["public"]["Tables"]["alternatives"]["Row"]["style"] = (_, alt) =>
    (["elegante", "tradicional", "romantico", "esportivo_natural"] as const)[alt - 1],
) {
  const version = await createVersion(db, status);
  const { data: questions, error } = await db
    .from("questions")
    .insert(
      Array.from({ length: 15 }, (_, i) => ({
        version_id: version.id,
        position: i + 1,
        text: `Pergunta de teste ${i + 1}`,
      })),
    )
    .select();
  if (error) throw new Error(`createFullVersion: ${error.message}`);
  const rows = questions!.flatMap((question) =>
    [1, 2, 3, 4].map((position) => ({
      question_id: question.id,
      position,
      text: `Alternativa ${question.position}.${position}`,
      style: styleFor(question.position, position),
      weight: 1,
    })),
  );
  const { error: altError } = await db.from("alternatives").insert(rows);
  if (altError) throw new Error(`createFullVersion: ${altError.message}`);
  const { data: alternatives } = await db
    .from("alternatives")
    .select("id, question_id, position")
    .in("question_id", questions!.map((q) => q.id))
    .order("position");
  return {
    version,
    questions: questions!
      .sort((a, b) => a.position - b.position)
      .map((question) => ({
        ...question,
        alternatives: (alternatives ?? []).filter((alt) => alt.question_id === question.id),
      })),
  };
}

/**
 * Saves answers (first alternative of each question) for an attempt on the published version.
 * `count` limits how many of the 15 questions are answered, in question order.
 */
export async function fillAnswers(db: SupabaseClient<Database>, attemptId: string, count = 15) {
  const { data: published, error } = await db
    .from("questionnaire_versions")
    .select("id")
    .eq("status", "published")
    .single();
  if (error) throw new Error(`fillAnswers: ${error.message}`);
  const { data: questions } = await db
    .from("questions")
    .select("id, position")
    .eq("version_id", published.id)
    .order("position");
  const picked = (questions ?? []).slice(0, count);
  for (const question of picked) {
    const { data: alternative } = await db
      .from("alternatives")
      .select("id")
      .eq("question_id", question.id)
      .order("position")
      .limit(1)
      .single();
    const { error: insertError } = await db.from("answers").insert({
      attempt_id: attemptId,
      version_id: published.id,
      question_id: question.id,
      alternative_id: alternative!.id,
    });
    if (insertError) throw new Error(`fillAnswers: ${insertError.message}`);
  }
}

type GatewayCall = { orderId: string; amountCents: number; expiresInSeconds: number };

/**
 * A gateway that records its calls. `status` is what getCharge reports for every charge
 * (change it per test); `failCreate` / `failCheck` make the matching call throw.
 */
export function recordingGateway(
  options: { failCreate?: boolean; failCheck?: boolean; delayMs?: number; status?: ChargeStatus } = {},
) {
  const calls: GatewayCall[] = [];
  const checks: string[] = [];
  const state = { status: options.status ?? ("PENDING" as ChargeStatus), failCheck: options.failCheck ?? false };
  let counter = 0;
  const gateway: PixGateway = {
    async createCharge(input): Promise<PixCharge> {
      calls.push({ orderId: input.orderId, amountCents: input.amountCents, expiresInSeconds: input.expiresInSeconds });
      if (options.delayMs) await new Promise((resolve) => setTimeout(resolve, options.delayMs));
      if (options.failCreate) throw new PixGatewayError("GATEWAY_UNAVAILABLE");
      counter += 1;
      return {
        chargeId: `test_${input.orderId}_${counter}`,
        pixCode: `CODE-${counter}`,
        qrImage: "data:image/png;base64,AAA",
        expiresAt: new Date(Date.now() + input.expiresInSeconds * 1000).toISOString(),
      };
    },
    async getCharge(chargeId) {
      checks.push(chargeId);
      if (state.failCheck) throw new PixGatewayError("GATEWAY_UNAVAILABLE");
      return { status: state.status, expiresAt: null };
    },
  };
  return { gateway, calls, checks, state };
}

/** An order in the given status with a PENDING payment of 990 cents. */
export async function createOrderWithPayment(
  db: SupabaseClient<Database>,
  attemptId: string,
  status: "PENDING" | "FAILED" | "APPROVED" = "PENDING",
  amountCents = 990,
) {
  const order = await createOrder(db, attemptId, status);
  const chargeId = `test_${randomUUID()}`;
  const { data: payment, error } = await db
    .from("payments")
    .insert({
      order_id: order.id,
      provider_charge_id: chargeId,
      amount_cents: amountCents,
      pix_br_code: "CODE",
      pix_qr_image: "data:image/png;base64,AAA",
      expires_at: new Date(Date.now() + 1800_000).toISOString(),
    })
    .select()
    .single();
  if (error) throw new Error(`createOrderWithPayment: ${error.message}`);
  return { order, payment, chargeId };
}

export type ReadPdf = { pages: string[]; width: number; height: number; bytes: number };

/** Reads a PDF back: the text of every page and the size of the first page. */
export async function readPdf(bytes: Uint8Array): Promise<ReadPdf> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const loading = pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: false });
  const doc = await loading.promise;
  const pages: string[] = [];
  let width = 0;
  let height = 0;
  for (let number = 1; number <= doc.numPages; number++) {
    const page = await doc.getPage(number);
    if (number === 1) {
      const viewport = page.getViewport({ scale: 1 });
      width = viewport.width;
      height = viewport.height;
    }
    const text = await page.getTextContent();
    pages.push(
      text.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim(),
    );
  }
  await loading.destroy();
  return { pages, width, height, bytes: bytes.length };
}

/**
 * Saves the 15 answers of an attempt on the published version, choosing for each question the
 * alternative at index `choose(position)` (0 to 3 in the stored order).
 */
export async function fillAnswersWith(
  db: SupabaseClient<Database>,
  attemptId: string,
  choose: (questionPosition: number) => number,
) {
  const { data: published } = await db.from("questionnaire_versions").select("id").eq("status", "published").single();
  const { data: questions } = await db.from("questions").select("id, position").eq("version_id", published!.id).order("position");
  for (const question of questions ?? []) {
    const { data: alternatives } = await db
      .from("alternatives")
      .select("id")
      .eq("question_id", question.id)
      .order("position");
    const alternative = alternatives![choose(question.position) % alternatives!.length];
    const { error } = await db.from("answers").insert({
      attempt_id: attemptId,
      version_id: published!.id,
      question_id: question.id,
      alternative_id: alternative.id,
    });
    if (error) throw new Error(`fillAnswersWith: ${error.message}`);
  }
}

/** A customer with an attempt, 15 answers and an APPROVED order with a PAID payment. */
export async function createApprovedOrder(
  db: SupabaseClient<Database>,
  options: {
    name?: string;
    email?: string;
    preference?: "email" | "whatsapp" | "both";
    choose?: (questionPosition: number) => number;
    answers?: number;
  } = {},
) {
  const { data: customer, error } = await db
    .from("customers")
    .insert({
      name: options.name ?? "Maria Teste Silva",
      email: options.email ?? `teste-${randomUUID()}@example.com`,
      whatsapp: "+5511912345678",
    })
    .select()
    .single();
  if (error) throw new Error(`createApprovedOrder: ${error.message}`);
  const attempt = await createAttempt(db, customer.id, options.preference);
  if (options.answers === undefined || options.answers === 15) {
    await fillAnswersWith(db, attempt.id, options.choose ?? (() => 0));
  } else {
    await fillAnswers(db, attempt.id, options.answers);
  }
  const { order } = await createOrderWithPayment(db, attempt.id, "APPROVED");
  await db.from("payments").update({ status: "PAID" }).eq("order_id", order.id);
  await db.from("orders").update({ approved_at: new Date().toISOString() }).eq("id", order.id);
  return { customerId: customer.id, attemptId: attempt.id, orderId: order.id, name: customer.name };
}


type RecordedEmail = { to: string; subject: string; html: string; text: string; attachments?: { filename: string; content: Uint8Array }[] };

/** An e-mail provider that records what it is asked to send. `fail` makes every send fail. */
export function recordingEmailProvider(options: { fail?: boolean; delayMs?: number } = {}) {
  const sent: RecordedEmail[] = [];
  const state = { fail: options.fail ?? false };
  const provider: EmailProvider = {
    async send(message) {
      if (options.delayMs) await new Promise((resolve) => setTimeout(resolve, options.delayMs));
      if (state.fail) throw new EmailProviderError("EMAIL_UNAVAILABLE");
      sent.push(message);
      return { providerId: `rec_${sent.length}` };
    },
  };
  return { provider, sent, state };
}


/** An approved order whose diagnosis was generated by the real RF-07 pipeline (fake PDF bytes, no delivery yet). */
export async function createGeneratedOrder(
  db: SupabaseClient<Database>,
  options: Parameters<typeof createApprovedOrder>[1] = {},
) {
  const created = await createApprovedOrder(db, options);
  await generateDiagnosis(db, created.orderId, {
    deps: {
      renderPdf: async () => new TextEncoder().encode("%PDF-1.4 fake"),
      onDiagnosisReady: async () => {},
    },
  });
  const { data: result } = await db.from("results").select("*").eq("order_id", created.orderId).single();
  const { data: customer } = await db.from("customers").select("email").eq("id", created.customerId).single();
  return { ...created, email: customer!.email, result: result! };
}

// ---- RF-09 helpers: aged data and the records an erasure has to remove ----

/** Makes an attempt older than its 7 days (its cookie and its retention window are over). */
export async function expireAttempt(db: SupabaseClient<Database>, attemptId: string) {
  const { error } = await db
    .from("purchase_attempts")
    .update({ expires_at: new Date(Date.now() - 3600_000).toISOString() })
    .eq("id", attemptId);
  if (error) throw new Error(`expireAttempt: ${error.message}`);
}

/** A paid order (PAID payment) of an attempt in the given status, approved `monthsAgo` months ago. */
export async function addPaidOrder(
  db: SupabaseClient<Database>,
  attemptId: string,
  options: { status?: "APPROVED" | "PROCESSING" | "DELIVERED" | "FAILED"; monthsAgo?: number } = {},
) {
  const { order, payment, chargeId } = await createOrderWithPayment(db, attemptId, "APPROVED");
  const approvedAt = new Date(Date.now() - (options.monthsAgo ?? 0) * 31 * 86400_000).toISOString();
  await db.from("payments").update({ status: "PAID", paid_at: approvedAt }).eq("order_id", order.id);
  const status = options.status ?? "DELIVERED";
  await db
    .from("orders")
    .update({
      status,
      approved_at: approvedAt,
      failure_reason: status === "FAILED" ? "GENERATION_FAILED" : null,
    })
    .eq("id", order.id);
  return { orderId: order.id, paymentId: payment.id, chargeId };
}

/** A result, an e-mail delivery and an access token for a paid order, with the stored PDF reference. */
export async function addDiagnosisRecords(db: SupabaseClient<Database>, orderId: string) {
  const { data: version } = await db.from("questionnaire_versions").select("id").eq("status", "published").single();
  const { error } = await db.from("results").insert({
    order_id: orderId,
    version_id: version!.id,
    points: validPoints,
    predominant_style: "elegante",
    secondary_style: "romantico",
    content: validContent,
    pdf_path: `${orderId}.pdf`,
  });
  if (error) throw new Error(`addDiagnosisRecords: ${error.message}`);
  await db.from("deliveries").insert({ order_id: orderId, channel: "email", status: "SENT" });
  await db
    .from("result_tokens")
    .insert({ order_id: orderId, token_hash: `hash-${randomUUID()}`, expires_at: new Date(Date.now() + 86400_000).toISOString() });
}

/** A customer with one attempt and 15 answers (no order). */
export async function createCustomerWithAnswers(db: SupabaseClient<Database>, email?: string) {
  const { data: customer, error } = await db
    .from("customers")
    .insert({ name: "Maria Teste Silva", email: email ?? `teste-${randomUUID()}@example.com`, whatsapp: "+5511912345678" })
    .select()
    .single();
  if (error) throw new Error(`createCustomerWithAnswers: ${error.message}`);
  const attempt = await createAttempt(db, customer.id);
  await fillAnswersWith(db, attempt.id, () => 0);
  await db.from("consent_records").insert({
    attempt_id: attempt.id,
    customer_id: customer.id,
    consent_text_version: "consent-v1",
    consent_text: "Autorizo",
  });
  return { customerId: customer.id, attemptId: attempt.id, email: customer.email };
}

/**
 * A customer with one attempt marked as a test (inserted directly, as the RF-01 SQL contract
 * allows) and 15 answers. `isTest: false` gives the same fixture for a normal attempt.
 */
export async function createTestAttemptWithAnswers(
  db: SupabaseClient<Database>,
  options: { isTest?: boolean; answers?: number } = {},
) {
  const { data: customer, error } = await db
    .from("customers")
    .insert({ name: "Maria Teste Silva", email: `teste-${randomUUID()}@example.com`, whatsapp: "+5511912345678" })
    .select()
    .single();
  if (error) throw new Error(`createTestAttemptWithAnswers: ${error.message}`);
  const { data: attempt, error: attemptError } = await db
    .from("purchase_attempts")
    .insert({ customer_id: customer.id, delivery_preference: "email", is_test: options.isTest ?? true })
    .select()
    .single();
  if (attemptError) throw new Error(`createTestAttemptWithAnswers: ${attemptError.message}`);
  if (options.answers === undefined || options.answers === 15) {
    await fillAnswersWith(db, attempt.id, () => 0);
  } else {
    await fillAnswers(db, attempt.id, options.answers);
  }
  return { customerId: customer.id, attemptId: attempt.id, email: customer.email };
}

export type TwoChoiceFixture = {
  version: Database["public"]["Tables"]["questionnaire_versions"]["Row"];
  /** Questions 1 to 3 allow two choices; question 4 allows one. Alternatives are in position order. */
  questions: {
    id: string;
    position: number;
    maxChoices: number;
    alternatives: { id: string; position: number; style: Database["public"]["Tables"]["alternatives"]["Row"]["style"] }[];
  }[];
};

const FIXTURE_STYLES = ["elegante", "tradicional", "romantico", "esportivo_natural"] as const;

/**
 * A non-published questionnaire version with the quiz v2 rules (2 points, 1 point, tie-break by
 * points), 3 questions that allow two choices and 1 that allows one, each with 4 alternatives of
 * 4 different styles. Version 1 is never touched. Remove it with `cleanupFixture`.
 */
export async function createTwoChoiceFixture(db: SupabaseClient<Database>): Promise<TwoChoiceFixture> {
  const { data: version, error } = await db
    .from("questionnaire_versions")
    .insert({
      version: uniqueVersion(),
      status: "archived",
      first_choice_points: 2,
      second_choice_points: 1,
      late_tiebreak_basis: "points",
    })
    .select()
    .single();
  if (error) throw new Error(`createTwoChoiceFixture: ${error.message}`);
  const { data: questions, error: questionError } = await db
    .from("questions")
    .insert(
      [1, 2, 3, 4].map((position) => ({
        version_id: version.id,
        position,
        text: `Pergunta de teste ${position}`,
        max_choices: position === 4 ? 1 : 2,
      })),
    )
    .select();
  if (questionError) throw new Error(`createTwoChoiceFixture: ${questionError.message}`);
  const { error: alternativeError } = await db.from("alternatives").insert(
    questions!.flatMap((question) =>
      FIXTURE_STYLES.map((style, index) => ({
        question_id: question.id,
        position: index + 1,
        text: `Alternativa ${question.position}.${index + 1}`,
        style,
        weight: 1,
      })),
    ),
  );
  if (alternativeError) throw new Error(`createTwoChoiceFixture: ${alternativeError.message}`);
  const { data: alternatives } = await db
    .from("alternatives")
    .select("id, question_id, position, style")
    .in("question_id", questions!.map((question) => question.id))
    .order("position");
  return {
    version,
    questions: questions!
      .sort((a, b) => a.position - b.position)
      .map((question) => ({
        id: question.id,
        position: question.position,
        maxChoices: question.max_choices,
        alternatives: (alternatives ?? [])
          .filter((alternative) => alternative.question_id === question.id)
          .map(({ id, position, style }) => ({ id, position, style })),
      })),
  };
}

/**
 * Pins an attempt to a fixture version by inserting its first answer directly (`save_answer` only
 * pins to a published version). Uses the first alternative of the first question.
 */
export async function pinAttemptToVersion(
  db: SupabaseClient<Database>,
  attemptId: string,
  fixture: TwoChoiceFixture,
) {
  const question = fixture.questions[0];
  const { error } = await db.from("answers").insert({
    attempt_id: attemptId,
    version_id: fixture.version.id,
    question_id: question.id,
    alternative_id: question.alternatives[0].id,
  });
  if (error) throw new Error(`pinAttemptToVersion: ${error.message}`);
}

/** Deletes the fixture by id: its answers first (alternatives are restricted), then the version. */
export async function cleanupFixture(db: SupabaseClient<Database>, fixture: TwoChoiceFixture) {
  await db.from("answers").delete().eq("version_id", fixture.version.id);
  await db.from("questionnaire_versions").delete().eq("id", fixture.version.id);
}

/**
 * Publishes a version for the duration of `fn` and restores the previous state afterwards: the
 * previously published version is published again (with its original `published_at`) and the
 * target returns to the status it had. The restore uses direct updates, so it works even when the
 * previous version would not pass the publish validation (for example a throwaway fixture).
 */
export async function publishVersionTemporarily<T>(
  db: SupabaseClient<Database>,
  versionId: string,
  fn: () => Promise<T>,
): Promise<T> {
  const { data: previous } = await db
    .from("questionnaire_versions")
    .select("id, status, published_at")
    .eq("status", "published")
    .maybeSingle();
  const { data: target } = await db
    .from("questionnaire_versions")
    .select("status, published_at")
    .eq("id", versionId)
    .single();
  const { error } = await db.rpc("publish_questionnaire_version", { p_version: versionId });
  if (error) throw new Error(`publishVersionTemporarily: ${error.message}`);
  try {
    return await fn();
  } finally {
    await db
      .from("questionnaire_versions")
      .update({ status: target?.status ?? "archived", published_at: target?.published_at ?? null })
      .eq("id", versionId);
    if (previous) {
      await db
        .from("questionnaire_versions")
        .update({ status: "published", published_at: previous.published_at })
        .eq("id", previous.id);
    }
  }
}

/**
 * A throwaway version with the quiz v2 rules and the given structure (the seeded structure of
 * version 2 by default): every step gets its kind, chapter and `max_choices`, and the texts are
 * "Pergunta de teste N" and "Alternativa N.M". Remove it with `deleteVersions`.
 */
export async function createVersionFromSteps(
  db: SupabaseClient<Database>,
  steps: StepSpec[] = version2Steps(),
  status: "draft" | "archived" = "draft",
) {
  const { data: version, error } = await db
    .from("questionnaire_versions")
    .insert({
      version: uniqueVersion(),
      status,
      first_choice_points: 2,
      second_choice_points: 1,
      late_tiebreak_basis: "points",
    })
    .select()
    .single();
  if (error) throw new Error(`createVersionFromSteps: ${error.message}`);
  const { data: questions, error: questionError } = await db
    .from("questions")
    .insert(
      steps.map((step) => ({
        version_id: version.id,
        position: step.position,
        text: `Pergunta de teste ${step.position}`,
        kind: step.kind,
        chapter: step.chapter,
        max_choices: step.kind === "duel" ? 1 : 2,
      })),
    )
    .select();
  if (questionError) throw new Error(`createVersionFromSteps: ${questionError.message}`);
  const { error: alternativeError } = await db.from("alternatives").insert(
    questions!.flatMap((question) => {
      const step = steps.find((candidate) => candidate.position === question.position)!;
      return step.styles.map((style, index) => ({
        question_id: question.id,
        position: index + 1,
        text: `Alternativa ${question.position}.${index + 1}`,
        style,
        weight: 1,
      }));
    }),
  );
  if (alternativeError) throw new Error(`createVersionFromSteps: ${alternativeError.message}`);
  return version;
}

/** Deletes throwaway versions by id: their answers first (alternatives are restricted). */
export async function deleteVersions(db: SupabaseClient<Database>, versionIds: string[]) {
  if (versionIds.length === 0) return;
  await db.from("answers").delete().in("version_id", versionIds);
  await db.from("questionnaire_versions").delete().in("id", versionIds);
}

/**
 * Makes version 1 the published version for the tests of a file that are about version 1, whatever
 * the database holds (after the real release version 2 is live), and returns the function that puts
 * every status back as it was. Call the returned function in `afterAll`.
 */
export async function makeVersionOneLive(db: SupabaseClient<Database>): Promise<() => Promise<void>> {
  const { data } = await db
    .from("questionnaire_versions")
    .select("id, version, status, published_at")
    .or("version.eq.1,status.eq.published");
  const saved = data ?? [];
  const versionOne = saved.find((row) => row.version === 1);
  if (!versionOne) throw new Error("makeVersionOneLive: version 1 does not exist");
  if (versionOne.status !== "published") {
    await db.from("questionnaire_versions").update({ status: "archived" }).eq("status", "published");
    await db.from("questionnaire_versions").update({ status: "published" }).eq("id", versionOne.id);
  }
  return async () => {
    await db.from("questionnaire_versions").update({ status: "archived" }).eq("status", "published");
    for (const row of saved) {
      await db.from("questionnaire_versions").update({ status: row.status, published_at: row.published_at }).eq("id", row.id);
    }
  };
}

// ---- Tester access RF-03 helpers: aged test data ----

/** Moves the creation time of an attempt back by `hours` (the 72-hour cleanup reads created_at). */
export async function ageAttempt(db: SupabaseClient<Database>, attemptId: string, hours: number) {
  const { error } = await db
    .from("purchase_attempts")
    .update({ created_at: new Date(Date.now() - hours * 3600_000).toISOString() })
    .eq("id", attemptId);
  if (error) throw new Error(`ageAttempt: ${error.message}`);
}

/**
 * A test attempt (15 answers, consent) with one test order in the given status. With `records` it also
 * has a result, a delivery, a result token (the plain `token` is returned) and a stored PDF.
 * `hoursAgo` ages the attempt. Nothing is a payment: a test order has none.
 */
export async function createTestOrderWithRecords(
  db: SupabaseClient<Database>,
  options: { status?: "APPROVED" | "PROCESSING" | "DELIVERED" | "FAILED"; hoursAgo?: number; records?: boolean } = {},
) {
  const created = await createTestAttemptWithAnswers(db);
  await db.from("consent_records").insert({
    attempt_id: created.attemptId,
    customer_id: created.customerId,
    consent_text_version: "consent-v1",
    consent_text: "Autorizo",
  });
  const status = options.status ?? "DELIVERED";
  const { data: order, error } = await db
    .from("orders")
    .insert({
      attempt_id: created.attemptId,
      amount_cents: 990,
      status,
      approved_at: new Date().toISOString(),
      is_test: true,
      failure_reason: status === "FAILED" ? "GENERATION_FAILED" : null,
    })
    .select()
    .single();
  if (error) throw new Error(`createTestOrderWithRecords: ${error.message}`);
  let token: string | null = null;
  if (options.records !== false) {
    await addDiagnosisRecords(db, order.id);
    token = await mintResultToken(db, order.id);
    const { error: uploadError } = await db.storage
      .from(DIAGNOSIS_BUCKET)
      .upload(diagnosisPdfPath(order.id), new TextEncoder().encode("%PDF-1.4 fake"), { contentType: "application/pdf", upsert: true });
    if (uploadError) throw new Error(`createTestOrderWithRecords: ${uploadError.message}`);
  }
  if (options.hoursAgo !== undefined) await ageAttempt(db, created.attemptId, options.hoursAgo);
  return { ...created, orderId: order.id, token };
}
