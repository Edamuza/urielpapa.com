import { PUBLIC_SHOW_DRAFTS } from "astro:env/client";

/**
 * Site-wide settings for urielpapa.com.
 *
 * Values marked "confirm" are defaults from the plan (plan/README.md, "To confirm
 * with Uriel") and should be checked before launch.
 */

export const SITE = {
  url: "https://urielpapa.com",
  name: "Uriel Papa",
  title: "Uriel Papa",
  /** Default meta description (home page and fallbacks). */
  description:
    "Uriel Papa builds business websites, business systems and AI automation in the Philippines, and writes about what he learns doing it.",
  lang: "en",
  locale: "en_PH",
  timezone: "Asia/Manila",
  /** Shown in the header, About, author box and Person schema. Confirm. */
  jobTitle: "Builder, AI Engineer, Full-Stack Developer and Technopreneur",
  location: "Philippines",
  email: "work@urielpapa.com",
  /** One-line bio used in the author box. */
  /** Shorter bio for the footer. */
  bioShort:
    "I build business websites, business systems and AI automation. Based in the Philippines.",
  bio: "Builder and founder in the Philippines. I build business websites, business systems and AI automation, and write about what I learn doing it.",
  /**
   * Public URL of the 480×480 photo, used in the Person schema: the same
   * half-body portrait as the header (one portrait everywhere, DESIGN.md).
   * Avatar shows an optimized copy (src/assets/images/uriel-papa-square.jpg);
   * set null for the monogram.
   */
  photo: "/images/uriel-papa-square.jpg" as string | null,
} as const;

/**
 * Microsoft Clarity project (heatmaps and session recordings). The ID is
 * public; it is in Clarity's own tracking snippet. Set "" to switch it off.
 */
export const CLARITY_PROJECT_ID = "z8t4qrt0ds";

/** The Macro statement from content-network.md §1, reused on Home, About and llms.txt. */
export const MACRO =
  "urielpapa.com is where Uriel Papa, a builder and founder from the Philippines, shares the lessons from founding a company and building with technology: how AI and large language models really work, the automations behind real projects, how technology affects business, the economy and society, how search is evolving with SEO, GEO and AEO, what's new in tech stacks, the basics of marketing, and the journey of a founder. It also carries takes on the latest tech news and notes from seminars and trainings. It's written for anyone interested in the same things.";

/**
 * Profiles listed in the footer, About, Contact and Person `sameAs`.
 * Add Threads and Reddit once confirmed.
 */
export const SOCIALS: { name: string; label: string; url: string }[] = [
  {
    name: "linkedin",
    label: "LinkedIn",
    url: "https://www.linkedin.com/in/uriel-papa-vitese01/",
  },
  { name: "github", label: "GitHub", url: "https://github.com/Edamuza" },
  { name: "x", label: "X", url: "https://x.com/its_uriel26" },
  {
    name: "tiktok",
    label: "TikTok",
    url: "https://www.tiktok.com/@its_uriel26",
  },
  {
    name: "instagram",
    label: "Instagram",
    url: "https://www.instagram.com/its_uriel26/",
  },
  {
    name: "facebook",
    label: "Facebook",
    url: "https://www.facebook.com/itsuriel26",
  },
];

/** X (Twitter) handle for twitter:site and twitter:creator, taken from the X profile above. */
export const X_HANDLE = `@${
  SOCIALS.find(s => s.name === "x")
    ?.url.replace(/\/+$/, "")
    .split("/")
    .pop() ?? "its_uriel26"
}`;

/** Third-party badges shown in the footer. Add one object per badge. */
export const TRUST_BADGES = [
  {
    name: "Website Launches",
    href: "https://websitelaunches.com/site/urielpapa.com",
    src: "https://websitelaunches.com/badge/urielpapa.com.svg",
    alt: "Established online - Public launch record",
    width: 255,
    height: 55,
  },
];

export const NEWSLETTER = {
  /** Provider default from the plan; confirm. */
  provider: "Buttondown",
  /** Confirm the frequency with Uriel. */
  frequency: "every two weeks",
  what: "new posts, news takes and one personal note",
};

export const CONTACT = {
  /** Draft wording; Uriel may rewrite it. */
  kindOfWork:
    "I take on a small number of projects: business websites, business systems and AI automation.",
  /** Draft wording; Uriel may rewrite it. */
  replyTime: "I usually reply within a few days.",
};

/** Header navigation (ux-ui-spec.md §4). */
/** Desktop header links. "Book a call" sits after them as the one button. */
export const NAV = [
  { href: "/blog", label: "Writing" },
  { href: "/news", label: "News" },
  { href: "/projects", label: "Projects" },
  { href: "/about", label: "About" },
];

/** The phone menu lists every main page, including the ones the desktop
 * header leaves to the Writing page, About and the footer. */
export const MENU = [
  { href: "/", label: "Home" },
  { href: "/blog", label: "Writing" },
  { href: "/news", label: "News" },
  { href: "/projects", label: "Projects" },
  { href: "/topics", label: "Topics" },
  { href: "/about#events", label: "Events" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

/** Where every "Book a call" link goes: the contact form with "Work together"
 * picked, which offers the discovery call (GLOSSARY.md). */
export const BOOK_A_CALL_HREF = "/contact#work";

/** The first step a "Book a call" click leads to (approved by Uriel, Nov 2026).
 * Shown under the main "Book a call" buttons and at the top of the contact form. */

/**
 * Booking for the free discovery call: the contact form shows free slots from
 * Uriel's Google Calendar and books the one picked (with a Google Meet link and
 * an invite to the visitor). Needs the GOOGLE_CALENDAR_* secrets; without them
 * the form asks for good call times instead. Hours are Philippine time.
 */
export const BOOKING = {
  timeZone: "Asia/Manila",
  /** Philippine time has no daylight saving, so a fixed offset is safe. */
  utcOffset: "+08:00",
  minutes: 15,
  /** Free time kept before and after each call. */
  bufferMinutes: 15,
  /** 0 = Sunday … 6 = Saturday. */
  days: [1, 2, 3, 4, 5],
  /** Start times run from the first hour to before the last, as [hour, minute]. */
  hours: [
    [9, 0],
    [17, 0],
  ] as [number, number][],
  /** Earliest booking, in hours from now. */
  leadHours: 12,
  /** How far ahead people can book. */
  daysAhead: 14,
};

/** Call hours from BOOKING, e.g. "weekdays 9am to 5pm", so copy stays true
 *  if the hours change. */
export function bookingHours(): string {
  const hour = ([h]: [number, number]) =>
    `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;
  const weekdays = BOOKING.days.join() === "1,2,3,4,5";
  return `${weekdays ? "weekdays " : ""}${hour(BOOKING.hours[0])} to ${hour(BOOKING.hours[1])}`;
}

/**
 * Business questions on the contact form when "Work together" is picked.
 * "client" is a business that needs a project; "employer" is hiring for a role.
 * The option lists can be edited freely; the form and the email follow them.
 */
export const WORK_QUESTIONS = {
  client: {
    label: "A business that needs a project",
    needs: [
      "A website or landing page",
      "Custom software or a web app",
      "AI automation or a chatbot",
      "SEO or AI search (GEO)",
      "Ads and lead generation",
      "Not sure yet",
    ],
    budgets: [
      "Under ₱50,000",
      "₱50,000 to ₱150,000",
      "₱150,000 to ₱500,000",
      "Over ₱500,000",
      "Not sure yet",
    ],
    timelines: [
      "As soon as possible",
      "In 1 to 3 months",
      "In 3 months or more",
      "Just exploring",
    ],
  },
  employer: {
    label: "An employer hiring for a role",
    types: ["Full-time", "Part-time", "Contract or freelance"],
    setups: ["Remote", "Hybrid", "On-site"],
  },
};

/**
 * Client results for the home page's results strip, next to "Book a call".
 * Only real, sourced numbers: each one links to a page that states the same
 * figure. Never add an estimate or an example figure here. Ordered like a
 * business funnel: getting leads, closing them, serving them, then money
 * saved, time saved and new revenue.
 */
export const RESULTS: {
  /** What the number is about: "Marketing", "Sales", "Automation", "Save money", "Save time" or "Revenue". */
  kind: string;
  value: string;
  text: string;
  href: string;
  title: string;
}[] = [
  {
    kind: "Marketing",
    value: "33 new inquiries",
    text: "from 5 days of Facebook and Instagram ads. We spent about US$8 a day, so each one cost about US$1.",
    href: "/blog/organic-content-vs-paid-ads",
    title:
      "Read how a small Facebook and Instagram ads budget brought in 33 new inquiries",
  },
  {
    kind: "Sales",
    value: "From 15% to 30%",
    text: "of consultations turned into paying clients, across 40 calls. We fixed the sales process: clear packages, a short form to check fit, and one standard proposal.",
    href: "/blog/closing-my-agency",
    title: "Read the story of the agency Uriel Papa built and closed",
  },
  {
    kind: "Automation",
    value: "120 inquiries a month",
    text: "handled by an AI chatbot on Messenger and Instagram. It answers questions, books the consultation and saves the lead, so nobody has to do it by hand.",
    href: "/blog/n8n-messenger-instagram-chatbot",
    title: "Read how Uriel Papa built a Messenger and Instagram lead chatbot",
  },
  {
    kind: "Save money",
    value: "About US$390 a month",
    text: "back in the budget (about ₱25,000). We stopped paying per person for separate HR, sales and project apps, and built one system of our own in under 3 months.",
    href: "/projects/vite-seo-erp",
    title: "Read the ERP case study and the tool fees it replaced",
  },
  {
    kind: "Save time",
    value: "2 hours to 10 minutes",
    text: "for every SEO check on a client's website. Plugins we built do the checking, and block posts that miss the basics Google looks for.",
    href: "/projects/wordpress-seo-plugins",
    title: "Read the WordPress SEO plugin suite case study",
  },
  {
    kind: "Revenue",
    value: "150 tap-to-share business cards sold",
    text: "in the first 2 months of a brand-new product line. Sold on TikTok Shop and straight to business owners around Makati.",
    href: "/projects/nfc-card-platform",
    title: "Read the NFC business card platform case study",
  },
];

/**
 * Short client quotes for the results strip. Empty until Uriel adds real ones
 * with the client's permission; the strip shows no quote while it is empty.
 */
export const TESTIMONIALS: {
  quote: string;
  name: string;
  role: string;
  href?: string;
}[] = [];

/** "Start here" picks in the Writing page's side rail (post slugs). */
export const START_HERE = [
  "laravel-vs-nextjs",
  "n8n-messenger-instagram-chatbot",
  "how-to-check-if-chatgpt-cites-your-site",
];

/** First paid work in the industry (résumé: marketing specialist, Feb 2023). */
export const CAREER_START = "2023-02-01";

/**
 * Proof-of-work tiles on the home page, from the résumé. `{years}` and
 * `{projects}` in a value are filled in at build time (years since
 * CAREER_START, and the number of published projects), so they stay true.
 * `{events}` is the number of events attended in src/data/events.json.
 * "50+ people" is Uriel's own count (12 Nov 2026) of everyone led, freelance
 * teams and the agency together; /about states it in the 2025 story.
 * Each tile links to a page that states the same figure (PRODUCT.md).
 */
export const PROOF = [
  {
    value: "{years}+ years",
    label: "in web development, software and marketing, since 2023",
    href: "/about",
    title: "Read Uriel Papa's experience on the About page",
  },
  {
    value: "{projects}+ projects",
    label: "I've built or led, from client websites to my own products",
    href: "/projects",
    title: "See Uriel Papa's projects and case studies",
  },
  {
    value: "50+ people",
    label: "I've led, from freelance teams to the company I built",
    href: "/about",
    title: "Read about the teams Uriel Papa has led",
  },
  {
    value: "{events} events",
    label: "expos, seminars and a hackathon where I keep learning",
    href: "/about#events",
    title: "See Uriel Papa's notes from seminars and events",
  },
];

/** Show drafts with a "Draft" banner (preview builds only, never production). */
export const SHOW_DRAFTS = import.meta.env.DEV || PUBLIC_SHOW_DRAFTS === true;

/**
 * Event questions on the contact form when "Speaking or event" is picked.
 * All optional; the email lists whatever is filled in.
 */
export const SPEAKING_QUESTIONS = {
  formats: ["In person", "Online", "Hybrid", "Not decided yet"],
};
