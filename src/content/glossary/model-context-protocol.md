---
term: Model Context Protocol (MCP)
heading: What is the Model Context Protocol (MCP)?
aka:
  - MCP
seoTitle: "What Is the Model Context Protocol (MCP)?"
description: >-
  The Model Context Protocol (MCP) is an open standard that connects AI apps
  such as Claude and ChatGPT to tools and data. How MCP servers and clients work.
definition: >-
  The Model Context Protocol (MCP) is an open-source standard for connecting AI
  applications, such as Claude, ChatGPT or a coding agent, to outside systems
  like files, databases, search tools and business apps.
hub: ai
stack:
  - claude-code
  - claude
related:
  - context-window
deeper:
  - best-free-mcp-servers-seo-web
  - agentic-ai-engineer-skills
sources:
  - title: What is the Model Context Protocol (MCP)? (official docs)
    url: https://modelcontextprotocol.io/docs/getting-started/intro
  - title: Introducing the Model Context Protocol (Anthropic)
    url: https://www.anthropic.com/news/model-context-protocol
published: 2026-12-13
lastChecked: 2026-12-13
draft: false
---

## What does MCP do?

The Model Context Protocol gives AI apps one shared way to reach outside data and tools. The [official MCP introduction](https://modelcontextprotocol.io/docs/getting-started/intro "What is the Model Context Protocol, from the official MCP docs") compares it to a USB-C port: "MCP provides a standardized way to connect AI applications to external systems." Before MCP, every pairing of an AI app and a data source needed its own custom connector.

MCP has two sides:

- **MCP servers** are small programs that expose one system, such as a browser, Google Search Console or a database, as tools the AI can call.
- **MCP clients** are the AI apps that connect to those servers. The docs list Claude, ChatGPT, Visual Studio Code and Cursor among them.

## Who made MCP?

Anthropic [open-sourced the Model Context Protocol](https://www.anthropic.com/news/model-context-protocol "Anthropic's announcement of the Model Context Protocol") as "a new standard for connecting AI assistants to the systems where data lives." The first release shipped with the specification and SDKs, local server support in the Claude Desktop apps, and ready-made servers for Google Drive, Slack, GitHub, Git, Postgres and Puppeteer. The protocol is versioned by date, and the docs list versions from 2024-11-05 to 2026-07-28.

## What is MCP useful for on a website?

For website work, MCP lets an agent read real data instead of whatever you paste into a chat. A Search Console server answers questions from your actual search data, and a browser server can load a page and record how fast it is. I tested six of them in [the best free MCP servers for SEO and website work](/blog/best-free-mcp-servers-seo-web "The best free MCP servers for SEO and website work"), with the settings to change before connecting each one. Every tool an agent calls also takes up room in its [context window](/glossary/context-window "What is a context window?"), which is one reason to connect only the servers a task needs.
