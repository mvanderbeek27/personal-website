---
title: ScheduleBuild
short: ScheduleBuild
order: 2
oneLine: Students bring conflict-free schedules to advising; advisors approve in the meeting; schools see demand.
role: Founder and sole developer
dates: Sept 2026 – present
stack:
  - Next.js
  - Vercel
  - Supabase
  - Postgres
  - Python
  - Docker
metric: In development
links:
  site: https://www.schedulebuild.org/
preview:
  kind: video
  src: /schedulebuild-clip/schedulebuild.mp4
  poster: /schedulebuild-clip/schedulebuild-poster.webp
  frame: wide
  alt: Screen recording with a made-up student, picking five courses, generating 569 conflict-free schedules, then keeping Friday free to leave 7.
featured: true
codePublic: false
---

## Problem

Students arrive at advising without a schedule that works, and advisors spend the meeting fixing conflicts. Schools have little view of what courses students want.

## My role

Founder and sole developer.

## What I built

- A web app where students build conflict-free schedules and bring them to advising.
- An approval step where advisors approve the schedule in the meeting.
- A demand view so schools can see what courses students want.
- Auth and row-level security on Supabase (Postgres) so each user sees only their own data.
- A Python catalog scraper that loads course data.
- pgTAP database tests that run against a local Supabase stack in Docker.

## Screenshots

These come from the product walkthrough on [schedulebuild.org](https://www.schedulebuild.org/). Wrenfield College and its students are made up, so no real student data is shown.

![A student's course list for spring with five courses, a 12 to 18 credit range and Fridays off: 6 of 569 possible schedules fit, sorted with the fewest days first.](../../assets/projects/schedulebuild/student.png)

![An advisor's view of one student: three schedules she saved before the meeting, the first shown on a weekly calendar, and an "Approve for Maya" button.](../../assets/projects/schedulebuild/advisor.png)

![A school's demand view: CHEM 112 has 68 approved students for 60 seats, and a bar chart shows how many students are searching for each course.](../../assets/projects/schedulebuild/school.png)

## Result

In development. No school uses it yet.

## Stack

Next.js on Vercel, Supabase (Postgres, auth, row-level security), Python catalog scraper, Docker for the local database stack.

## Links

- Website: [schedulebuild.org](https://www.schedulebuild.org/)
- Code is private.
