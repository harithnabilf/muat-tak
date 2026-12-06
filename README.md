# Muat Tak?

*Malay for "Will it fit?"* Measure your room once, then see any furniture listing in it at its true size, in 3D, and get two answers before you pay: does it fit (**Room fit**), and what does it cost delivered to your floor (**Cost**).

Third place at the **ATOX × TAMAPUSC Malaysia AI Hackathon 2026** (Kuala Lumpur, 5–6 December 2026, Hi3D Special Track), team MY-82.

**Try it:** https://harithnabilf.github.io/muat-tak/ · **App source:** [harithnabilf/muat-tak](https://github.com/harithnabilf/muat-tak) (MIT)

![A room arranged for a wheelchair user, with the afternoon sun shown on the floor and the Room fit and Cost verdicts beside it](submission/demo/screens/d7-arranged.jpg)

> The public site runs without AI now that the hackathon is over. Everything else works: the room editor, the 3D room, both verdicts, the Wheelchair, Children, Feng Shui, Sun and Qibla layers, Arrange for my needs, the catalogue and the sample floor plan. Ask Muat Tak? shows the answers it gave to its suggested questions during the hackathon, and says so. Reading listings and floor plans with AI, and typed questions to Ask Muat Tak?, work when you run the app locally with your own Gemini key.

## What's here

This is the team's build workspace. The app itself is in `app/`, and `tools/publish-public.sh` publishes that folder to the public repo and its GitHub Pages site.

| Folder | What it holds |
|---|---|
| [`app/`](app/) | The web app (React, Three.js, Vite). Its [README](app/README.md) explains how every check works. |
| [`tools/`](tools/) | Publish the site, deploy the optional AI reader, shrink and fix Hi3D models, build the catalogue |
| [`validation/`](validation/) | Accuracy checks for the listing reader, the floor-plan reader and Ask Muat Tak?, and a first-time user test |
| [`inbox/`](inbox/) | What the team collected: Lazada listings and the Hi3D source photos and task records |
| [`submission/`](submission/) | Pitch deck, demo screenshots and the submission notes |

## Run it

```bash
cd app
npm install
npm run dev        # http://localhost:5173
npm test
```

For the AI features, put `GEMINI_API_KEY=<your key>` in `app/.env` (a free key from Google AI Studio is enough). The key stays in the local server and never reaches the browser.

## Team

- Harith Nabil ([@harithnabilf](https://github.com/harithnabilf)): build
- Anis ([@nasuhv](https://github.com/nasuhv)): UI and UX
- Tan Sye Hng ([@tansyehng](https://github.com/tansyehng))

3D furniture models made with [Hi3D](https://www.hi3d.ai/). The code was written with Claude Code.
