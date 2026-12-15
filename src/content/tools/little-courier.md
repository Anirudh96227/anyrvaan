---
title: Little Courier
summary: Everything copied drops into a small wooden tray as a letter, ready to copy again. A felt courier minds the tray, or hides and keeps saving.
status: building
inProgress: true
version: '0.2'
published: 2026-12-09
platforms: ['Web demo']
privacy: Letters are kept in this browser's local storage, on this device only. Nothing is uploaded. Delete a letter or clear the tray to remove it.
limitations:
  - The web demo only sees copies made on this page and things pasted into it. The desktop version will see every copy on the computer.
  - The tray keeps the latest 50 letters. Pinned letters stay until they are unpinned.
  - Pasted images are kept as a smaller copy, six at most. Some browsers only copy images back as PNG, or ask first.
  - Some browsers ask for permission before the page can read the clipboard.
releases:
  - version: '0.2'
    date: 2026-12-09
    notes: Copies now drop into the tray by themselves, and the courier never goes to fetch them. A smoother walk, visible and invisible modes, pins, search, and a tray that is still there after a reload.
  - version: '0.1'
    date: 2026-12-09
    notes: Web demo. Text, links, images and files, a tray, copy back, save and drag out.
related: []
---

A clipboard is a single slot. Copy something new and the last thing is gone. Little Courier keeps a tray instead: everything that is copied drops in as a letter and stays until it is needed again.

The desktop version will sit in a corner of the screen and save every copy without being asked. When it is in the way, it hides and keeps saving. The web demo shows the same idea on this page.
