---
question: Should a small business use an AI agent or a workflow?
seoTitle: "AI Agent or Workflow: Which Should a Small Business Use?"
description: >-
  An AI workflow follows steps you set in code; an AI agent picks its own steps.
  For most small business tasks, start with a workflow. When an agent is worth it.
answer: >-
  Start with a workflow for most small business tasks. A workflow runs an AI
  model through steps you set in advance, so it is cheaper and easier to check.
  Use an agent, which chooses its own steps and tools, only when the task
  can't be mapped out ahead of time.
hub: ai
stack:
  - n8n
  - claude
glossary:
  - context-window
  - model-context-protocol
related: []
deeper: agentic-ai-engineer-skills
sources:
  - title: Building effective agents (Anthropic)
    url: https://www.anthropic.com/engineering/building-effective-agents
  - title: Context windows (Claude Platform docs)
    url: https://platform.claude.com/docs/en/build-with-claude/context-windows
published: 2026-12-13
lastChecked: 2026-12-13
draft: false
---

## What is the difference between an AI agent and a workflow?

Anthropic draws the line in its guide to [building effective agents](https://www.anthropic.com/engineering/building-effective-agents "Building effective agents, Anthropic's engineering guide"). Workflows are "systems where LLMs and tools are orchestrated through predefined code paths." Agents are "systems where LLMs dynamically direct their own processes and tool usage." In a workflow, you decide the steps. In an agent, the model decides them, usually by calling tools in a loop until the task is done.

An example: answering a customer's question from your price list is a workflow, because the steps are always the same. Researching a supplier problem across email, invoices and a spreadsheet, where the next step depends on what the last one found, is agent work.

## Why start with a workflow?

The same guide recommends "finding the simplest solution possible," and warns that agentic systems "often trade latency and cost for better task performance." A workflow costs a predictable amount per run, and when it goes wrong you can see which step failed. Automation tools like [n8n](/answers/is-n8n-free "Is n8n free to use?") let you lay out those steps one node at a time.

## When is an AI agent worth it?

An agent is worth it when the steps really can't be written down in advance and a mistake is cheap to catch. It needs guard rails a workflow doesn't: a limit on how many steps it can take, permissions enforced outside the model, and a person approving anything risky. Agents also fill their [context window](/glossary/context-window "What is a context window?") fast: Anthropic's [context window guide](https://platform.claude.com/docs/en/build-with-claude/context-windows "Context windows, in the Claude Platform docs") counts every tool result in a request toward the limit. My list of [12 skills an agentic AI engineer needs](/blog/agentic-ai-engineer-skills "The 12 skills an agentic AI engineer needs in 2026") covers those guard rails one by one.
