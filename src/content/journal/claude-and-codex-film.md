---
title: How Claude and Codex Worked on Moon Heist
description: A production journal about animating a man cut from pose sheets, handing work between two AI agents, and cutting a film back to the story.
date: 2026-12-09
tags: [claude, codex, remotion, film, workflow]
related: [steal-the-moon]
draft: false
---

![A man in black sunglasses holds a small glowing moon in a garden of glowing purple flowers](./claude-and-codex-film/v7-garden.jpg)

*A frame from Moon Heist V7, December 2026.*

Moon Heist starts with a man in a museum who reaches into a painting and takes the moon. He runs from frame to frame with it, through a garden, a storm over a city, a sky with a ringed planet, and a gold-walled room full of other people’s lives. Every painting is a doorway into the next one.

The first job for Claude Code and Codex together was to remove a round of copying and pasting. Claude wrote an image brief, the brief was pasted into Codex by hand, and the picture was carried back to the Remotion project. Once the brief, the references and the destination were all written down, Claude could pass them over directly.

## A picture at a known path

![Four panels joined by arrows: Claude Code writes a brief, Codex returns a moonlit garden picture, Remotion places it on a timeline, and the result is reviewed](./claude-and-codex-film/workflow-image-handoff.jpg)

*The image loop: a written brief, one picture, a timeline, a review.*

For image jobs, Claude called `codex exec` from PowerShell with a brief, reference images and a destination. Codex generated one image and the script checked whether the file was there. Asking for one file at a time made it easy to see which piece was missing and rerun just that job. Other people have built similar handoffs, and OpenAI publishes a plugin for delegating code tasks from Claude Code to Codex. [Codex plugin for Claude Code](https://github.com/openai/codex-plugin-cc)

```powershell
$brief = @"
Generate exactly ONE image with your built-in image generation tool,
from the brief below and the attached reference images.
Then copy the generated PNG file to this exact path: $OutFile
Do not write code, do not edit any other file.
When done, reply with one line: OK <path>.
"@
$brief | & $codex exec -s workspace-write -C $outDir -i $reference -
```

The first test, on 17 November, went from a Codex image to an animated Remotion clip. The image jobs left a log beside each output, so when a call failed, the file path and the log for that attempt were right there.

## The garden stopped repainting itself

The man in the film starts with a character sheet showing him from the front, side and back, with separate studies for his face and hands. Codex drew new poses against that reference. The poses were cut out and moved in Remotion.

![A character sheet of the man in black: five full-body turns, two faces and two pairs of hands](./claude-and-codex-film/master-sheet.png)

*The master sheet every pose had to match.*

That split came from a mistake. The first garden test used 30 finished pictures with the man painted into each one. They looked good one at a time. In motion, the flowers and the light shifted every few frames because each new pose came with a newly generated garden.

![An earlier test frame: the man is painted into the garden picture itself, mid-stride, reaching for a small moon](./claude-and-codex-film/garden-v1.png)

*The first garden test, with the man and the garden baked into one image.*

The next test used one fixed garden plate and separate cut-outs. In Remotion, a step could be adjusted, his size changed or a shadow added without asking for a new garden. By V5 there were 387 cut-out poses across the project. The same principle held even when the number of assets got unwieldy: a change to the acting could stay a change to the acting.

![Three panels: an empty garden plate, plus two cut-out poses of the man and a moon on black, equals the man standing in the garden holding the moon](./claude-and-codex-film/workflow-plate-and-cutouts.jpg)

*One plate that never changes, cut-outs that do.*

## Codex’s job kept changing

It started with images only. On 18 November, code went over too, to stretch Claude’s usage allowance. A week later Codex’s brief narrowed to exact edits, because it was making decisions that needed a review first. Two days after that it came off video work entirely. By the beginning of December it was building scenes again, with Claude checking the work.

For Moon Heist V5, Codex got room to choose how to implement the scenes. The story, poses and framing were written down first. A code brief named the files the worker could edit and the check it had to run. Each job saved its brief, log and result, when there was one. The result named the status, files changed, checks and unresolved issues, so Claude could open the right files and see where to pick up.

## Then it ran out

![Two lanes: Codex works through three files and stops at a usage limit, and the line drops to Claude Code, which carries on through two more files to the finished V5 build](./claude-and-codex-film/workflow-usage-limit.jpg)

*Where the V5 build changed hands.*

At 05:13 on 6 December, Codex hit its usage limit during the V5 build. Four scene jobs stopped without a final report. There was code on disk for most of the eleven scenes, and it still typechecked. Claude picked it up from there and finished the build alone.

V5 ran 135 seconds on the Remotion timeline. That cut was rejected before it was rendered. Claude built V6 and V7 from review notes, aiming for the clarity of V4, where it was easier to follow him as he moved from one painting to the next.

## The same room, 54 seconds less

![V4: the man stands small in front of a gold wall with framed paintings](./claude-and-codex-film/v4-gold-wall.jpg)

*V4 (150 seconds). The gold-wall room, with the man small in the middle.*

![V7: the same gold wall, the man crouching and reaching toward a paper creature on the floor](./claude-and-codex-film/v7-gold-wall.jpg)

*V7 (96 seconds). The same wall frames a closer shot as he crouches to reach the paper creature.*

V7 kept the gold wall and cut 54 seconds from the film. V4 played the key exchange in the room as a wide shot with the figures mostly standing in place. V7 cuts in close. The code measures the head in each cut-out and scales it to the same height on screen. That fixed the size jumps between close-ups. Revisiting the cut also made the remaining problem easier to spot. In the wide shots on the roof and under the ringed planet, he’s still much smaller than he is in the garden.

![A close-up of the man smiling, the same size as every other close-up in the film](./claude-and-codex-film/v7-closeup.jpg)

*A V7 close-up, scaled from the head in the cut-out.*

## What carries over

A new film starts better with one shot. Write down what changes on screen, give the image job one reference and one destination, and check the output in the animation. If a coding handoff helps, give it a small piece of the shot, name its files and ask for a check and a short report. Keep the last cut somewhere the next job can’t overwrite. V4 was the version to return to when the longer cut lost the thread.

![The man stands on a desert under a giant ringed planet, holding up the moon](./claude-and-codex-film/v7-planet.jpg)

*V7. The moon goes everywhere with him.*

Moon Heist is still in the making. The first Interaction Lab piece returns to the moonlit garden: in [Steal the Moon](/experiments/steal-the-moon/), the moon is yours to pull out of the picture.
