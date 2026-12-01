---
title: Difficulty-aware LLM router
short: LLM router
order: 3
oneLine: Sends each prompt to the smallest model that can answer it well.
role: Researcher
dates: Summer 2026, Siena University
stack:
  - Python
  - scikit-learn
  - Ollama
  - NVML
  - CodeCarbon
metric: 37% less generation energy than always using the largest model
links:
  code: https://github.com/mvanderbeek27/LLM_Router
featured: true
codePublic: true
---

## Problem

Running the largest model on every prompt wastes energy, because many prompts are easy enough for a small model.

## My role

Summer 2026 research at Siena, with faculty Dr. Ting Liu and Dr. Kate Meierdiercks, in the "The Ethical Implications of AI" program. [TODO Max: confirm your exact role and what was solo versus shared]

## What I built

- A CPU router that predicts prompt difficulty with TF-IDF, 10 handcrafted features and Ridge regression (Spearman 0.650).
- Per-model energy measurements with NVML on an RTX 2070 via Ollama: qwen2.5:0.5b 72.9 J, llama3.2:1b 128.0 J, llama3.2:3b 221.8 J, llama3.1:8b 486.6 J per generation.
- A router that costs under 10 mJ per prompt.
- A diagnosis of silent CodeCarbon measurement failures on AMD Windows and RAPL-locked Intel.

## Result

The router cut generation energy by about 37% compared with always using the largest model, over 19,952 held-out prompts. [TODO Max: quality-loss numbers to show next to the 37%]

## Stack

Python, TF-IDF plus Ridge regression, Ollama, NVML, CodeCarbon.

## Links

- Code: github.com/mvanderbeek27/LLM_Router

## What I'd do differently

[TODO Max: one thing you would do differently]
