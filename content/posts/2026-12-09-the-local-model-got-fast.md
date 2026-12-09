---
title: "The Local Model Got Fast"
description: "I run a model on my own RTX 3080. It went from kind of unusable to something I'd actually work with, and then a different engine tripled the speed on the same card. Here's the road, and what I'd check before you start."
date: 2026-12-09
status: "published"
reviewed: true
sensitivity: "public"
ail: 4
tags:
  - local-llm
  - ai-agents
  - hardware
  - strata
  - llama-cpp
category: "AI"
---

# The Local Model Got Fast

*Same graphics card, same model file, about three times the speed. The short version of a long fall of tuning.*

---

I have a desktop with an RTX 3080, 10 GB of video memory, and 64 GB of system RAM. For most of this year the model running on it was Qwen3, and it was, in my words, kind of unusable.

Part of it was the answers. They were weaker than what I got from the cloud, though it could still do real work: when I asked it for a web version of Tetris, it built one. It just took a long time. And the waiting was the bigger problem. In August, a 12,000-token prompt took about 40 seconds before the first word appeared. Every tool call an agent made stalled for 30 to 60 seconds. The model wrote about 21 tokens a second, which is fine for reading, but the pauses before each step made agents feel broken. Ollama also dropped streamed tool calls, which ruled it out for agent work altogether.

So I kept tuning. In October I tried a different engine that read prompts at 17 tokens a second instead of 310, which turned a one-minute wait into nineteen minutes. I rejected it the same day. In November a batch-size flag lifted prompt reading to about 1,300 tokens a second. Writing speed didn't move.

On December 1 I rented some free GPUs on Kaggle to see whether the cloud would do better. Ollama beat vLLM for a single user. vLLM only pulls ahead when a lot of people share the box.

Then Qwen4 arrived. On December 4 and 5, the 35B mixture-of-experts version ran on llama.cpp at about 30 tokens a second, with a 128K context window, pictures working, and five out of five tool calls correct. That was the first time the local setup felt like a tool and not a science project. But writing speed was still capped. Most of the model's experts live in system RAM, not on the card, so generation waited on memory bandwidth no matter what I changed.

On December 8 I tried Strata.

[Strata](https://github.com/Niko1221/Strata) is an open-source engine (MIT licensed) that runs the same model file. I tested it against my llama.cpp setup with the same prompts and the same harness. In that side-by-side test, writing went from 20 to 23 tokens a second on llama.cpp (about 30 was its best day) up to 70 to 97 on Strata. Reading long prompts went from a few hundred tokens a second, around 800 at the top end, to between 2,300 and 3,600. At a 256K context it still found a planted code word about 195,000 tokens into the prompt. Tool calls stayed at five for five.

The reason is simple. Strata keeps the busiest experts on the graphics card instead of running all of them from system RAM. Same model, same card, better placement of the parts that get used most.

## The first real test

The first real test of the model was not a benchmark. It was a build. On December 4, between 2:16 and 4:56 in the afternoon, I gave the model a job: make a storefront with a real front end and a real back end, and make it work. Two sessions, seven requests from me, 146 tool calls, and about 129,000 tokens written, all on the same RTX 3080 running Qwen4-35B-A3B through llama.cpp at around 30 tokens a second.

The result is [The Brass Menagerie](/localmodeltest), a small shop for "objects that should not work, and do." It is zero-dependency Node with a built-in SQLite database. The model picked the design, wrote the code, seeded the catalogue, and tested it.

The one on this site is a display copy. You can walk the shelves, read the workshop files and fill a basket, but the till is closed and nothing you type is kept.

I'll be honest about what struck me. It was working pretty good. Actually, pretty incredible. It also passed my Tetris test, just slowly. What stayed with me was something smaller: it knew its own capabilities and the tools it had without being told. Nobody had to explain them. It wasn't the raw intelligence that got my attention. It was that the thing understood what it was and what it could do.

That was before Strata. The same app, on the same card, at about three times the speed, is the point of this whole post.

Here's what I'd tell anyone trying this:

- **Measure reading and writing separately.** Agents stall on the first. You feel the second.
- **Test tool calls, not just chat.** Streamed tool calls are where engines break quietly.
- **Check what the engine talks to before you run it.** I read the Strata source for anything phoning home. I found no telemetry, only downloads for engine updates and model files, and the running container made no outbound connections.
- **Expect to fight the details.** Strata came up without pictures and didn't say why. It wanted a separate picture-reader file that wasn't in my model folder, so it quietly turned vision off until I added it. One download fixed it, with no cost in speed.
- **Know the hardware limit.** Strata needs a graphics card, or a Mac with Apple Silicon. We tested it on a CPU-only machine too, and there was no real win there.

Is it as good as the cloud? I'll give you my honest impression, not a benchmark. For the work I give it, Qwen4 feels like the Opus I was using at the start of 2026. Run your own tests before you trust mine.

What strikes me most is how little the hardware changed. Same card, same memory, same machine. The software finally used what was already there. When the first long prompt came back in a few seconds instead of a minute, my reaction was, "that is so much faster."

The day-by-day version is in the [December 9 build log](/build-log/2026-12-09).
