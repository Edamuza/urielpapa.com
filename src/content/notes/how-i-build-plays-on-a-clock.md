---
title: The How I Build Animation Plays on a Clock, Not on Scroll
description: >-
  The How I Build board on urielpapa.com plays like a short video with a Pause
  button. It used to follow the scroll, and that made it shake on phones.
hub: tech-stacks
published: 2026-12-13
related: agentic-ai-engineer-skills
syndication: []
draft: false
---

The How I Build section on the homepage shows how I work with AI agents: a card moves through Grill, Spec, Design, Test and Review while cursors draw boxes, type the words and carry the card to the next stage. It plays on a timer, like a short video.

It started as a pinned section. The board stuck to the screen and each stage moved forward as you scrolled. On phones it shook as soon as the agents' cursors appeared, because a sticky board, scroll-linked progress and moving cursors were all fighting over the same frames.

So I took the scroll out of it. Now the board:

- starts when it comes into view and pauses when you scroll past it;
- has a Pause button, because anything that moves on its own for more than five seconds needs one under the WCAG accessibility rules;
- jumps to the start of a stage when you pick it;
- shows each stage finished and still, with no button, if your device is set to reduce motion;
- plays a little slower on phones, so there's time to read each line.

The cursors also keep their name tags off the text being written, so you can read along while they work.

The board is how I build software with AI agents, stage by stage. My list of [12 skills an agentic AI engineer needs](/blog/agentic-ai-engineer-skills "The 12 skills an agentic AI engineer needs in 2026") explains why each step is there.
