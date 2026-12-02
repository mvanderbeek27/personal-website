---
title: TREC 2025 DRAGUN RAG system
short: TREC RAG
order: 1
oneLine: Writes cited reports that help readers judge whether online news is trustworthy.
role: Co-developer
dates: May–Sept 2025, Siena University
stack:
  - Python
  - FAISS
  - BART
  - GPT-4.1
  - BERT
  - Cross-encoder
metric: 15% above the field median on supportive evidence
links:
  code: https://github.com/Syndicate-International/TREC2025
  paper: https://trec.nist.gov/pubs/trec34/papers/SCIAI.dragun.2.pdf
preview:
  kind: image
  src: ../../assets/projects/trec-dragun/paper.png
  alt: First page of the TREC 2025 DRAGUN paper by Andrew Sauer, Max Vanderbeek and Dr. Darren Lim, with its abstract.
featured: true
codePublic: true
---

## Problem

Readers of online news need help judging whether a story is trustworthy. The NIST TREC 2025 DRAGUN Track asks systems to generate cited reports that support that judgment.

## My role

I co-developed the system with Andrew Sauer, the paper's first author. I built the byte-level JSON skimming over the MS MARCO files, the fine-tuned BERT classifier and the FAISS semantic search. Andrew built the FastAPI search service and its Docker setup. We built the rest of the pipeline together.

## What I built

- Semantic search over the 11M-document MS MARCO V2.1 collection, using FAISS, with byte-level JSON skimming to read the collection's files.
- A fine-tuned BERT classifier, trained on GPT-labeled questions with class weighting and k-fold validation.
- With Andrew: the rest of a pipeline that writes cited reports about online news, using BART summarization, GPT-4.1 question generation and cross-encoder evidence filtering.

## Result

NIST scored every report against facts its assessors expected to see. Our average supportive score was 0.125 against a field median of 0.108, about 15% higher, and our contradiction score stayed near zero (0.005). The full method and results table are in the [paper](https://trec.nist.gov/pubs/trec34/papers/SCIAI.dragun.2.pdf).

## Stack

Python, FAISS, BART, GPT-4.1, fine-tuned BERT, cross-encoder.

## Links

- Code: [github.com/Syndicate-International/TREC2025](https://github.com/Syndicate-International/TREC2025)
- Paper ([PDF](https://trec.nist.gov/pubs/trec34/papers/SCIAI.dragun.2.pdf)): Sauer, A., Vanderbeek, M., and Lim, D. (2025). Leveraging Language Models for Textual Retrieval in the TREC 2025 DRAGUN Track. Proceedings of TREC 2025, NIST.

## What I'd do differently

I'd move the pipeline to current models, such as the newest Claude models, and pick a model suited to each step instead of one general model for everything. I'd also batch the work so each call makes better use of the context window.
