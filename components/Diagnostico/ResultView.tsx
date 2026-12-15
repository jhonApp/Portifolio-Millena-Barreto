"use client";

import { motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import { useState } from "react";
import { CONSULTANCY_CTA } from "@/lib/diagnostico/consultancy-cta";
import { STYLE_LABELS, type Style } from "@/lib/diagnostico/constants";
import type { DiagnosisContent } from "@/lib/diagnostico/schemas/diagnosis-content";
import type { ResultImages } from "@/lib/diagnostico/style-images";
import ResultGalleryRow from "@/components/Diagnostico/ResultGalleryRow";
import ResultInspiration from "@/components/Diagnostico/ResultInspiration";
import { EMPTY_RESULT_GALLERY, type ResultGallery } from "@/lib/diagnostico/result-gallery-types";

type Props = {
  token: string;
  content: DiagnosisContent;
  hasPdf: boolean;
  /** The editorial images; each is null while none has been supplied. */
  images: ResultImages;
  /** The gallery photos of the result. Missing or empty: the screen is as it was without a gallery. */
  gallery?: ResultGallery;
};

const PDF_ERROR = "Não conseguimos gerar o PDF agora. Tente novamente.";

export default function ResultView({ token, content, hasPdf, images, gallery = EMPTY_RESULT_GALLERY }: Props) {
  const reduceMotion = useReducedMotion();
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  const [result, pieces, accessories, guidance] = content.blocks as unknown as [
    { title: string; paragraphs: string[] },
    { title: string; intro: string; items: string[] },
    { title: string; intro: string; items: string[] },
    { title: string; paragraphs: string[] },
  ];
  const predominantName = STYLE_LABELS[content.predominant.style as Style];
  const secondaryName = STYLE_LABELS[content.secondary.style as Style];
  // A reserved slot image shows only when its place has no photos at all (not when photos fail to load).
  const hasSecondaryLooks = gallery["secondary-looks"].length > 0;
  const hasPiecesLooks = gallery["predominant-pieces-looks"].length > 0;
  const hasAccessoryPhotos = gallery["predominant-accessories"].length > 0;

  async function download() {
    setDownloading(true);
    setError("");
    try {
      const response = await fetch("/api/diagnostico/result/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!response.ok) throw new Error("pdf request failed");
      const { url } = await response.json();
      window.location.assign(url);
    } catch {
      setError(PDF_ERROR);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
    <motion.article
      initial={{ opacity: 0, y: reduceMotion ? 0 : 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.4, ease: "easeOut" }}
      className="mx-auto max-w-[640px] pb-32 xl:pb-12"
    >
      <h1 className="text-center font-primary text-[34px] leading-none text-primary xl:text-[52px]">
        SEU DIAGNÓSTICO DE ESTILO
      </h1>

      <div className="mt-8 flex flex-col items-center gap-6 xl:flex-row xl:items-center xl:gap-8">
        {images.predominant ? (
          <Image
            src={images.predominant.src}
            width={images.predominant.width}
            height={images.predominant.height}
            alt={`Look de referência do estilo ${predominantName}, o seu estilo predominante`}
            priority
            sizes="(min-width: 1280px) 260px, 240px"
            className="h-auto w-[240px] max-w-full rounded-lg bg-neutral-200 xl:w-[260px] xl:shrink-0"
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-[200px] w-full items-center justify-center rounded-lg bg-accent px-4 text-center font-primary text-[44px] leading-none tracking-wide text-white xl:h-[260px] xl:w-[260px] xl:shrink-0 xl:text-[48px]"
          >
            {predominantName}
          </div>
        )}

        <div className="min-w-0 text-center xl:text-left">
          <p className="text-xs font-semibold uppercase tracking-[3px] text-accent">Seu estilo predominante</p>
          <p className="mt-1 break-words font-primary text-[44px] leading-none text-primary xl:text-[60px]">
            {predominantName}
          </p>
          <p className="mt-1 text-sm text-secondary">{content.predominant.percent}% das suas escolhas</p>
          <p className="mt-4 text-base text-primary">
            Seu segundo estilo: <strong>{secondaryName}</strong>
          </p>
        </div>
      </div>

      <section className="mt-10">
        <h2 className="font-primary text-[28px] text-primary">{result.title}</h2>
        <p className="mt-3 text-base leading-relaxed text-secondary">{result.paragraphs[0]}</p>
        <ResultGalleryRow place="predominant-looks" photos={gallery["predominant-looks"]} styleName={predominantName} />
        <div className="mt-3 flex items-start gap-4">
          {images.secondary && !hasSecondaryLooks ? (
            <Image
              src={images.secondary.src}
              width={images.secondary.width}
              height={images.secondary.height}
              alt={`Look de referência do estilo ${secondaryName}, o seu segundo estilo`}
              loading="lazy"
              sizes="(min-width: 1280px) 128px, 96px"
              className="h-auto w-24 shrink-0 rounded-md bg-neutral-200 xl:w-32"
            />
          ) : null}
          <p className="min-w-0 text-base leading-relaxed text-secondary">{result.paragraphs[1]}</p>
        </div>
        <ResultGalleryRow
          place="secondary-looks"
          photos={gallery["secondary-looks"]}
          styleName={secondaryName}
          perRow={2}
        />
        <p className="mt-3 text-base leading-relaxed text-secondary">{result.paragraphs[2]}</p>
        <ResultGalleryRow
          place="secondary-accessories"
          photos={gallery["secondary-accessories"]}
          styleName={secondaryName}
        />
      </section>

      <section className="mt-10">
        <h2 className="font-primary text-[28px] text-primary">{pieces.title}</h2>
        <p className="mt-3 text-base leading-relaxed text-secondary">{pieces.intro}</p>
        <ul className="mt-3 space-y-2">
          {pieces.items.map((item) => (
            <li key={item} className="flex gap-2 text-base text-primary">
              <span aria-hidden="true" className="text-accent">
                •
              </span>
              {item}
            </li>
          ))}
        </ul>
        <ResultGalleryRow
          place="predominant-pieces-looks"
          photos={gallery["predominant-pieces-looks"]}
          styleName={predominantName}
        />
        {images.pieces && !hasPiecesLooks ? (
          <Image
            src={images.pieces.src}
            width={images.pieces.width}
            height={images.pieces.height}
            alt={`Peças de referência do estilo ${predominantName}`}
            loading="lazy"
            sizes="(min-width: 700px) 320px, 100vw"
            className="mx-auto mt-5 h-auto w-full max-w-[320px] rounded-lg bg-neutral-200"
          />
        ) : null}
      </section>

      <section className="mt-10">
        <h2 className="font-primary text-[28px] text-primary">{accessories.title}</h2>
        <p className="mt-3 text-base leading-relaxed text-secondary">{accessories.intro}</p>
        <ul className="mt-3 space-y-2">
          {accessories.items.map((item) => (
            <li key={item} className="flex gap-2 text-base text-primary">
              <span aria-hidden="true" className="text-accent">
                •
              </span>
              {item}
            </li>
          ))}
        </ul>
        <ResultGalleryRow
          place="predominant-accessories"
          photos={gallery["predominant-accessories"]}
          styleName={predominantName}
        />
        {images.accessories && !hasAccessoryPhotos ? (
          <Image
            src={images.accessories.src}
            width={images.accessories.width}
            height={images.accessories.height}
            alt={`Acessórios de referência do estilo ${predominantName}`}
            loading="lazy"
            sizes="(min-width: 700px) 320px, 100vw"
            className="mx-auto mt-5 h-auto w-full max-w-[320px] rounded-lg bg-neutral-200"
          />
        ) : null}
      </section>

      <section className="mt-10">
        <h2 className="font-primary text-[28px] text-primary">{guidance.title}</h2>
        <p className="mt-3 text-base leading-relaxed text-secondary">{guidance.paragraphs[0]}</p>
      </section>

      <ResultInspiration photos={gallery["inspiration-looks"]} />

      <p className="mt-10 text-center text-sm text-secondary">
        Enviamos o seu diagnóstico por e-mail. Confira a caixa de entrada, o spam ou o lixo eletrônico.
      </p>

      <section aria-labelledby="consultancy-cta" className="mt-10 rounded-2xl bg-primary p-6 text-white xl:p-8">
        <h2 id="consultancy-cta" className="font-primary text-[32px] leading-tight xl:text-[40px]">
          {CONSULTANCY_CTA.title}
        </h2>
        <p className="mt-3 text-base text-white/80">{CONSULTANCY_CTA.intro}</p>
        <ul className="mt-4 space-y-2 text-base">
          {CONSULTANCY_CTA.benefits.map((benefit) => (
            <li key={benefit} className="flex gap-3">
              <span aria-hidden className="text-accent">
                •
              </span>
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-col gap-3 xl:flex-row">
          <a
            href={CONSULTANCY_CTA.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-accent w-full text-center text-sm font-semibold uppercase tracking-wider"
          >
            {CONSULTANCY_CTA.whatsappLabel}
          </a>
          <a
            href={CONSULTANCY_CTA.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full rounded-lg border border-white/60 px-6 py-3 text-center text-sm font-semibold uppercase tracking-wider text-white transition-colors hover:border-accent hover:text-accent"
          >
            {CONSULTANCY_CTA.instagramLabel}
          </a>
        </div>
      </section>

    </motion.article>

      {/* Always visible: a fixed bar on small screens. It sits outside the animated article, because a
          transformed ancestor would turn "fixed" into "relative to the article". */}
      <div className="fixed inset-x-0 bottom-0 border-t border-neutral-200 bg-white p-4 xl:static xl:mt-6 xl:border-0 xl:p-0">
        <div className="mx-auto max-w-[640px]">
          {hasPdf ? (
            <button
              type="button"
              onClick={() => void download()}
              disabled={downloading}
              className="btn btn-accent w-full text-sm font-semibold uppercase tracking-wider disabled:opacity-50"
            >
              {downloading ? "Preparando PDF…" : "Baixar meu diagnóstico em PDF"}
            </button>
          ) : null}
          <div aria-live="polite" className="min-h-[20px] text-center text-sm text-red-600">
            {error}
          </div>
        </div>
      </div>
    </>
  );
}
