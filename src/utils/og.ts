import { readFile } from "node:fs/promises";
import path from "node:path";
import { fontData, experimental_getFontFileURL } from "astro:assets";
import { getFontPathByWeight } from "./getFontPathByWeight";
import { renderOgCard, type OgCardArt } from "./ogCard";
import { SITE } from "@/config";

/*
 * OG images are prerendered at build time from the project root, so images are
 * read straight from disk.
 */
const root = process.cwd();

/** Transparent cut-out of the hero portrait. Used on the home card only. */
const PORTRAIT = path.join(root, "public/images/uriel-papa-portrait-800.webp");

/** A project screenshot on the right half of the card. */
export type OgPhoto = {
  /** Absolute path on disk. */
  file: string;
  /** "Photo: Name · CC BY 4.0"; left out for Uriel's own screenshots. */
  credit?: string;
  position?: "left" | "centre" | "right" | "attention";
};

let fonts: Promise<{ display: ArrayBuffer; body: ArrayBuffer }> | null = null;

function loadFonts(url: URL) {
  fonts ??= (async () => {
    const display = getFontPathByWeight(fontData["--ff-body"], 700, {
      format: "woff",
    });
    const body = getFontPathByWeight(fontData["--ff-body"], 500, {
      format: "woff",
    });
    if (!display || !body) throw new Error("OG image fonts not found");
    const [displayData, bodyData] = await Promise.all(
      [display, body].map(p =>
        fetch(experimental_getFontFileURL(p, url)).then(r => r.arrayBuffer())
      )
    );
    return { display: displayData, body: bodyData };
  })();
  return fonts;
}

/** A project's cover screenshot, read from its frontmatter. */
export async function projectPhoto(
  filePath: string | undefined
): Promise<OgPhoto | undefined> {
  if (!filePath) return undefined;
  const abs = path.join(root, filePath);
  const src = await readFile(abs, "utf8");
  const cover = src.match(/^cover:\s*["']?([^"'\n]+?)["']?\s*$/m)?.[1];
  return cover ? { file: path.resolve(path.dirname(abs), cover) } : undefined;
}

/**
 * 1200×630 social card: black, title on the left, the name in a pine pill.
 * The home card ("portrait") has Uriel's portrait on the right; project cards
 * have the project's screenshot; every other card is type only ("none").
 */
export async function renderOgImage(opts: {
  title: string;
  /** Hand-set line breaks for the title. */
  lines?: string[];
  label?: string;
  url: URL;
  art: "portrait" | "none" | OgPhoto;
}) {
  let art: OgCardArt;
  if (opts.art === "none") {
    art = { kind: "none" };
  } else if (opts.art === "portrait") {
    art = { kind: "portrait", image: await readFile(PORTRAIT) };
  } else {
    art = {
      kind: "photo",
      image: await readFile(opts.art.file),
      credit: opts.art.credit,
      position: opts.art.position,
    };
  }
  const png = await renderOgCard({
    title: opts.title,
    lines: opts.lines,
    label: opts.label,
    name: SITE.name,
    role: `${SITE.jobTitle} · ${SITE.location}`,
    host: new URL(SITE.url).hostname,
    art,
    fonts: await loadFonts(opts.url),
  });
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png" },
  });
}
