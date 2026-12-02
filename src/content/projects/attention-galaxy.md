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
preview:
  kind: video
  src: /galaxy-clip/galaxy.mp4
  poster: /galaxy-clip/galaxy-poster.webp
  frame: wide
  alt: Screen recording of topic clusters drifting in the galaxy as posts and edits arrive.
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

<figure class="demo demo-wide">
  <div class="demo-frame">
    <video autoplay muted loop playsinline preload="metadata" width="800" height="450" poster="/galaxy-clip/galaxy-poster.webp" aria-label="Screen recording: topic clusters growing and drifting in the galaxy while Bluesky posts and Wikipedia edits arrive">
      <source src="/galaxy-clip/galaxy.webm" type="video/webm" />
      <source src="/galaxy-clip/galaxy.mp4" type="video/mp4" />
    </video>
  </div>
  <figcaption>A 10-second loop of the recorded hour at 4x speed: new posts light up as dots that settle into their topic clusters.</figcaption>
</figure>

## Stack

Python, model2vec, React Three Fiber.

## Links

- Demo: [the recorded hour, playing in your browser](/galaxy/)
- Code: [github.com/mvanderbeek27/attention-galaxy](https://github.com/mvanderbeek27/attention-galaxy)
