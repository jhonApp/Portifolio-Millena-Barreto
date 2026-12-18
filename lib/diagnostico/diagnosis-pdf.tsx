import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { Document, Font, Image, Link, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { CONSULTANCY_CTA } from "./consultancy-cta";
import { STYLES, STYLE_LABELS, type Style } from "./constants";
import { GALLERY_ROWS, layoutRow, type GalleryRowSpec } from "./pdf-gallery-layout";
import { loadGalleryPhotos, type LoadedPhoto } from "./pdf-gallery-photos";
import type { GallerySelection } from "./pdf-gallery-selection";
import { COLORS } from "./palette";
import { PDF_IMAGE_FILES } from "./pdf-image-files";
import type { DiagnosisContent } from "./schemas/diagnosis-content";

// The PDF of the diagnosis: A4, eight parts in the order of the PRD (RF-07), with the colors of the
// diagnosis palette (lib/diagnostico/palette.js, flat colors only) and the fonts of the site
// (Bebas Neue for headings, Inter for text). Small text on plum is blush or white, never action.

// Titles of the parts. The tests look for them in this order.
export const PART_TITLES = {
  predominant: "Seu estilo predominante",
  secondary: "Seu estilo secundário",
  numbers: "Seus estilos em números",
  pieces: "Peças que combinam com você",
  combinations: "Combinações para o seu dia a dia",
  guidance: "Uma orientação especial",
  inspiration: "Para se inspirar também",
  closing: "Com carinho,",
} as const;

/**
 * The light editorial copy of a style image: the file PDF_IMAGE_FILES names inside the images folder
 * (assets/pdf-images), or <style>.jpg at its root as scripts/generate-pdf-images.mjs writes it. A style
 * whose file is missing has no image: the PDF still renders, so a missing file never fails a paid diagnosis.
 */
export function pdfStyleImage(style: Style, dir: string = defaultImagesDir()): string | null {
  for (const name of [PDF_IMAGE_FILES[style], `${style}.jpg`]) {
    const file = path.join(dir, name);
    if (existsSync(file)) return file;
  }
  return null;
}

function defaultImagesDir(): string {
  // The folder is built from a function result so the file tracer cannot see a whole directory
  // and pack all of it; next.config.mjs lists the files that are really read (RF-02).
  return path.join(process.cwd(), ...imagesFolderSegments());
}

function defaultGalleryDir(): string {
  // Built from a function result, like the images folder, so the tracer does not pack the whole tree;
  // next.config.mjs includes the gallery files explicitly (RF-02).
  return path.join(process.cwd(), ...galleryFolderSegments());
}

/** The bytes are passed, not the path: a Windows path is read as a URL by the image loader. */
function imageSource(file: string) {
  return { data: readFileSync(file), format: "jpg" as const };
}

let fontsRegistered = false;

export function registerPdfFonts(): void {
  if (fontsRegistered) return;
  const dir = path.join(process.cwd(), "assets", "pdf-fonts");
  Font.register({ family: "Bebas Neue", src: path.join(dir, "BebasNeue-Regular.ttf") });
  Font.register({
    family: "Inter",
    fonts: [
      { src: path.join(dir, "Inter-400.woff"), fontWeight: 400 },
      { src: path.join(dir, "Inter-600.woff"), fontWeight: 600 },
    ],
  });
  // No automatic hyphenation: Portuguese words stay whole.
  Font.registerHyphenationCallback((word) => [word]);
  fontsRegistered = true;
}

const styles = StyleSheet.create({
  page: { backgroundColor: COLORS.white, padding: 56, fontFamily: "Inter", fontSize: 13.5, color: COLORS.muted, lineHeight: 1.7 },
  coverPage: { backgroundColor: COLORS.plum, color: COLORS.white },
  // The padding sits on an inner view, so the full-page photo is measured against the whole page.
  cover: { height: 841, padding: 56, justifyContent: "space-between" },
  kicker: { fontFamily: "Inter", fontWeight: 600, fontSize: 10, letterSpacing: 3, color: COLORS.action, textTransform: "uppercase" },
  kickerOnPlum: { fontFamily: "Inter", fontWeight: 600, fontSize: 10, letterSpacing: 3, color: COLORS.blush, textTransform: "uppercase" },
  coverTitle: { fontFamily: "Bebas Neue", fontSize: 54, lineHeight: 1.05, color: COLORS.white },
  // The name is set in Inter: the heading font maps some capitals wrongly in the text layer (search and copy).
  coverName: { fontFamily: "Inter", fontWeight: 600, fontSize: 24, letterSpacing: 1, color: COLORS.blush, marginTop: 14 },
  coverNote: { fontSize: 11, color: COLORS.white },
  heading: { fontFamily: "Bebas Neue", fontSize: 38, lineHeight: 1.05, color: COLORS.ink, marginBottom: 6 },
  styleName: { fontFamily: "Bebas Neue", fontSize: 64, lineHeight: 1, color: COLORS.action },
  percent: { fontFamily: "Bebas Neue", fontSize: 28, color: COLORS.ink, marginBottom: 18 },
  rule: { height: 2, width: 48, backgroundColor: COLORS.action, marginVertical: 14 },
  paragraph: { marginBottom: 12 },
  styleRow: { flexDirection: "row", alignItems: "flex-start" },
  coverLayer: { position: "absolute", top: 0, left: 0, width: 595.28, height: 841 },
  coverImage: { width: 595.28, height: 841, objectFit: "cover" },
  coverShade: { position: "absolute", top: 0, left: 0, width: 595.28, height: 841, backgroundColor: COLORS.plum, opacity: 0.78 },
  thumbRow: { flexDirection: "row", marginTop: 20, marginBottom: 6 },
  thumb: { width: 130, marginRight: 24 },
  thumbImage: { width: 130, height: 200, objectFit: "cover", borderRadius: 4 },
  thumbCaption: { fontSize: 10, letterSpacing: 2, textTransform: "uppercase", color: COLORS.action, fontWeight: 600, marginTop: 6 },
  thumbName: { fontFamily: "Bebas Neue", fontSize: 22, color: COLORS.ink, lineHeight: 1.1 },
  galleryRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "center", marginTop: 18 },
  galleryPhoto: { borderRadius: 4 },
  inspirationLine: { flexDirection: "row", justifyContent: "center", marginTop: 18 },
  inspirationGroup: { width: 234, alignItems: "center" },
  inspirationGroupGap: { marginLeft: 15 },
  inspirationName: { textAlign: "center", marginBottom: 6 },
  styleImage: { width: 190, height: 330, objectFit: "cover", borderRadius: 4, marginRight: 22 },
  styleText: { flex: 1 },
  strong: { fontWeight: 600, color: COLORS.ink },
  barRow: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  barLabel: { width: 135, fontWeight: 600, color: COLORS.ink },
  barTrack: { flex: 1, height: 12, backgroundColor: COLORS.soft, borderRadius: 6 },
  barValue: { width: 40, textAlign: "right", fontWeight: 600, color: COLORS.ink },
  item: { flexDirection: "row", marginBottom: 12 },
  bullet: { width: 18, color: COLORS.action, fontWeight: 600 },
  ctaBullet: { width: 18, color: COLORS.blush, fontWeight: 600 },
  itemText: { flex: 1 },
  subheading: { fontFamily: "Bebas Neue", fontSize: 24, color: COLORS.ink, marginTop: 14, marginBottom: 4 },
  closing: { backgroundColor: COLORS.plum, padding: 56, justifyContent: "center", alignItems: "center", color: COLORS.white },
  wordmark: { fontFamily: "Bebas Neue", fontSize: 44, letterSpacing: 8, color: COLORS.white, marginTop: 10 },
  cta: { alignSelf: "stretch", borderWidth: 1.5, borderColor: COLORS.decoration, borderRadius: 8, padding: 28, marginBottom: 56 },
  ctaTitle: { fontFamily: "Bebas Neue", fontSize: 34, lineHeight: 1.1, color: COLORS.white },
  ctaIntro: { fontSize: 12, color: COLORS.white, marginTop: 8, marginBottom: 12 },
  ctaItem: { flexDirection: "row", marginBottom: 6 },
  ctaItemText: { flex: 1, fontSize: 12.5, color: COLORS.white },
  ctaButton: { backgroundColor: COLORS.action, borderRadius: 6, paddingVertical: 11, paddingHorizontal: 16, marginTop: 16, textAlign: "center", textDecoration: "none" },
  ctaButtonOutline: { borderWidth: 1, borderColor: COLORS.white, borderRadius: 6, paddingVertical: 11, paddingHorizontal: 16, marginTop: 10, textAlign: "center", textDecoration: "none" },
  ctaButtonText: { fontFamily: "Inter", fontWeight: 600, fontSize: 11, letterSpacing: 1.5, textTransform: "uppercase", color: COLORS.white, textAlign: "center" },
  closingNote: { fontSize: 11, color: COLORS.blush, marginTop: 24, textAlign: "center" },
});

type BlockWithParagraphs = { paragraphs: string[] };
type BlockWithItems = { intro: string; items: string[] };

function List({ items }: { items: string[] }) {
  return (
    <View>
      {items.map((text) => (
        <View key={text} style={styles.item} wrap={false}>
          <Text style={styles.bullet}>•</Text>
          <Text style={styles.itemText}>{text}</Text>
        </View>
      ))}
    </View>
  );
}

/** The text of a style page, with the editorial image of the style beside it when the file exists. */
function StyleBody({ style, text, dir }: { style: Style; text: string; dir: string }) {
  const image = pdfStyleImage(style, dir);
  if (!image) return <Text style={styles.paragraph}>{text}</Text>;
  return (
    <View style={styles.styleRow}>
      <Image src={imageSource(image)} style={styles.styleImage} />
      <View style={styles.styleText}>
        <Text style={styles.paragraph}>{text}</Text>
      </View>
    </View>
  );
}

/**
 * A row of gallery photos, every photo whole: the width is shared by the row and each height follows the
 * photo's own ratio (pdf-gallery-layout.ts). It is kept together on its page; an empty list draws nothing.
 */
function GalleryRow({ photos, spec, marginTop }: { photos: LoadedPhoto[]; spec: GalleryRowSpec; marginTop?: number }) {
  const layout = layoutRow(
    spec,
    photos.map((photo) => ({ file: photo.image.file, width: photo.image.width, height: photo.image.height })),
  );
  if (!layout.items.length) return null;
  const byFile = new Map(photos.map((photo) => [photo.image.file, photo] as const));
  return (
    <View style={marginTop === undefined ? styles.galleryRow : [styles.galleryRow, { marginTop }]} wrap={false}>
      {layout.items.map((item, index) => (
        <Image
          key={item.file}
          src={{ data: byFile.get(item.file)!.data, format: "jpg" }}
          style={[
            styles.galleryPhoto,
            { width: item.width, height: item.height, objectFit: "contain" },
            index === 0 ? {} : { marginLeft: spec.gap },
          ]}
        />
      ))}
    </View>
  );
}

/** The photos of the inspiration page grouped by style, in the order the styles first appear. */
function inspirationGroups(photos: LoadedPhoto[]): { style: Style; photos: LoadedPhoto[] }[] {
  const groups: { style: Style; photos: LoadedPhoto[] }[] = [];
  for (const photo of photos) {
    const group = groups.find((entry) => entry.style === photo.image.style);
    if (group) group.photos.push(photo);
    else groups.push({ style: photo.image.style, photos: [photo] });
  }
  return groups;
}

/** One of the two small portraits of the "styles in numbers" page. */
function Thumb({ style, caption, label, dir }: { style: Style; caption: string; label: string; dir: string }) {
  const image = pdfStyleImage(style, dir);
  if (!image) return null;
  return (
    <View style={styles.thumb} wrap={false}>
      <Image src={imageSource(image)} style={styles.thumbImage} />
      <Text style={styles.thumbCaption}>{caption}</Text>
      <Text style={styles.thumbName}>{label}</Text>
    </View>
  );
}

/**
 * The eight parts, in order. `customerName` is the full name shown on the cover. `imagesDir` is where the
 * light image copies are read from (tests point it at a folder of their own).
 */
export function DiagnosisDocument({
  content,
  customerName,
  imagesDir = defaultImagesDir(),
  gallery = null,
  galleryDir = defaultGalleryDir(),
}: {
  content: DiagnosisContent;
  customerName: string;
  imagesDir?: string;
  /** The photos chosen for this diagnosis (RF-03); null or empty lists draw nothing. */
  gallery?: GallerySelection | null;
  /** Where the gallery light copies are read from (tests only; the default is assets/pdf-gallery). */
  galleryDir?: string;
}) {
  const [result, pieces, accessories, guidance] = content.blocks as unknown as [
    BlockWithParagraphs,
    BlockWithItems,
    BlockWithItems,
    BlockWithParagraphs,
  ];
  const coverImage = pdfStyleImage(content.predominant.style, imagesDir);
  const photos = gallery
    ? loadGalleryPhotos(gallery, galleryDir, (image) => {
        // Style and file only: nothing that identifies the customer, the order or the attempt.
        const { style, file } = image;
        console.warn("pdf gallery: photo skipped", style, file);
      })
    : null;
  const groups = photos ? inspirationGroups(photos.inspirationLooks) : [];
  const ordered = [...STYLES].sort((a, b) => content.percentages[b] - content.percentages[a]);

  return (
    <Document title="Diagnóstico de Estilo Pessoal — Millena Barreto" author="Millena Barreto" language="pt-BR">
      {/* 1. Cover with the customer's name */}
      <Page size="A4" style={styles.coverPage}>
        {coverImage ? (
          <View style={styles.coverLayer}>
            <Image src={imageSource(coverImage)} style={styles.coverImage} />
            {/* The dark layer keeps the white and blush text legible over the photo. */}
            <View style={styles.coverShade} />
          </View>
        ) : null}
        <View style={styles.cover}>
          <Text style={styles.kickerOnPlum}>Millena Barreto · Consultoria de imagem</Text>
          <View>
            <Text style={styles.coverTitle}>Diagnóstico de Estilo Pessoal</Text>
            <Text style={styles.coverName}>{customerName}</Text>
          </View>
          <Text style={styles.coverNote}>Um retrato do seu estilo, feito a partir das suas escolhas.</Text>
        </View>
      </Page>

      {/* 2. Predominant style */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.kicker}>{PART_TITLES.predominant}</Text>
        <Text style={styles.styleName}>{content.predominant.label}</Text>
        <Text style={styles.percent}>{content.predominant.percent}% das suas escolhas</Text>
        <View style={styles.rule} />
        <StyleBody style={content.predominant.style} text={result.paragraphs[0]} dir={imagesDir} />
        {photos ? <GalleryRow photos={photos.predominantLooks} spec={GALLERY_ROWS.predominantLooks} /> : null}
      </Page>

      {/* 3. Secondary style */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.kicker}>{PART_TITLES.secondary}</Text>
        <Text style={styles.styleName}>{content.secondary.label}</Text>
        <Text style={styles.percent}>{content.secondary.percent}% das suas escolhas</Text>
        <View style={styles.rule} />
        <StyleBody style={content.secondary.style} text={result.paragraphs[1]} dir={imagesDir} />
      </Page>

      {/* 4. The styles in numbers */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.heading}>{PART_TITLES.numbers}</Text>
        <View style={styles.rule} />
        <Text style={styles.paragraph}>
          Veja como as suas escolhas se distribuíram entre os seis estilos. O {content.predominant.label} lidera, com{" "}
          {content.predominant.percent}%, seguido do {content.secondary.label}, com {content.secondary.percent}%.
        </Text>
        <View style={styles.thumbRow}>
          <Thumb style={content.predominant.style} caption="Predominante" label={content.predominant.label} dir={imagesDir} />
          <Thumb style={content.secondary.style} caption="Secundário" label={content.secondary.label} dir={imagesDir} />
        </View>
        <View style={{ marginTop: 14 }}>
          {ordered.map((style) => (
            <View key={style} style={styles.barRow} wrap={false}>
              <Text style={styles.barLabel}>{STYLE_LABELS[style]}</Text>
              <View style={styles.barTrack}>
                <View
                  style={{
                    height: 12,
                    borderRadius: 6,
                    width: `${content.percentages[style]}%`,
                    backgroundColor: style === content.predominant.style ? COLORS.action : COLORS.muted,
                  }}
                />
              </View>
              <Text style={styles.barValue}>{content.percentages[style]}%</Text>
            </View>
          ))}
        </View>
      </Page>

      {/* 5. Piece suggestions */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.heading}>{PART_TITLES.pieces}</Text>
        <View style={styles.rule} />
        <Text style={styles.paragraph}>{pieces.intro}</Text>
        <List items={pieces.items} />
        {photos ? <GalleryRow photos={photos.predominantPiecesLooks} spec={GALLERY_ROWS.piecesLooks} /> : null}
      </Page>

      {/* 6. Outfit combinations (and the accessories) */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.heading}>{PART_TITLES.combinations}</Text>
        <View style={styles.rule} />
        <Text style={styles.paragraph}>{result.paragraphs[2]}</Text>
        <Text style={styles.subheading}>Acessórios e complementos</Text>
        <Text style={styles.paragraph}>{accessories.intro}</Text>
        <List items={accessories.items} />
        {photos ? <GalleryRow photos={photos.predominantAccessories} spec={GALLERY_ROWS.predominantAccessories} /> : null}
      </Page>

      {/* 7. Practical guidance */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.heading}>{PART_TITLES.guidance}</Text>
        <View style={styles.rule} />
        <Text style={styles.paragraph}>{guidance.paragraphs[0]}</Text>
        {photos && (photos.secondaryLooks.length || photos.secondaryAccessories.length) ? (
          <View wrap={false}>
            <Text style={styles.subheading}>Para se inspirar também: {content.secondary.label}</Text>
            <GalleryRow photos={photos.secondaryLooks} spec={GALLERY_ROWS.secondaryLooks} />
            <GalleryRow photos={photos.secondaryAccessories} spec={GALLERY_ROWS.secondaryAccessories} />
          </View>
        ) : null}
      </Page>

      {/* 8. Inspiration: looks of the other styles the customer chose (only when a photo can be drawn) */}
      {groups.length ? (
        <Page size="A4" style={styles.page}>
          <Text style={styles.heading}>{PART_TITLES.inspiration}</Text>
          <View style={styles.rule} />
          {Array.from({ length: Math.ceil(groups.length / 2) }, (_, line) => groups.slice(line * 2, line * 2 + 2)).map((pair) => (
            <View key={pair[0].style} style={styles.inspirationLine} wrap={false}>
              {pair.map((group, index) => (
                <View key={group.style} style={index === 0 ? styles.inspirationGroup : [styles.inspirationGroup, styles.inspirationGroupGap]}>
                  <Text style={[styles.thumbName, styles.inspirationName]}>{STYLE_LABELS[group.style]}</Text>
                  <GalleryRow photos={group.photos} spec={GALLERY_ROWS.inspirationGroup} marginTop={0} />
                </View>
              ))}
            </View>
          ))}
        </Page>
      ) : null}

      {/* 9. Closing page with the visual signature */}
      <Page size="A4" style={styles.closing}>
        <View style={styles.cta}>
          <Text style={styles.ctaTitle}>{CONSULTANCY_CTA.title}</Text>
          <Text style={styles.ctaIntro}>{CONSULTANCY_CTA.intro}</Text>
          {CONSULTANCY_CTA.benefits.map((benefit) => (
            <View key={benefit} style={styles.ctaItem} wrap={false}>
              <Text style={styles.ctaBullet}>•</Text>
              <Text style={styles.ctaItemText}>{benefit}</Text>
            </View>
          ))}
          <Link src={CONSULTANCY_CTA.whatsappUrl} style={styles.ctaButton}>
            <Text style={styles.ctaButtonText}>{CONSULTANCY_CTA.whatsappLabel}</Text>
          </Link>
          <Link src={CONSULTANCY_CTA.instagramUrl} style={styles.ctaButtonOutline}>
            <Text style={styles.ctaButtonText}>
              {CONSULTANCY_CTA.instagramLabel} · {CONSULTANCY_CTA.instagramHandle}
            </Text>
          </Link>
        </View>
        <Text style={styles.kickerOnPlum}>{PART_TITLES.closing}</Text>
        <Text style={styles.wordmark}>Millena Barreto</Text>
        <Text style={styles.closingNote}>Consultoria de imagem e estilo pessoal</Text>
      </Page>
    </Document>
  );
}

function imagesFolderSegments(): string[] {
  return ["assets", "pdf-images"];
}

function galleryFolderSegments(): string[] {
  return ["assets", "pdf-gallery"];
}
