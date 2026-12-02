---
title: Attention Galaxy
short: Attention Galaxy
order: 4
oneLine: A live 3D galaxy of what Bluesky and Wikipedia are talking about right now.
role: Solo personal project
dates: Nov 2026 – present
stack:
  - Python
  - model2vec
  - React Three Fiber
metric: ~21,000 embeddings/s on 2 CPU threads
links:
  demo: /galaxy/
  code: https://github.com/mvanderbeek27/attention-galaxy
featured: true
codePublic: true
---

## Problem

Streams of public posts and edits are too fast to read. A galaxy of topic clusters shows where attention is going.

## My role

A solo personal project. I built the backend, the topic clustering and the 3D frontend.

## What I built

- A live 3D galaxy of topic clusters built from the Bluesky Jetstream and Wikipedia edits.
- An embedding backend using model2vec, running about 21,000 items per second on 2 CPU threads.
- A backend that uses about 10% of one core in total.
- A React Three Fiber frontend.

## Result

About 21,000 embeddings per second on 2 CPU threads, with the whole backend at about 10% of one core. On this site it plays a recorded hour rather than the live feed.

## Stack

Python, model2vec, React Three Fiber.

## Links

- Demo (recorded hour): /galaxy/
- Code: github.com/mvanderbeek27/attention-galaxy
