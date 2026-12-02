---
title: Job Digest
short: Job Digest
order: 5
oneLine: A daily pipeline that finds new-grad jobs, scores them against my resume and tailors a resume for the best matches.
role: Solo project
dates: Nov 2026
stack:
  - Python
  - GitHub Actions
  - Claude Haiku
  - Claude Sonnet
metric: 456 new postings scored in its first two weeks
links: {}
preview:
  kind: image
  src: ../../assets/projects/job-digest/digest-email.jpg
  alt: A sample digest email with job matches, scores and tailored resumes.
featured: false
codePublic: false
---

## Problem

Finding new-grad and intern roles in CS, ML, AI and data means checking many listings every day.

## My role

A solo project. I designed and built the whole pipeline.

## What I built

- A daily pipeline on GitHub Actions that fetches new-grad and intern CS, ML, AI and data jobs.
- Scoring of each job against my resume with Claude Haiku.
- An email with the best matches and their apply links.
- Resume tailoring with Claude Sonnet: a one-page resume for each match that scores 75 or higher.

![A sample digest email with made-up companies: two "Apply today" matches scored 88 and 79 with tailored resumes attached, and two "Worth a look" matches scored 68 and 54.](../../assets/projects/job-digest/digest-email.jpg)

The digest email, rendered with sample data. Each card shows the fit score, pay, matched and missing skills, and buttons for the apply link and the tailored resume.

![A tailored one-page resume for a made-up student, rendered with Typst.](../../assets/projects/job-digest/tailored-resume.png)

A tailored resume from the same sample data. It only reorders and rewords what is already on the base resume.

## Result

It has run every morning since November 18, 2026. In its first two weeks it scored 456 new postings against my resume and built tailored resumes on 10 of those days.

## Stack

Python, GitHub Actions, Claude Haiku, Claude Sonnet.

## Links

- Code is private.
