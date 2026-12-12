---
term: Context window
heading: What is a context window?
aka: []
seoTitle: "What Is a Context Window in AI? Definition and Limits"
description: >-
  A context window is all the text a language model can take in for one
  answer, measured in tokens. What counts toward it and why bigger isn't always better.
definition: >-
  A context window is the amount of text, counted in tokens, that a language
  model can look at while it writes one response: the instructions, the
  conversation so far, any files or tool results, and the response itself.
hub: ai
stack:
  - claude
  - gpt
  - gemini
related:
  - tokenizer
  - model-context-protocol
deeper:
  - what-is-tokenization
  - agentic-ai-engineer-skills
sources:
  - title: Context windows (Claude Platform docs)
    url: https://platform.claude.com/docs/en/build-with-claude/context-windows
published: 2026-12-13
lastChecked: 2026-12-13
draft: false
---

## What counts toward a context window?

Everything the model sees in one request counts. Anthropic's [context window guide](https://platform.claude.com/docs/en/build-with-claude/context-windows "Context windows, in the Claude Platform docs") lists it: the system prompt, every message in the conversation, tool results, images and documents, the tool definitions, and the reply the model writes, including any thinking. The guide calls the context window the model's "working memory", which is different from the data it was trained on.

That is why a chatbot gets more expensive the longer a conversation runs. Each new message sends the whole history again, so the instructions and past turns often take more tokens than the customer's question. When a conversation reaches the limit, the app has to drop or summarize older turns, which is why a long chat can seem to forget what you said at the start.

## How big are context windows?

Context windows are measured in [tokens](/glossary/tokenizer "What is a tokenizer?"), not words. As of 13 December 2026, Anthropic's guide says Claude Opus 5.5, Sonnet 5.5 and Haiku 5.5, among others, have a 1-million-token window, and other Claude models have 200,000 tokens. Other providers publish their own limits, and the same text can be a different number of tokens in each model.

## Is a bigger context window always better?

No. The same guide warns that "more context isn't automatically better": as the token count grows, the model's accuracy and recall get worse, which it calls context rot. Choosing what goes into the window matters as much as how big it is. That choice is what context engineering means, the first skill in my list of [12 skills an agentic AI engineer needs](/blog/agentic-ai-engineer-skills "The 12 skills an agentic AI engineer needs in 2026"). For how tokens turn into a monthly AI bill, read [what tokenization is and why it decides what AI costs](/blog/what-is-tokenization "What is tokenization, and why does it decide what AI costs?").
