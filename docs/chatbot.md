# Site chatbot ("Ask me")

Uriel asked for it on 13 Dec 2026: a chatbot on urielpapa.com that answers business and technology questions from the site's own pages only, refuses everything else, is protected from abuse, answers fast, and can listen and talk back. This file is the spec; the decisions behind it are at the end.

## How a question is answered

1. The browser sends `POST /api/chat` with `{ question, name? }` and the signed `chat_session` cookie. The server checks configuration, origin, session, request size and usage limits before retrieval. It ignores any client `history`.
2. The server builds a BM25 index on first use and retries failed builds. It indexes published writing, projects, topics, answers, glossary, releases, pages and stack entries. FAQ answers are separate passages. Leads include takeaways, summaries, outcomes and roles. `src/data/chat-facts.mjs` copies the public About, Services and Contact copy. Keep those excerpts in sync with the pages.
3. For up to eight words, try the last server-side question plus this one first. At least one non-stopword from the new question must match the top passage. Otherwise try the question alone. Normalize technology names and common English and Taglish filler. Unseen terms get median IDF. The top passage needs score 2.5, coverage 0.6, matched weight 2 and two matches or a single term above 2.4 IDF. Explicit unrelated requests and weak matches get a fixed refusal without a model call.
4. Reserve both site limits before opening the stream. OpenRouter gets a session HMAC, not the cookie ID. Try `anthropic/claude-haiku-5.5`, then `z-ai/glm-5.3-flash` only before any text. First text within 8 seconds per attempt, 10 seconds between deltas, 30 seconds overall. An empty stream fails. Disconnects cancel upstream. Refund both reservations on failure before text. Maximum 450 tokens, temperature 0.2, `provider.data_collection: "deny"`.
5. The system message contains only rules. History, tagged sources, optional name and question are data. Answer from the current sources in 2 to 5 short sentences, with citations like [1]. Never make offers, quotes, prices or commitments. Suggest booking a call instead. Use a supplied name naturally at most once, never in a citation.
6. After a complete answer, `LPUSH` one pair to `chat:h:<sessionId>`, `LTRIM` to four pairs (800 characters per message), and expire after 12 hours. Remove the supplied name from both messages before writing. No refused, partial or failed turns. A session is shared across tabs using the same cookie.

## API contract

- `GET /api/chat-session` returns `{ enabled: boolean, turnstileSiteKey: string | null }`.
- `POST /api/chat-session` takes `{ token }`. Check Turnstile, including the hostname when supplied (`urielpapa.com` or `localhost`). On success set a signed HttpOnly, SameSite=Strict `chat_session` cookie on `/api` for 12 hours (Secure in production) and return `{ ok: true }`.
- Both POST routes require a same-site Origin (the site's own origin or the current dev origin) and a JSON object no larger than 8 KiB, checked before and during the read.
- `POST /api/chat` takes `{ question: string, name?: string }`. Questions are 2 to 500 characters after NFKC, removing formatting controls and angle brackets, and collapsing whitespace. Invalid names are dropped. A valid name is up to 30 characters and three words, with letters, spaces, hyphens and apostrophes only.
- Errors are JSON `{ message, code? }`: 400 invalid input or failed spam check, 401 with `code: "session"` (start a new session and retry once), 403 origin, 413 too large, 429 any limit including the site caps **before streaming**, 503 unavailable. A second 401 prompts the visitor to allow cookies.
- Success: `text/event-stream` with `sources` (`[{ n, title, url }]`, possibly empty), `delta` (JSON string) events, and `done` (`{ offTopic?: true }`) or `error` (`{ message }`). Numbers start at 1 and are contiguous per page. Multiple passages from one page share one number and one source link.

## Limits and privacy

- 5 questions per minute and 20 per Manila day per session. 60 questions and 10 new sessions per IP per Manila day. IPv6 addresses share a /64 before hashing. Minute bursts are checked first.
- Site: 60 model answers per hour, 300 per Manila day. Limits fail closed if Redis or required credentials are unavailable. A Redis pipeline is not a transaction. Failed refunds can temporarily overcount usage.
- One anonymous JSON log per chat POST: outcome, model, fallback, first-token and total milliseconds, top score, coverage, hits, question length and `hasName`. `HINCRBY chat:stats:<day>` tracks outcomes, models and fallbacks. No question, reply, name, session identifier or IP in the logs. Usage counts expire after about a day. See `/privacy` for chat history, voice and provider disclosures.

## Interface

- Shown only when `PUBLIC_CHAT_ENABLED` is `true` at build time.
- Desktop (64rem and up, fine pointer): a floating "Ask me" button opens a chat panel with typing and an optional mic button and "read answers aloud" toggle. `/ask` is the same chat as a full page.
- Phones and tablets: a floating mic button. The chat is voice-first: tap to talk, the answer is read aloud and shown as text with its sources. A "Type instead" option appears only when voice can't work (no SpeechRecognition, as in Firefox, or the microphone is blocked), so nobody is locked out.
- If the first interaction is a mic tap, ask the visitor's name once, then listen. Don't insert the greeting later in a conversation that began with typing. Append each typed or recognized message before its reply. Stop, typing, closing and a new mic tap interrupt playback. Speech and live announcements omit citation markers.
- `src/lib/chat-smalltalk.mjs` handles whole-message greetings, acknowledgments, thanks, farewells, presence checks, identity and help in English and Taglish. A presence check says "I can hear you" only for a mic transcript. Local replies use no chat POST, Turnstile or usage count.
- `src/lib/chat-name.mjs` accepts short explicit introductions at any turn. A bare one- or two-word name or "it's X" is only accepted in response to the name prompt. A new name replaces the old one in this tab's `sessionStorage` (`chat_name`, `chat_name_asked`). Change clears it and lets the next mic start ask again. Confirm a pure introduction locally. Send a follow-up question without the greeting or introduction and pass the name separately. The API still validates it independently.

### Voice playback

- Listening uses browser SpeechRecognition. A mic tap or the first spoken answer loads `chat-kokoro.ts` and a dedicated worker, never opening the panel alone. Resume Web Audio and prime browser speech inside a gesture for iOS. The panel shows "Loading natural voice…" during startup. Browser speech keeps its watchdog and finishes the current answer even if the model becomes ready meanwhile.
- `kokoro-js` (Apache-2.0) uses `onnx-community/Kokoro-82M-v1.0-ONNX` and `af_heart` from Hugging Face. Desktops and laptops only (fine pointer, no mobile user agent, deviceMemory 8+ when reported): on an iPhone the model ran the tab out of memory and iOS killed it, so phones and tablets use browser speech. A WebGPU adapter selects fp32, otherwise WASM q8. Vite serves the matching Transformers.js ONNX runtime WASM from this site. Keep the direct Transformers.js dependency aligned with Kokoro when updating. Warm the voice before marking it ready. Play one sentence while generating the next. Interrupting inference terminates the worker; the next use can reload from cache.
- Use browser speech for data saver, less than 4 GB reported device memory, unsupported devices, failed loads, startup over 20 seconds, or synthesis slower than playback. `chat_voice_fallback` remembers a failed engine for the tab. `?voicedebug` shows startup time, device, sample counts, generation times, engine and fallback reasons without the transcript.
- Answers render as plain text. Only `[n]` citations become links, to the pages listed in `sources`. Model text is never inserted as HTML.

## Setup (Uriel, in the Vercel dashboard)

1. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` or the equivalent pair `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
2. Environment variables, Production: `OPENROUTER_API_KEY` (from openrouter.ai, Keys; set a monthly credit limit on the key too), `CHAT_SESSION_SECRET` (minimum 32 characters, e.g. `openssl rand -hex 32`), and `PUBLIC_CHAT_ENABLED` = `true`. `TURNSTILE_SECRET_KEY` and `PUBLIC_TURNSTILE_SITE_KEY` are already set for the contact form.
3. Redeploy.

## Decisions (13 Dec 2026)

- **OpenRouter, not OpenCode Go.** OpenCode's Go docs say Go "is designed for OpenCode and other coding agents" and its terms allow "your own internal use" only, so a public chatbot on a Go key risks the account Uriel codes with.
- **BM25 retrieval, not embeddings.** No API call, no index bill, runs in memory, and its score drives the relevance gate. Run `node --test tests/chat-eval.test.mjs` to evaluate the gate against the published content. This measures retrieval decisions, not answer quality. The prompt is a second filter, not a guarantee.
- **Upstash Redis for limits.** Production runs on Vercel, where instances don't share memory.
- **On-device voice.** Kokoro runs in a worker without a paid speech API. Browser speech is the fallback. Visitors without speech recognition can type.
