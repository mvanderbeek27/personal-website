---
title: Agent Huddle
short: Agent Huddle
order: 7
oneLine: A desktop panel and phone app that show every Claude Code agent I have running and let me answer them in one click.
role: Sole developer, built with Claude Code
dates: Nov 2026 – present
stack:
  - Python
  - GTK 3
  - Cairo
  - Gio file monitors
  - Claude Code hooks
  - Claude Haiku
  - Web Push
metric: Every agent on one panel, 0% CPU while idle
preview:
  kind: video
  src: /huddle-clip/huddle.mp4
  poster: /huddle-clip/huddle-poster.webp
  frame: wide
  alt: Screen recording of the panel on made-up agents, answering a permission prompt and then a question.
featured: false
codePublic: false
---

## Problem

I often run several Claude Code agents at once. Each one stops to ask for permission or a decision, and I only find out when I go looking. With five chats open, I lost track of which agent was working, which was done and which was waiting on me.

## My role

I designed and built all of it myself, working with Claude Code as my pair programmer. It runs on my own Linux desktop.

## What I built

**The panel.** A glass chip in my desktop's bottom bar shows how many agents are listed and turns amber when one needs me. Clicking it zooms open a panel with one row per agent:

- A pixel buddy in the agent's own colour, a short name, what it is doing right now, and its step progress ("2/5 Writing tests") with a thin bar that breathes while it works.
- How long the current turn has run and what the session would cost at API prices, so heavy sessions stand out.
- The model each agent is using, with a warning mark only on the most expensive tier.
- A detail page with the agent's steps, what I asked it and its last terminal output.
- Helpers: an agent that started subagents gets a folded "2 helpers · 1 working" list.
- A weekly usage bar with a tick for how far through the week it is, so I can see when I'm burning through my limit faster than the week.

**Answering agents.** When an agent needs permission or asks a question, its row turns amber and shows Allow / Deny or the answer options right there. A Claude Code hook hands the prompt to the panel and waits for my answer, so I never switch windows. One click on ↗ opens that chat in the Claude app, and the agent's buddy flies across the screen and lands on its chat in the sidebar.

**Names and nudges.** Claude Haiku gives each chat a short name from what I asked it and renames it when the topic changes. A buddy speaks up in a speech bubble only when it matters: its context is 40% full, or a rule file it loaded changed a lot since it started.

**Starting agents.** A launcher column picks a project folder and a slash command. Each command is the buddy dressed for its job, like the CEO in a suit for a CEO-style review or the Safety Officer in a hard hat.

**Huddle HQ.** A scrollable factory map where every agent has a room and stands at the station for its current work: whiteboard for thinking, bookshelf for reading, server rack for commands, globe for the web. Working rooms run cogs and steam and ship crates by cart to each other; finished rooms stand still, so motion means work.

**On my phone.** A Home Screen web app mirrors the panel. It sends real Web Push notifications when an agent asks something or finishes, lets me answer from anywhere on my network, message an agent, and start a new one with a chosen folder, model and command. Since the Claude app has no outside way to post into a chat, the laptop types into the app's own UI and checks the right window has focus before every key, so nothing is ever typed into the wrong place.

## Result

Every agent I have running is on one panel, and I answer them from the desk or from my phone without hunting through chats. The panel reads every session's transcript through file-change events instead of polling, so it uses no CPU while nothing changes. A scripted demo drives every feature by name on made-up sessions and checks 38 results.

## Stack

Python, GTK 3 and Cairo for the panel and map, Gio file monitors, Claude Code hooks, a headless Claude Haiku for names, a Web Push server with its own VAPID keys, i3 and picom.

## What I'd do differently

I'd build the phone controls on Claude's Agent SDK instead of driving the Claude app's own window. Starting an agent from my phone works by typing into that window and finding its buttons by their pixels, so any change to the app's layout can break it.
