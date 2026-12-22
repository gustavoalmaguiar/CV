---
name: edit-story
description: Change any wording on the site or CV - stories, dates, jobs, contact links, title. Use whenever Gustavo's details change or copy needs a rewrite.
---
1. Edit `tools/page.py`. `ST` holds the nine stories told on the drive. `ROLE`, `ABOUT`, `XP`, `EDU`, `PRJ` and `SK` are the traditional CV; `MAIL, LI, GH` the links.
2. Run `python3 tools/page.py`, then `npm run pdf`. The first rewrites the page, `cv.md`, `story.md`, `resume.json` and `llms.txt` together; the second must report one page.
3. Quest names and jokes are in `Q` in `site/app.js`. Road signs come from `STOPS` in `site/world/stage.js`.
4. Keep a story under 45 words. The card has to be readable at a glance from a moving truck and must not cover the truck on a phone: check with `npm run touch`.
5. Use only facts Gustavo has given. If one is missing, ask; do not fill the gap.
