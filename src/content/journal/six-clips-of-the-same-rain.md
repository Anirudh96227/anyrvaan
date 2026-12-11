---
title: Six Clips of the Same Rain
description: I ran one Mumbai monsoon picture through four open video models on rented GPUs and kept every receipt.
date: 2026-12-11
tags: [video, wan, ltx, hunyuan, minimax, modal]
related: [claude-and-codex-film]
figures: true
draft: false
---

I didn’t want another video subscription. The idea was to rent a GPU for a few minutes, run open models ourselves and pay only for the seconds we used.

On 10 December I gave Claude a long plan for it and said, “dont blindly follow it”. Claude handed the plan to Codex and Antigravity, and the three of them went over it for two rounds. What came out was a test, not a pipeline.

## One picture, one prompt, one seed

Codex drew four night street pictures and I picked the Mumbai monsoon one: “use that image for all, and make the prompt more detailed and subtly more candid and natural”.

A woman under a shop awning looks up at the rain, opens a red umbrella, steps out and glances back. That’s four actions in one shot. One action on its own is too easy to get right.

<div class="jf-slot" data-fig="rain-source"></div>

Every model got the same picture, the same prompt and the same seed. Wan and LTX ran twice, once with few steps and once with many. Hunyuan and H3 ran once each, at 20 steps.

## The receipt

<div class="jf-slot" data-fig="rain-receipt"></div>

The six clips came to $3.95. H3’s line includes its model download, because it had to fetch the model fresh every time it started. With the other downloads, test runs and start-ups, the whole test was about $4.70.

## More steps, more money

A step is one pass where the model cleans up the video a little more. More steps take more GPU time, and GPU time is what you pay for.

While Wan’s 20-step clip was running I asked, “why does it take so much time, what does it do extra?” Each step took about 71 seconds. The 4-step clip had finished in a little over three minutes.

<div class="jf-slot" data-fig="rain-steps"></div>

Then I watched them side by side. “The face is also clear in Wan, and also no distortion in face for 20 one.” So that’s the rule now. Four steps for wide shots and drafts, twenty for faces and hero shots. One good take costs about the same as seven rough ones.

LTX went the same way. Both of its clips finish with a short 3-step upscale. The 8-step clip gave us a misshapen umbrella and a coat that looked like plastic. The 30-step clip cost $0.52 and came back with a clean umbrella, a warm smile and sound.

## The two I can’t show you

Hunyuan was the most photographic of them all. The red umbrella throws its light on her face. It also forgot half the story.

MiniMax H3 told the story best and stayed closest to the picture. A rickshaw drives in with its headlights on, and she glances back with a smile. It made its own sound too.

Neither licence lets me show those clips on a page that anyone can open. H3’s licence doesn’t allow its outputs to be used or shown in the US, the EU, the UK or South Korea, and Tencent’s licence for Hunyuan has the same kind of rule for the EU, the UK and South Korea. So I asked, “what if I only keep it for personal testing only?”

That’s what we did. H3 ran on a GPU in India, nothing was stored anywhere else, and both clips stay on my laptop. If MiniMax says yes, the H3 clip goes up here.

<div class="jf-slot" data-fig="rain-lineup"></div>

## What I kept

Wan with 4 steps for drafts and 20 for faces. LTX’s full model when the shot needs sound. And one number I care about more than the price of a clip: the cost of every second I actually use. A cheap clip I throw away still cost money.

The four clips I can show live on YouTube, so this page stays light and costs nothing to run. Codex built the pieces on this page, and Antigravity checked every number in it against our notes.
