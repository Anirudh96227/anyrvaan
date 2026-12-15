---
title: I Made Claude and Codex Work Together on a Film
description: How a garden scene in Moon Heist taught me what to put in a brief, what to automate and when to take over.
date: 2026-12-09
tags: [claude, codex, workflow, remotion]
related: [steal-the-moon]
figures: true
draft: false
---

It started because I was lazy. I was tired of being the middleman between two AI agents.

Claude Code would write an image brief. I’d paste it into Codex, wait for the picture, then carry the file path back to Claude so it could use it in Remotion. Claude was also running low on usage. Codex still had credit. I was beginning to feel like a clipboard with opinions.

On 17 November I asked, “can i build a direct connection with codex and let it instruct you in my system to make images”. What we ended up doing was having Claude call Codex directly.

<div class="jf-slot" id="brief" data-fig="brief"></div>

## Who did what

Claude was the one I talked to. We worked out the story and looked at what came back. Claude directed the work, built things and decided what to hand over. Codex took the jobs it was given, from pictures and assets to pieces of code.

Remotion was where the pictures moved. The animation was written as code. I could stop us and make the final call.

<div class="jf-slot" data-fig="cast"></div>

## One picture, one path

Claude calls `codex exec` from PowerShell with a brief, reference images and a destination path. Codex makes exactly one image and copies it to that path. The script checks the file is there and leaves a log beside it.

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

That same day, a Codex image became an animated Remotion clip. One file per job was handy. If a picture was missing, we knew which job to rerun. [Other people have built similar handoffs](https://github.com/openai/codex-plugin-cc).

## Codex’s job kept changing

The next day I asked, “can you save your usage by utilizing codex… is it possible”. We started sending code jobs over too. By 21 November it was “give the task of images to codex, you take over the coding of this”. We were still feeling out who should do what.

About a week in, we narrowed Codex’s briefs to exact edits. It was making decisions that we needed to review first. On 27 November I said, “you tell codex a handover of the complete website and you focus only on video now”. Codex took the site and Claude stayed on the film.

By 5 December I was saying, “start building, use codex to do half the work”. Codex was building scenes again and Claude was checking them. For Moon Heist V5 we wrote down the story, poses and framing first. Codex had room to choose how to build the scenes. Each brief named the files it could edit and the check to run. Each job was meant to end with a short report covering status, files changed, checks and anything still unresolved.

<div class="jf-slot" data-fig="jobs"></div>

## When the build stopped at 05:13

On 6 December, Codex hit its usage limit during the V5 build. Four scene jobs stopped without a report. There was code on disk for most of the eleven scenes. It still typechecked. Claude picked up from there and finished the build alone.

<div class="jf-slot" data-fig="relay"></div>

## The garden

Moon Heist was where we tried all this. In the first garden test, we used 30 finished pictures with the man painted into each one. Once they moved, the flowers and the light shifted every few frames. The whole garden seemed to have an opinion about how he should walk.

We kept one garden plate and moved cut-out poses over it in Remotion. V5 ran 135 seconds and we rejected it. V7 is 96 seconds. The film is still in the making.

<div class="jf-slot" data-fig="plate"></div>

## What I kept

I still like a brief that says where the result should land and how we’ll check it. When we had to change hands mid-build, being able to open the work on disk mattered more than knowing how the last job had ended. And I still wanted to see what we’d made before calling it done.

On 8 December I told Claude, “you can give website work to codex” and “you work on the ltx”. That’s how Codex got this article too.

The garden lives on in [Steal the Moon](/experiments/steal-the-moon/), where the moon is yours to take out of the picture.
