import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { DIAGNOSIS_PDF_MAX_BYTES, STYLES, type Style } from "@/lib/diagnostico/constants";
import { diagnosisContentSchema } from "@/lib/diagnostico/schemas/diagnosis-content";
import { downloadDiagnosisPdf, diagnosisPdfPath, DIAGNOSIS_BUCKET } from "@/lib/diagnostico/diagnosis-storage";
import { generateDiagnosis, reprocessOrder, type GenerationDeps } from "@/lib/diagnostico/generation";
import { OrderNotApprovedError } from "@/lib/diagnostico/order-guard";
import { loadQuestionBank } from "@/lib/diagnostico/question-bank";
import { selectGallery } from "@/lib/diagnostico/pdf-gallery-selection";
import { renderDiagnosisPdf } from "@/lib/diagnostico/render-diagnosis-pdf";
import { scoreAnswers } from "@/lib/diagnostico/scoring";
import { paintedImages } from "../../unit/diagnostico/pdf-gallery-helpers";
import {
  adminClient,
  createApprovedOrder,
  createAttempt,
  createCustomer,
  createFullVersion,
  createOrderWithPayment,
  readPdf,
} from "./helpers";

const db = adminClient();
const customerIds: string[] = [];
const orderIds: string[] = [];
const versionIds: string[] = [];

async function newOrder(options: Parameters<typeof createApprovedOrder>[1] = {}) {
  const created = await createApprovedOrder(db, options);
  customerIds.push(created.customerId);
  orderIds.push(created.orderId);
  return created;
}

// Letter-spaced headings come out of the text reader with spaces between letters: compare without them.
const compact = (text: string) => text.toLowerCase().replace(/\s+/g, "");

const fakePdf = async () => new TextEncoder().encode("%PDF-1.4 fake");
const okDeps = (extra: GenerationDeps = {}): GenerationDeps => ({ renderPdf: fakePdf, onDiagnosisReady: async () => {}, ...extra });

async function orderRow(orderId: string) {
  const { data } = await db.from("orders").select("*").eq("id", orderId).single();
  return data!;
}
async function results(orderId: string) {
  const { data } = await db.from("results").select("*").eq("order_id", orderId);
  return data ?? [];
}
async function errorSteps(orderId: string) {
  const { data } = await db.from("automation_errors").select("step, context").eq("order_id", orderId);
  return data ?? [];
}
async function filesFor(orderId: string) {
  const { data } = await db.storage.from(DIAGNOSIS_BUCKET).list("", { search: orderId });
  return (data ?? []).filter((file) => file.name === diagnosisPdfPath(orderId));
}
async function makeDue(orderId: string) {
  await db.from("orders").update({ generation_next_at: new Date(Date.now() - 1000).toISOString() }).eq("id", orderId);
}

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  if (orderIds.length) {
    await db.storage.from(DIAGNOSIS_BUCKET).remove(orderIds.map(diagnosisPdfPath));
    await db.from("automation_errors").delete().in("order_id", orderIds);
  }
  if (customerIds.length) await db.from("customers").delete().in("id", customerIds);
  if (versionIds.length) await db.from("questionnaire_versions").delete().in("id", versionIds);
});

describe("generateDiagnosis", () => {
  it("an approved order is generated: PROCESSING, six scores, both styles saved and the PDF stored", async () => {
    const { orderId, name } = await newOrder({ name: "Maria Souza Lima" });
    const outcome = await generateDiagnosis(db, orderId, { token: "plain-token", deps: { onDiagnosisReady: async () => {} } }); // real renderer and storage

    expect(outcome).toEqual({ result: "generated", orderId });
    const order = await orderRow(orderId);
    expect(order.status).toBe("PROCESSING");
    expect(order.generation_next_at).toBeNull();

    const [result] = await results(orderId);
    expect(Object.keys(result.points as object).sort()).toEqual([...STYLES].sort());
    expect(STYLES).toContain(result.predominant_style);
    expect(STYLES).toContain(result.secondary_style);
    expect(result.predominant_style).not.toBe(result.secondary_style);
    expect(result.pdf_path).toBe(diagnosisPdfPath(orderId));
    expect(diagnosisContentSchema.safeParse(result.content).success).toBe(true);

    const bytes = await downloadDiagnosisPdf(db, orderId);
    expect(bytes).not.toBeNull();
    const pdf = await readPdf(bytes!);
    expect(compact(pdf.pages[0])).toContain(compact(name));
  });

  it("the stored file is the PDF of the order", async () => {
    const first = await newOrder({ name: "Ana Paula Ribeiro" });
    const second = await newOrder({ name: "Beatriz Campos Neves" });
    const hookless = { onDiagnosisReady: async () => {} };
    await generateDiagnosis(db, first.orderId, { deps: hookless });
    await generateDiagnosis(db, second.orderId, { deps: hookless });
    const a = await readPdf((await downloadDiagnosisPdf(db, first.orderId))!);
    const b = await readPdf((await downloadDiagnosisPdf(db, second.orderId))!);
    console.log("COVER_A", JSON.stringify(a.pages[0]), "COVER_B", JSON.stringify(b.pages[0]));
    expect(compact(a.pages[0])).toContain(compact("Ana Paula Ribeiro"));
    expect(compact(a.pages[0])).not.toContain("beatriz");
    expect(compact(b.pages[0])).toContain(compact("Beatriz Campos Neves"));
  });

  it("results is not inserted before the PDF exists", async () => {
    const { orderId } = await newOrder();
    const seen: number[] = [];
    const uploadPdf = async (_db: unknown, id: string) => {
      seen.push((await results(id)).length); // no result may exist while the upload runs
      throw new Error("storage down");
    };
    vi.spyOn(console, "error").mockImplementation(() => {});
    const outcome = await generateDiagnosis(db, orderId, { deps: okDeps({ uploadPdf }) });
    expect(outcome.result).toBe("retry_scheduled");
    expect(seen).toEqual([0]);
    expect(await results(orderId)).toHaveLength(0);
  });

  it("the order score matches the scoring engine on the same answers", async () => {
    const bank = await loadQuestionBank(db);
    const choose = (position: number) => (position * 7) % 4;
    const { orderId } = await newOrder({ choose });
    await generateDiagnosis(db, orderId, { deps: okDeps() });
    // The rules of the published version: version 1 today (one point per answer), version 2 after
    // its release (two points per first choice). Either way the order score must match the engine.
    const expected = scoreAnswers(
      bank.questions.map((q) => {
        const alt = q.alternatives[choose(q.position) % q.alternatives.length];
        return { questionPosition: q.position, style: alt.style, weight: alt.weight };
      }),
      {
        firstPoints: bank.rules!.firstChoicePoints,
        secondPoints: bank.rules!.secondChoicePoints,
        lateBasis: bank.rules!.lateTiebreakBasis,
      },
    );
    const [result] = await results(orderId);
    expect(result.points).toEqual(expected.points);
    expect(result.predominant_style).toBe(expected.predominant);
    expect(result.secondary_style).toBe(expected.secondary);
  });

  it("a two-choice attempt is counted as 15 questions and scored with the rules of its version", async () => {
    // A throwaway version with the version 2 rules: every question allows two choices.
    const full = await createFullVersion(db, "archived");
    versionIds.push(full.version.id);
    await db
      .from("questionnaire_versions")
      .update({ first_choice_points: 2, second_choice_points: 1, late_tiebreak_basis: "points" })
      .eq("id", full.version.id);
    await db.from("questions").update({ max_choices: 2 }).eq("version_id", full.version.id);

    const customer = await createCustomer(db);
    customerIds.push(customer.id);
    const attempt = await createAttempt(db, customer.id);
    // 15 questions with a first choice (elegante) and a second choice (tradicional): 30 items.
    const { error } = await db.from("answers").insert(
      full.questions.map((question) => ({
        attempt_id: attempt.id,
        version_id: full.version.id,
        question_id: question.id,
        alternative_id: question.alternatives[0].id,
        second_alternative_id: question.alternatives[1].id,
      })),
    );
    expect(error).toBeNull();
    const { order } = await createOrderWithPayment(db, attempt.id, "APPROVED");
    orderIds.push(order.id);
    await db.from("payments").update({ status: "PAID" }).eq("order_id", order.id);
    await db.from("orders").update({ approved_at: new Date().toISOString() }).eq("id", order.id);

    const outcome = await generateDiagnosis(db, order.id, { deps: okDeps() });
    expect(outcome.result).not.toBe("failed");
    const [result] = await results(order.id);
    expect(result.points).toMatchObject({ elegante: 30, tradicional: 15 });
    expect(result.predominant_style).toBe("elegante");
    expect(result.secondary_style).toBe("tradicional");
  });

  it("two customers with the same pair get different diagnoses", async () => {
    const bank = await loadQuestionBank(db);
    const candidates = Array.from({ length: 80 }, (_, seed) => {
      const choose = (position: number) => Math.floor(((position * 2654435761 + seed * 40503) >>> 0) / 7) % 4;
      const scored = scoreAnswers(
        bank.questions.map((q) => {
          const alt = q.alternatives[choose(q.position) % q.alternatives.length];
          return { questionPosition: q.position, style: alt.style, weight: alt.weight };
        }),
      );
      return { choose, scored };
    });
    let pair: [(typeof candidates)[number], (typeof candidates)[number]] | null = null;
    for (const a of candidates) {
      const b = candidates.find(
        (c) =>
          c !== a &&
          c.scored.predominant === a.scored.predominant &&
          c.scored.secondary === a.scored.secondary &&
          JSON.stringify(c.scored.points) !== JSON.stringify(a.scored.points),
      );
      if (b) {
        pair = [a, b];
        break;
      }
    }
    expect(pair, "no two answer sets share a pair with different points").not.toBeNull();

    const first = await newOrder({ choose: pair![0].choose });
    const second = await newOrder({ choose: pair![1].choose });
    await generateDiagnosis(db, first.orderId, { deps: okDeps() });
    await generateDiagnosis(db, second.orderId, { deps: okDeps() });
    const [a] = await results(first.orderId);
    const [b] = await results(second.orderId);
    const ca = a.content as unknown as { percentages: object; blocks: { items?: string[] }[] };
    const cb = b.content as unknown as { percentages: object; blocks: { items?: string[] }[] };
    expect(a.predominant_style).toBe(b.predominant_style);
    expect(a.secondary_style).toBe(b.secondary_style);
    expect(ca.percentages).not.toEqual(cb.percentages);
    expect([ca.blocks[1].items, ca.blocks[2].items]).not.toEqual([cb.blocks[1].items, cb.blocks[2].items]);
  });
});

describe("the gallery of the PDF", () => {
  const GALLERY_REMOVED = "Gallery removed to fit the size limit.";

  it("an oversized PDF with the gallery is rendered again without it and the automation error is recorded", async () => {
    const { orderId } = await newOrder();
    const calls: Array<boolean | undefined> = [];
    const renderPdf: NonNullable<GenerationDeps["renderPdf"]> = async (_content, options) => {
      calls.push(options.gallery);
      return options.gallery === false
        ? new TextEncoder().encode("%PDF-1.4 small")
        : new Uint8Array(DIAGNOSIS_PDF_MAX_BYTES + 1);
    };
    const outcome = await generateDiagnosis(db, orderId, { deps: okDeps({ renderPdf }) });
    expect(outcome.result).toBe("generated");
    expect(calls).toEqual([true, false]);
    const { data } = await db.from("automation_errors").select("step, message, context").eq("order_id", orderId);
    const row = (data ?? []).find((e) => e.message === GALLERY_REMOVED);
    expect(row).toBeDefined();
    expect(row!.step).toBe("RENDER_PDF");
    const context = row!.context as { style: string; size: number };
    expect(STYLES as readonly string[]).toContain(context.style);
    expect(context.size).toBe(DIAGNOSIS_PDF_MAX_BYTES + 1);
    expect(JSON.stringify(row!.context)).not.toContain("@");
    const stored = await downloadDiagnosisPdf(db, orderId);
    expect(new TextDecoder().decode(stored!)).toBe("%PDF-1.4 small");
  });

  it("after a failed render the next attempt renders without the gallery", async () => {
    const { orderId } = await newOrder();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const seen: Array<boolean | undefined> = [];
    const failing = okDeps({
      renderPdf: async (_content, options) => {
        seen.push(options.gallery);
        throw new Error("render boom");
      },
    });
    expect((await generateDiagnosis(db, orderId, { deps: failing })).result).toBe("retry_scheduled");
    await makeDue(orderId);
    expect((await generateDiagnosis(db, orderId, { deps: failing })).result).toBe("retry_scheduled");
    expect(seen).toEqual([true, false]);
  });

  it("the stored PDF shows the photos selected for the attempt", async () => {
    const { orderId, attemptId } = await newOrder();
    await generateDiagnosis(db, orderId, { deps: { onDiagnosisReady: async () => {} } });
    const [result] = await results(orderId);
    const content = diagnosisContentSchema.parse(result.content);
    const storedBytes = (await downloadDiagnosisPdf(db, orderId))!;
    const again = await renderDiagnosisPdf(content, { customerName: content.customer.firstName, attemptId });
    const stored = await paintedImages(storedBytes);
    const rendered = await paintedImages(again);
    expect(stored.map((p) => p.length)).toEqual(rendered.map((p) => p.length));
    const selection = selectGallery({
      attemptId,
      predominant: result.predominant_style as Style,
      secondary: result.secondary_style as Style,
      percentages: content.percentages,
    });
    const size = (list: { width: number; height: number }[]) => list.map((i) => `${i.width}x${i.height}`);
    expect(size(stored[4])).toEqual(size(rendered[4]));
    expect(size(stored[1]).slice(1)).toEqual(size(selection.predominantLooks));
    expect(size(stored[4])).toEqual(size(selection.predominantPiecesLooks));
    expect(size(stored[5])).toEqual(size(selection.predominantAccessories));
    expect(size(stored[6])).toEqual(size([...selection.secondaryLooks, ...selection.secondaryAccessories]));
    expect(size(stored[7])).toEqual(size(selection.inspirationLooks));
  });
});

describe("idempotency and recovery", () => {
  it("generating twice leaves one result and one PDF", async () => {
    const { orderId } = await newOrder();
    const hookless = { deps: { onDiagnosisReady: async () => {} } };
    const first = await generateDiagnosis(db, orderId, hookless);
    const second = await generateDiagnosis(db, orderId, hookless);
    expect(first.result).toBe("generated");
    expect(second.result).toBe("already_generated");
    expect(await results(orderId)).toHaveLength(1);
    expect(await filesFor(orderId)).toHaveLength(1);
  });

  it("two overlapping runs generate once", async () => {
    const { orderId } = await newOrder();
    let renders = 0;
    const renderPdf = async () => {
      renders += 1;
      await new Promise((resolve) => setTimeout(resolve, 150));
      return fakePdf();
    };
    const outcomes = await Promise.all([
      generateDiagnosis(db, orderId, { deps: okDeps({ renderPdf }) }),
      generateDiagnosis(db, orderId, { deps: okDeps({ renderPdf }) }),
    ]);
    expect(outcomes.map((o) => o.result).sort()).toEqual(["generated", "not_claimed"]);
    expect(renders).toBe(1);
    expect(await results(orderId)).toHaveLength(1);
  });

  it("a crash between upload and insert is recovered without a second result", async () => {
    const { orderId } = await newOrder();
    // The upload succeeded but the process died before the insert: file present, no result, lease expired.
    await db.storage.from(DIAGNOSIS_BUCKET).upload(diagnosisPdfPath(orderId), new TextEncoder().encode("%PDF-1.4 old"), {
      contentType: "application/pdf",
      upsert: true,
    });
    await db.from("orders").update({ status: "PROCESSING", generation_attempts: 1, generation_next_at: new Date(Date.now() - 1000).toISOString() }).eq("id", orderId);

    const outcome = await generateDiagnosis(db, orderId, { deps: okDeps() });
    expect(outcome.result).toBe("generated");
    expect(await results(orderId)).toHaveLength(1);
    expect(await filesFor(orderId)).toHaveLength(1);
    expect((await orderRow(orderId)).generation_attempts).toBe(2);
  });
});

describe("failures and retries", () => {
  it("a rendering failure schedules a retry in 30 seconds", async () => {
    const { orderId } = await newOrder();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const outcome = await generateDiagnosis(db, orderId, {
      deps: okDeps({ renderPdf: async () => { throw new Error("render boom"); } }),
    });
    expect(outcome.result).toBe("retry_scheduled");
    const seconds = (new Date((outcome as { nextAt: string }).nextAt).getTime() - Date.now()) / 1000;
    expect(seconds).toBeGreaterThan(25);
    expect(seconds).toBeLessThanOrEqual(31);
    expect((await orderRow(orderId)).status).toBe("PROCESSING");
    expect((await errorSteps(orderId)).map((e) => e.step)).toContain("RENDER_PDF");
  });

  it("the retries are scheduled at 30 seconds 2 minutes and 10 minutes", async () => {
    const { orderId } = await newOrder();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const deps = okDeps({ renderPdf: async () => { throw new Error("render boom"); } });
    const expected = [30, 120, 600];
    for (const delay of expected) {
      const outcome = await generateDiagnosis(db, orderId, { deps });
      expect(outcome.result).toBe("retry_scheduled");
      const seconds = (new Date((outcome as { nextAt: string }).nextAt).getTime() - Date.now()) / 1000;
      expect(seconds).toBeGreaterThan(delay - 5);
      expect(seconds).toBeLessThanOrEqual(delay + 1);
      await makeDue(orderId);
    }
  });

  it("after the third retry the order is FAILED with GENERATION_FAILED and an automation error", async () => {
    const { orderId } = await newOrder();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const deps = okDeps({ renderPdf: async () => { throw new Error("render boom"); } });
    for (let attempt = 1; attempt <= 3; attempt++) {
      expect((await generateDiagnosis(db, orderId, { deps })).result).toBe("retry_scheduled");
      await makeDue(orderId);
    }
    const last = await generateDiagnosis(db, orderId, { deps });
    expect(last).toEqual({ result: "failed", orderId, reason: "GENERATION_FAILED" });
    expect(await orderRow(orderId)).toMatchObject({ status: "FAILED", failure_reason: "GENERATION_FAILED" });
    expect((await errorSteps(orderId)).map((e) => e.step)).toContain("GENERATION_FAILED");
    expect(await results(orderId)).toHaveLength(0);
  });

  it("a storage failure is retried like a rendering failure", async () => {
    const { orderId } = await newOrder();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const outcome = await generateDiagnosis(db, orderId, {
      deps: okDeps({ uploadPdf: async () => { throw new Error("storage down"); } }),
    });
    expect(outcome.result).toBe("retry_scheduled");
    expect((await errorSteps(orderId)).map((e) => e.step)).toContain("UPLOAD_PDF");
  });

  it("an unexpected error is retried", async () => {
    const { orderId } = await newOrder();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const outcome = await generateDiagnosis(db, orderId, {
      deps: okDeps({ renderPdf: async () => { throw new TypeError("surprise"); } }),
    });
    expect(outcome.result).toBe("retry_scheduled");
  });

  it("a missing template stops with MISSING_CONTENT without retries and records the error", async () => {
    const { orderId } = await newOrder();
    const { data: version } = await db.from("content_versions").select("id").eq("status", "published").single();
    const { data: saved } = await db.from("content_templates").select("*").eq("version_id", version!.id).eq("kind", "pair_paragraph");
    await db.from("content_templates").delete().eq("version_id", version!.id).eq("kind", "pair_paragraph");
    try {
      const outcome = await generateDiagnosis(db, orderId, { deps: okDeps() });
      expect(outcome).toEqual({ result: "failed", orderId, reason: "MISSING_CONTENT" });
      expect(await orderRow(orderId)).toMatchObject({ status: "FAILED", failure_reason: "MISSING_CONTENT", generation_attempts: 1 });
      const errors = await errorSteps(orderId);
      expect(errors.map((e) => e.step)).toContain("LOAD_CONTENT");
      expect(JSON.stringify(errors)).not.toContain("Maria"); // no personal data
    } finally {
      await db.from("content_templates").insert(saved!.map(({ id: _id, created_at: _c, updated_at: _u, ...row }) => row));
    }
  });

  it("fixing the template and reprocessing completes the order", async () => {
    const { orderId } = await newOrder();
    const { data: version } = await db.from("content_versions").select("id").eq("status", "published").single();
    const { data: saved } = await db.from("content_templates").select("*").eq("version_id", version!.id).eq("kind", "pair_paragraph");
    await db.from("content_templates").delete().eq("version_id", version!.id).eq("kind", "pair_paragraph");
    try {
      expect((await generateDiagnosis(db, orderId, { deps: okDeps() })).result).toBe("failed");
    } finally {
      await db.from("content_templates").insert(saved!.map(({ id: _id, created_at: _c, updated_at: _u, ...row }) => row));
    }
    const outcome = await reprocessOrder(db, orderId, { deps: okDeps() });
    expect(outcome.result).toBe("generated");
    expect((await orderRow(orderId)).status).toBe("PROCESSING");
    expect(await results(orderId)).toHaveLength(1);
  });

  it("fewer than 15 answers stops with INVALID_ANSWERS without retries", async () => {
    const { orderId } = await newOrder({ answers: 14 });
    const outcome = await generateDiagnosis(db, orderId, { deps: okDeps() });
    expect(outcome).toEqual({ result: "failed", orderId, reason: "INVALID_ANSWERS" });
    expect(await orderRow(orderId)).toMatchObject({ status: "FAILED", failure_reason: "INVALID_ANSWERS" });
    expect((await errorSteps(orderId)).map((e) => e.step)).toContain("SCORE_ANSWERS");
  });

  it("reprocessOrder refuses an order that did not fail in generation", async () => {
    const { orderId } = await newOrder();
    expect((await reprocessOrder(db, orderId, { deps: okDeps() })).result).toBe("not_claimed");
  });

  it("reprocessOrder runs the generation once for a failed paid order", async () => {
    const { orderId } = await newOrder();
    await db.from("orders").update({ status: "FAILED", failure_reason: "GENERATION_FAILED", generation_attempts: 4 }).eq("id", orderId);
    expect((await reprocessOrder(db, orderId, { deps: okDeps() })).result).toBe("generated");
    expect(await results(orderId)).toHaveLength(1);
  });
});

describe("hooks and guards", () => {
  it("onDiagnosisReady receives the plain token on the first attempt and null on a retry", async () => {
    const first = await newOrder();
    const calls: (string | null)[] = [];
    const onDiagnosisReady = async (_id: string, token: string | null) => {
      calls.push(token);
    };
    await generateDiagnosis(db, first.orderId, { token: "plain-token", deps: okDeps({ onDiagnosisReady }) });

    const second = await newOrder();
    vi.spyOn(console, "error").mockImplementation(() => {});
    await generateDiagnosis(db, second.orderId, {
      token: "plain-token",
      deps: okDeps({ renderPdf: async () => { throw new Error("boom"); } }),
    });
    await makeDue(second.orderId);
    await generateDiagnosis(db, second.orderId, { token: null, deps: okDeps({ onDiagnosisReady }) });
    expect(calls).toEqual(["plain-token", null]);
  });

  it("a hook failure is recorded and the result stays", async () => {
    const { orderId } = await newOrder();
    const outcome = await generateDiagnosis(db, orderId, {
      deps: okDeps({ onDiagnosisReady: async () => { throw new Error("hook boom"); } }),
    });
    expect(outcome.result).toBe("generated");
    expect(await results(orderId)).toHaveLength(1);
    expect((await errorSteps(orderId)).map((e) => e.step)).toContain("DIAGNOSIS_READY");
  });

  it("the order stays PROCESSING after success", async () => {
    const { orderId } = await newOrder();
    await generateDiagnosis(db, orderId, { deps: okDeps() });
    expect((await orderRow(orderId)).status).toBe("PROCESSING");
  });

  it("generateDiagnosis refuses a FAILED order that was never paid", async () => {
    const customer = await createCustomer(db);
    customerIds.push(customer.id);
    const attempt = await createAttempt(db, customer.id);
    const { order } = await createOrderWithPayment(db, attempt.id, "FAILED");
    orderIds.push(order.id);
    await expect(generateDiagnosis(db, order.id, { deps: okDeps() })).rejects.toBeInstanceOf(OrderNotApprovedError);
    expect(await results(order.id)).toHaveLength(0);
  });

  it("no personal data in automation error context", async () => {
    const { orderId } = await newOrder({ name: "Fulana Pessoal Sigilosa" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    await generateDiagnosis(db, orderId, { deps: okDeps({ renderPdf: async () => { throw new Error("render boom"); } }) });
    const errors = JSON.stringify(await errorSteps(orderId));
    expect(errors).not.toContain("Fulana");
    expect(errors).not.toContain("@example.com");
  });
});

describe("an order without an attempt (RF-09)", () => {
  it("an order without an attempt fails with INVALID_ANSWERS", async () => {
    const { orderId } = await newOrder();
    // What is left of an order when its customer was erased: no attempt, so no answers.
    await db.from("orders").update({ attempt_id: null }).eq("id", orderId);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const outcome = await generateDiagnosis(db, orderId, { deps: okDeps() });
    expect(outcome).toMatchObject({ result: "failed", reason: "INVALID_ANSWERS" });
    expect(await orderRow(orderId)).toMatchObject({ status: "FAILED", failure_reason: "INVALID_ANSWERS" });
    expect(await results(orderId)).toHaveLength(0);
  });
});

