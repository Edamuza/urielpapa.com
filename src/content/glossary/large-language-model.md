---
term: Large language model (LLM)
heading: What is a large language model (LLM)?
aka:
  - LLM
seoTitle: "What Is a Large Language Model (LLM)? Plain Definition"
description: >-
  A large language model (LLM) is an AI model trained on huge amounts of text to
  predict the next token. How LLMs are trained, what they do well, and their limits.
definition: >-
  A large language model (LLM) is an AI model with a very large number of
  parameters, trained on huge amounts of text to predict the next token, which
  lets it write, answer questions and summarize. Claude is one example.
hub: ai
stack:
  - claude
related:
  - tokenizer
  - context-window
deeper:
  - what-is-tokenization
  - what-is-a-context-window
sources:
  - title: Glossary (Claude Platform docs)
    url: https://platform.claude.com/docs/en/about-claude/glossary
  - title: "LLMs: What's a large language model? (Google Machine Learning Crash Course)"
    url: https://developers.google.com/machine-learning/crash-course/llm/transformers
published: 2026-12-13
lastChecked: 2026-12-13
draft: false
---

## What does a large language model do?

A large language model predicts text, one token at a time. Google's [Machine Learning Crash Course](https://developers.google.com/machine-learning/crash-course/llm/transformers "What's a large language model, from Google's Machine Learning Crash Course") says LLMs "predict a token or sequence of tokens, sometimes many paragraphs worth of predicted tokens." A token can be a word, part of a word or a single character, and a [tokenizer](/glossary/tokenizer "What is a tokenizer?") splits your text into them before the model reads it.

Predicting the next token sounds small, but at scale it covers a lot of work. The [Claude Platform glossary](https://platform.claude.com/docs/en/about-claude/glossary "Anthropic's glossary of AI and Claude terms") says LLMs "can generate human-like text, answer questions, summarize information, and more."

## How is an LLM trained?

A large language model is trained in stages. Anthropic's glossary describes three, and Claude went through all of them:

| Stage | What happens |
| --- | --- |
| Pretraining | The model learns to predict the next word from a large body of unlabeled text. The result is not yet good at following instructions. |
| Fine-tuning | Further training on extra data, so the model picks up the patterns of that data, for example a helpful assistant's replies. |
| RLHF (reinforcement learning from human feedback) | People rank example answers, and training pushes the model toward the higher-ranked kind. |

Google's course explains why newer models predict so much better than older language models: LLMs "contain far more parameters" and "gather far more context." Most LLMs today use the Transformer architecture, which Google calls "the most successful and widely used architecture for building LLMs."

## What are the limits of an LLM?

Large language models make mistakes that read like facts. Google's course lists the problems plainly: "LLMs hallucinate, meaning their predictions often contain mistakes," they use a lot of computing power and electricity, and they can carry bias from their training data. A model also works only from its training and what fits in its [context window](/glossary/context-window "What is a context window?"), so it knows nothing about your business unless you send it.

So check an LLM's answer before it reaches a customer, and send it the facts it needs with each request. My post on [what tokenization is and why it decides what AI costs](/blog/what-is-tokenization "What is tokenization, and why does it decide what AI costs?") shows how the same model gets billed by the token, which matters as soon as an LLM runs inside an automation.
