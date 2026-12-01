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
  paper: "Sauer, A., Vanderbeek, M., and Lim, D. (2025). Leveraging Language Models for Textual Retrieval in the TREC 2025 DRAGUN Track. Proceedings of TREC 2025, NIST."
featured: true
codePublic: true
---

## Problem

Readers of online news need help judging whether a story is trustworthy. The NIST TREC 2025 DRAGUN Track asks systems to generate cited reports that support that judgment.

## My role

Co-developer of the system, with Sauer and Lim (paper co-authors). [TODO Max: which parts of the TREC pipeline were yours]

## What I built

- A retrieval-augmented generation system that writes cited reports about online news articles.
- Semantic search over the 11M-document MS MARCO V2.1 collection, using FAISS.
- A pipeline that integrates BART summarization, GPT-4.1 question generation, a fine-tuned BERT classifier and cross-encoder evidence filtering.
- [TODO Max: confirm which of these components you personally built]

## Result

15% above the field median on supportive evidence, with a near-zero contradiction rate. [TODO Max: a sample generated report to link or show]

## Stack

Python, FAISS, BART, GPT-4.1, fine-tuned BERT, cross-encoder.

## Links

- Code: github.com/Syndicate-International/TREC2025
- Paper: Sauer, A., Vanderbeek, M., and Lim, D. (2025). Leveraging Language Models for Textual Retrieval in the TREC 2025 DRAGUN Track. Proceedings of TREC 2025, NIST.

## What I'd do differently

[TODO Max: one thing you would do differently]
