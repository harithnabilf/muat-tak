# Muat Tak?

*Malay for "Will it fit?"* Measure your room once, then see any furniture listing in it at its true size, in 3D, and get two answers before you pay: does it fit (**Room fit**), and what does it cost delivered to your floor (**Cost**).

Third place at the **ATOX × TAMAPUSC Malaysia AI Hackathon 2026** (Kuala Lumpur, 5–6 December 2026), team MY-82.

**Try it:** https://muattak.pages.dev/ · [MIT licence](LICENSE)

![A room arranged for a wheelchair user, with the afternoon sun shown on the floor and the Room fit and Cost verdicts beside it](submission/demo/screens/d7-arranged.jpg)

## What it does

- **Your room, measured once.** Type in two wall lengths, the ceiling, doors, windows and the furniture already there. The plan redraws as you type. The app can also build your room from a picture of its floor plan, read with AI; that is switched off on the public site because each plan it reads costs an AI fee, so there you can try our sample plan instead, and reading your own plan works when you run the app locally with a key.
- **Any listing at true size, in 3D.** 55 IKEA and Lazada listings to try, from sofas and storage to desks, beds and chairs (eleven as Hi3D models made from one product photo each), or type in any listing's size and price. Keep several in one room and drag or turn them, or pick none to see the room on its own.
- **Two verdicts.** **Room fit**: door swings, the walkway and the ceiling, checked by deterministic code. **Cost**: the price delivered to your floor, in MYR, with every fee marked stated, official, estimated or unknown.
- **Planned for who lives there.** Wheelchair, Children, Feng Shui, Sun and Qibla each draw on the floor and add a check, and **Arrange for my needs** moves every piece at once to suit them.

> The public site runs without AI now that the hackathon is over. Everything above works. Ask Muat Tak? shows the answers it gave to its suggested questions during the hackathon, and says so. Reading listings and floor plans with AI (switched off there because every read costs an AI fee), and typed questions to Ask Muat Tak?, work when you run the app locally with your own Gemini key.

## What's here

The app is in `app/`. `tools/deploy-site.sh` builds the last commit, checks the build for keys and contact details, and deploys it to Cloudflare Pages. The rest is what the team made along the way.

| Folder | What it holds |
|---|---|
| [`app/`](app/) | The web app (React, Three.js, Vite). Its [README](app/README.md) explains how every check works. |
| [`tools/`](tools/) | Deploy the site, deploy the optional AI reader, shrink and fix Hi3D models, build the catalogue |
| [`validation/`](validation/) | Accuracy checks for the listing reader, the floor-plan reader and Ask Muat Tak?, and a first-time user test |
| [`inbox/`](inbox/) | What the team collected: Lazada listings and the Hi3D source photos and task records |
| [`submission/`](submission/) | Pitch deck, demo screenshots and the submission notes, kept as they were on the day (their links to the old GitHub Pages address now forward here) |

## Run it

```bash
cd app
npm install
npm run dev        # http://localhost:5173
npm test
```

For the AI features, put `GEMINI_API_KEY=<your key>` in `app/.env` (a free key from Google AI Studio is enough). The key stays in the local server and never reaches the browser.

## Team

- Harith Nabil ([@harithnabilf](https://github.com/harithnabilf))
- Nur Anis Nasuha ([@nasuhv](https://github.com/nasuhv))
- Tan Sye Hng ([@tansyehng](https://github.com/tansyehng))

3D furniture models made with [Hi3D](https://www.hi3d.ai/). The code was written with Claude Code.
