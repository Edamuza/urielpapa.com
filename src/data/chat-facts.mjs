// Visible copy from about.astro, home/Services.astro and contact/index.astro.
// Keep these excerpts in sync with those pages. No unpublished site notes.
// Copies marked with a `source`, and everything in `about` and
// `featuredProjects` below, are checked word for word against their page by
// tests/chat-eval.test.mjs. Everything else the chatbot knows about Uriel is
// built from the site's own data in profilePassages() (src/lib/chat/passages.mjs).
export const facts = [
  {
    title: "Services",
    url: "/#services",
    heading: "Where is your business right now?",
    text: "Website & SEO\nA website that opens fast, so more visitors call, book or buy.\nBusiness system\nOne login for your team, built around the way you work.\nAI automation\nQuestions answered and leads saved, even after hours.",
  },
  {
    title: "About Uriel Papa",
    url: "/about",
    heading: "A few things about me",
    source: "src/pages/about.astro",
    text: "I'm a technical leader who thinks before anything gets built. I question the plan, find the real problem, then lead the work until it ships. I don't wait for luck. I earn my place by giving a company or a client enough value that we grow together. My motto: if you want to win the lottery, you've got to make money to buy a ticket. I'm based in the Philippines. I speak Filipino and English.",
  },
  {
    // The same certificate appears on About and the Tell Liora project page.
    title: "About · Certifications",
    url: "/about#credentials",
    heading: "Certificate of Participation, AppBuildersPH Hackathon 2026",
    text: "App Builders PH gave me a certificate of participation for the AppBuildersPH Hackathon 2026, held October 9 to 10, 2026, at Cyberzone, SM Makati. Our team was Team Potato.",
  },
  {
    title: "About Uriel Papa",
    url: "/about",
    heading: "Founding VITE SEO",
    source: "src/pages/about.astro",
    text: "In December 2024 my freelance team met in person for the first time, at our first year-end get-together. That night was the start of Vercel SEO. I founded it in March 2025 while still an undergraduate, and we later renamed it VITE SEO Digital Advertising. The work had grown bigger than one person, and a company felt like the honest next step. VITE SEO grew to up to 22 people across sales, development, project management, marketing and SEO, and we opened our first office in May 2025. Counting the freelance teams before it, I've led 50+ people in all.",
  },
  {
    title: "Services",
    url: "/#services",
    heading: "Website & SEO",
    text: "When your website takes too long to open on a phone, people give up and call someone else. I build your website the way I built this one: it opens fast, it's easy for anyone to use, and Google can find it. AI does most of the typing, and I make every decision that matters. A website that opens fast, so more visitors call, book or buy.",
  },
  {
    title: "Services",
    url: "/#services",
    heading: "Business system",
    text: "Your team runs on spreadsheets and group chats, and you pay per person for apps that don't talk to each other. I build one system around how your team already works, and I check every change before it ships. One login for your team, built around the way you work.",
  },
  {
    title: "Services",
    url: "/#services",
    heading: "AI automation",
    text: "You answer the same questions all day, and the leads who wait too long go to someone faster. I build an AI chatbot and the automation behind it, and a person still approves anything that could go wrong. Questions answered and leads saved, even after hours.",
  },
  {
    title: "Contact",
    url: "/contact#work",
    heading: "Book a free 15-minute call",
    text: "Tell me what you need. I read every message myself. Right now I'm looking for a full-time role, and taking small client projects on the side.",
  },
  {
    title: "Contact",
    url: "/contact#work",
    heading: "How the call works",
    text: 'Pick "Work together" or "Speaking or event" and answer a few quick questions. Choose a free 15-minute slot. Google Calendar sends you the invite with the Meet link.',
  },
];

// The About page's story chapters (src/pages/about.astro, STORY and the
// timeline stops), its philosophy and its education line. Node can't import
// an .astro page, so these are copies; links are kept as their text. The
// events chapter is built from src/data/events.json instead.
export const about = {
  chapters: [
    {
      id: "freelance",
      span: "2023 to 2024",
      title: "From student freelancer to team lead",
      short: "Student and freelancer",
      lead: [
        "I started working while I was studying Information Systems at the Technological University of the Philippines. In February 2023 I took a part-time marketing job, and by October I was building WordPress sites as a freelancer for international marketing and advertising agencies.",
        "The same clients kept coming back. In about a year and a half I went from developer to team leader to project manager for them, leading developers, SEO specialists, a writer and a designer. Most of that work happened around my classes, often late at night.",
      ],
      stops: [
        {
          year: "2023",
          when: "Feb",
          what: "Marketing specialist, part-time",
          note: "Grew a car repair shop finder's Facebook page to 2,000 followers and signed up 50 shops.",
        },
        {
          year: "2023",
          when: "Oct",
          what: "WordPress developer, freelance",
          note: "Built client sites for international marketing and advertising agencies.",
        },
        {
          year: "2024",
          when: "Jun",
          what: "Team leader",
          note: "Led 8 developers, SEO specialists, a writer and a designer.",
        },
        {
          year: "2024",
          when: "Nov",
          what: "Project manager",
          note: "Ran 10 client projects and delivered 95% on time.",
        },
      ],
    },
    {
      id: "founder",
      span: "2024 to 2026",
      title: "Founding VITE SEO",
      short: "Founder of VITE SEO",
      lead: [
        "In December 2024 my freelance team met in person for the first time, at our first year-end get-together. That night was the start of Vercel SEO. I founded it in March 2025 while still an undergraduate, and we later renamed it VITE SEO Digital Advertising. The work had grown bigger than one person, and a company felt like the honest next step.",
        "VITE SEO grew to up to 22 people across sales, development, project management, marketing and SEO, and we opened our first office in May 2025. Counting the freelance teams before it, I've led 50+ people in all.",
        "Before it closed, we built 12 WordPress sites for clients like Noyona Cosmetics and Icamen Legal, and an AI chatbot that answers 120 inquiries a month. The sales process I designed took our close rate from 15% to 30%.",
      ],
      stops: [
        {
          year: "2025",
          when: "Mar",
          what: "Founded Vercel SEO",
          note: "Later renamed VITE SEO Digital Advertising. Onboarded and trained 15 hires and wrote 12 SOPs.",
        },
        {
          year: "2026",
          when: "Jul",
          what: "Built the company's own ERP",
          note: "With the in-house team: HR and payroll, CRM, projects and accounting behind one login.",
        },
        {
          year: "2026",
          when: "Nov",
          what: "Closed the startup",
          note: "After financial losses.",
        },
      ],
      close:
        "The agency closed in November 2026 after financial losses. I'm rebuilding, and writing down what I learned: What Losing My Agency Taught Me as a Founder.",
    },
    {
      id: "today",
      span: "2026",
      title: "Graduate and builder",
      short: "Builder today",
      lead: [
        "In August 2026 I graduated cum laude with a BS in Information Systems from the Technological University of the Philippines, after years of juggling classes and clients.",
        "In October I joined the AppBuildersPH Hackathon, where our team co-developed Tell Liora, an offline maternal-care app. Today I build business websites, business systems and AI automation, and I write here about technology, automation and what I learn along the way.",
      ],
      stops: [],
    },
  ],
  philosophy: [
    {
      heading: "My philosophy: the probability persistence formula",
      text: [
        "I don't wait for luck. My motto: if you want to win the lottery, you've got to make money to buy a ticket. I call the idea behind it my probability persistence formula.",
        "In plain words: every try (n) gives luck one more chance to find you, and every lesson (p) makes the next try better.",
      ],
    },
    {
      heading: "How I lived it",
      text: [
        "I didn't start with a plan to run a company. I started with freelance work for international marketing clients while I was still in college, first as a WordPress developer, then as a team leader and a project manager. Clients kept coming back and the work grew bigger than one person, so I turned it into a startup. Each of those steps was one more ticket.",
        "Running a startup while in school meant living on two schedules. Classes and school projects came first, and the business ran around them, often late at night. It was tiring, but I learned something new almost every day.",
      ],
    },
    {
      heading: "Failing made me better at trying",
      text: [
        "Most of our early sales calls ended without a deal. I could have just made more calls. Instead I looked at why they failed and rebuilt how we sold, with clearer packages, a playbook for consultations and a fit check before every proposal. Our close rate doubled. More tries help, but better tries help more.",
      ],
    },
    {
      heading: "When it ended",
      text: [
        "The startup closed because of financial losses. I won't pretend it was a clean decision. It was a loss, and it hurt. The company had become part of my life, and for a while I struggled to see what came next.",
        "The hardest part was being honest with myself. Some of what went wrong came from my own mistakes. Once I stopped blaming timing and looked at my own decisions, I started learning again.",
      ],
    },
    {
      heading: "How I pivoted",
      text: [
        "For me, pivoting meant keeping the lessons and changing where I point them. I take on fewer commitments now and only say yes to what I can carry well. I choose what to build by asking who needs it and what problem it solves. Since then I've finished my degree cum laude, co-developed an offline maternal-care app at a hackathon, and started looking for a full-time role while taking small client projects on the side.",
        "If you're in the middle of a failure right now, I've been there. Ask yourself what it taught you, then take your next try with that lesson in hand. Keep buying tickets.",
      ],
    },
  ],
  education:
    "BS Information Systems, cum laude, Technological University of the Philippines, August 2026.",
  languages:
    "Filipino (native) and English (professional working proficiency).",
};

// The four projects on the homepage's "Shipped" row, in its order
// (FEATURED in src/components/home/Shipped.astro). The site never ranks its
// projects; these are the ones Uriel chose to show first.
export const featuredProjects = [
  "job-client-crm",
  "zeke",
  "tell-liora",
  "docusift",
];
