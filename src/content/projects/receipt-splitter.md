---
title: Receipt splitter
short: Receipt splitter
order: 6
oneLine: Photo of a receipt in, a per-person split out, with the math checked by code.
role: Personal project
dates: Nov 2026
stack:
  - Next.js
  - Vercel
  - Neon Postgres
  - Claude Haiku
metric: Math checked in whole cents
links:
  code: https://github.com/mvanderbeek27/receipt-splitter
preview:
  kind: video
  src: /receipt/receipt-splitter.mp4
  poster: /receipt/receipt-splitter-poster.webp
  frame: phone
  alt: Screen recording of the phone app scanning a receipt and splitting it.
featured: false
codePublic: true
---

## Problem

Splitting a restaurant or grocery receipt among roommates is tedious and easy to get wrong, and I couldn't find an app that used modern AI to scan a receipt and split it.

## My role

A personal project, built by me for my roommates and me. It isn't a product, so nothing is built for scale.

## What I built

- A phone web app that takes a photo of a receipt.
- Claude Haiku reads the photo into structured items.
- Code that checks the math in whole cents and re-asks once on a mismatch.
- A share code that roommates use to claim items.
- A settle-up that works out what each person owes.

## Result

The receipt math is checked in whole cents, with one retry on a mismatch.

<figure class="demo demo-phone">
  <div class="demo-frame">
    <video autoplay muted loop playsinline preload="metadata" width="390" height="844" poster="/receipt/receipt-splitter-poster.webp" aria-label="Screen recording: scanning the sample receipt, fixing the flagged subtotal line, claiming items and closing the bill">
      <source src="/receipt/receipt-splitter.webm" type="video/webm" />
      <source src="/receipt/receipt-splitter.mp4" type="video/mp4" />
    </video>
  </div>
  <figcaption>A 34-second run in demo mode with made-up roommates: the app flags a "Subtotal" line read as an item, the fix turns the check green, everyone claims their items, and closing the bill gives each person a total and a Venmo link.</figcaption>
</figure>

## Stack

Next.js on Vercel, Neon Postgres, Claude Haiku.

## Links

- Code: [github.com/mvanderbeek27/receipt-splitter](https://github.com/mvanderbeek27/receipt-splitter)
