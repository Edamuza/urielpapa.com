---
question: What counts as an execution in n8n?
seoTitle: "What Counts as an Execution in n8n? Quotas Explained"
description: >-
  An n8n execution is one run of a whole workflow, however many steps it has.
  Which runs count toward a plan's quota and which are free, with examples.
answer: >-
  An execution in n8n is one run of a whole workflow, however many nodes it has.
  Only production runs count toward a paid plan's quota: schedule fires, webhook
  calls and polls that find new data. Manual test runs, sub-workflows and error
  workflows are free.
hub: automation
stack:
  - n8n
glossary: []
related:
  - is-n8n-free
deeper: n8n-messenger-instagram-chatbot
sources:
  - title: Understand executions (n8n docs)
    url: https://docs.n8n.io/workflows/executions/
  - title: n8n pricing
    url: https://n8n.io/pricing/
  - title: Manage execution data (n8n docs)
    url: https://docs.n8n.io/hosting/scaling/execution-data/
published: 2026-12-13
lastChecked: 2026-12-13
draft: false
---

## What is an execution in n8n?

An n8n execution is a single run of a workflow, from the trigger to the last node. The [n8n docs on executions](https://docs.n8n.io/workflows/executions/ "Understand executions, in the official n8n docs") define it in one line: "An execution is a single run of a workflow." The [n8n pricing page](https://n8n.io/pricing/ "n8n's official pricing page and FAQ") adds that an execution counts the same "regardless of complexity," so a workflow with 3 nodes and one with 30 both use one execution per run.

## Which runs count toward the quota?

Only production executions count toward a paid plan's quota, on n8n Cloud and on self-hosted paid plans alike. These are runs started automatically after you publish a workflow. The executions docs list how each trigger counts:

| What happens | Counts as an execution? |
| --- | --- |
| A Schedule Trigger fires | Yes, every time, whatever the result |
| A webhook receives a request | Yes, one per request, even with an empty body |
| A polling trigger finds new data | Yes |
| A polling trigger finds nothing | No |
| You run the workflow from the editor | No, manual runs are free |
| A parent workflow calls a sub-workflow | No, only the parent counts |
| An error workflow runs | No |
| A malformed webhook request fails before the workflow starts | No |

## How many executions does a workflow use in a month?

A scheduled workflow uses one execution each time the schedule fires, so the interval decides the monthly count. The pricing page gives two examples: a daily schedule uses 30 or 31 executions a month, and one that runs every 5 minutes uses about 8,600 to 8,900. A 15-minute schedule fires 96 times a day, which is 2,880 runs in a 30-day month. That is more than the 2,500 executions in the Starter plan at 20 euros a month (billed annually, as listed on the pricing page on 13 December 2026), so one busy schedule can decide which plan you need.

A webhook chatbot uses one execution for each request that reaches its webhook. The [Messenger and Instagram chatbot I led and co-developed on n8n](/blog/n8n-messenger-instagram-chatbot "How I built an AI chatbot for Messenger and Instagram with n8n") receives messages through a Meta webhook, so its count follows the number of customer messages, not the number of nodes behind each reply.

## Does self-hosted n8n limit executions?

The executions docs tie the quota to paid plans only, so the free self-hosted Community edition has no execution quota. A self-hosted instance still stores past executions, and the [execution data guide](https://docs.n8n.io/hosting/scaling/execution-data/ "Manage execution data, in the n8n hosting docs") says pruning is on by default: n8n deletes finished executions older than 336 hours (14 days) or beyond 10,000 saved runs. If you are still choosing between Cloud and self-hosting, [is n8n free to use?](/answers/is-n8n-free "Is n8n free to use? Community edition and Cloud plans") compares the two.
