// Pure template of the diagnosis e-mail: no database, no network, no clock.
// Colors come from the single palette file (roles of COLORS), flat and inline: e-mail clients need no gradient or style sheet.

import { COLORS } from "./palette";

export const EMAIL_SUBJECT = "Seu diagnóstico de estilo chegou!";
// The subject of a test order (tester access): the only difference from a customer's e-mail.
export const TEST_SUBJECT_PREFIX = "[TESTE] ";
export const EMAIL_BUTTON = "Ver meu diagnóstico completo";
export const EMAIL_ATTACHMENT_NAME = "diagnostico-de-estilo.pdf";
const MAX_RESULT_TEXT = 280;

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** The paragraph cut at a sentence end within the limit (or at a word, with an ellipsis). */
export function shortResultText(paragraph: string, maxChars: number = MAX_RESULT_TEXT): string {
  const text = paragraph.trim().replace(/\s+/g, " ");
  if (text.length <= maxChars) return text;
  const window = text.slice(0, maxChars);
  const sentenceEnd = Math.max(window.lastIndexOf(". "), window.lastIndexOf("! "), window.lastIndexOf("? "));
  if (sentenceEnd > maxChars * 0.4) return window.slice(0, sentenceEnd + 1);
  const wordEnd = window.lastIndexOf(" ");
  return `${window.slice(0, wordEnd > 0 ? wordEnd : maxChars).replace(/[,;:]$/, "")}…`;
}

export type DiagnosisEmailInput = {
  firstName: string;
  predominantLabel: string;
  secondaryLabel: string;
  resultText: string;
  link: string;
  // The address of the privacy policy (RF-09): shown in the footer of the e-mail when given.
  privacyUrl?: string;
  // A test order: the subject starts with "[TESTE] ". The body, the title and the PDF do not change.
  testMode?: boolean;
};

export function renderDiagnosisEmail(input: DiagnosisEmailInput): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.firstName);
  const predominant = escapeHtml(input.predominantLabel);
  const secondary = escapeHtml(input.secondaryLabel);
  const result = escapeHtml(shortResultText(input.resultText));
  const link = escapeHtml(input.link);
  const privacyHtml = input.privacyUrl
    ? `<br><a href="${escapeHtml(input.privacyUrl)}" style="color:${COLORS.action};">Política de Privacidade</a>`
    : "";

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(EMAIL_SUBJECT)}</title>
</head>
<body style="margin:0;padding:0;background:${COLORS.soft};font-family:Arial,Helvetica,sans-serif;color:${COLORS.muted};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${COLORS.soft};padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:${COLORS.white};border-radius:8px;overflow:hidden;">
        <tr><td style="background:${COLORS.plum};padding:28px 32px;text-align:center;">
          <span style="font-size:22px;letter-spacing:6px;color:${COLORS.white};text-transform:uppercase;">Millena Barreto</span>
        </td></tr>
        <tr><td style="padding:32px;">
          <p style="margin:0 0 16px;font-size:20px;color:${COLORS.ink};"><strong>Olá, ${name}!</strong></p>
          <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">O seu diagnóstico de estilo ficou pronto.</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px;">
            <tr><td style="padding:16px;border:1px solid ${COLORS.blush};border-radius:8px;">
              <p style="margin:0;font-size:12px;letter-spacing:2px;color:${COLORS.action};text-transform:uppercase;">Seu estilo predominante</p>
              <p style="margin:4px 0 12px;font-size:26px;color:${COLORS.ink};"><strong>${predominant}</strong></p>
              <p style="margin:0;font-size:14px;">Seu segundo estilo: <strong style="color:${COLORS.ink};">${secondary}</strong></p>
            </td></tr>
          </table>
          <p style="margin:0 0 24px;font-size:15px;line-height:1.6;">${result}</p>
          <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 24px;">
            <tr><td style="background:${COLORS.action};border-radius:6px;">
              <a href="${link}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:bold;color:${COLORS.white};text-decoration:none;">${EMAIL_BUTTON}</a>
            </td></tr>
          </table>
          <p style="margin:0 0 8px;font-size:13px;line-height:1.5;">Se o botão não abrir, copie este endereço no navegador:<br><a href="${link}" style="color:${COLORS.action};word-break:break-all;">${link}</a></p>
          <p style="margin:16px 0 0;font-size:13px;line-height:1.5;">O seu diagnóstico em PDF segue em anexo. O link é pessoal e vale por 30 dias.</p>
        </td></tr>
        <tr><td style="padding:20px 32px;background:${COLORS.soft};text-align:center;font-size:12px;color:${COLORS.muted};">
          Com carinho, Millena Barreto${privacyHtml}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    `Olá, ${input.firstName}!`,
    "",
    "O seu diagnóstico de estilo ficou pronto.",
    "",
    `Seu estilo predominante: ${input.predominantLabel}`,
    `Seu segundo estilo: ${input.secondaryLabel}`,
    "",
    shortResultText(input.resultText),
    "",
    `${EMAIL_BUTTON}: ${input.link}`,
    "",
    "O seu diagnóstico em PDF segue em anexo. O link é pessoal e vale por 30 dias.",
    "",
    "Com carinho,",
    "Millena Barreto",
    ...(input.privacyUrl ? ["", `Política de Privacidade: ${input.privacyUrl}`] : []),
  ].join("\n");

  return { subject: input.testMode ? `${TEST_SUBJECT_PREFIX}${EMAIL_SUBJECT}` : EMAIL_SUBJECT, html, text };
}
