import type { APIRoute } from "astro";
import { renderOgImage } from "@/utils/og";

// The default social image for every page without its own (About, Contact,
// lists, answers, glossary, notes...). The home page uses /og/home.png.
export const GET: APIRoute = ({ url }) =>
  renderOgImage({
    title: "I build business websites, business systems and AI automation.",
    art: "none",
    url,
  });
