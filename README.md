# sehn.ai website

Static site, no build step. Everything that gets deployed is in `public/`.

- Run locally: `cd public && python -m http.server 8080`, then open http://localhost:8080
- Deploy: every push to `main` publishes `public/` to GitHub Pages (see `.github/workflows/pages.yml`).
- `assets-source/`, `public/img/`, `screenshots/` and `archive/` stay local (see `.gitignore`).

## Files
- `public/index.html`, `styles.css`, `main.js`: the one-page site
  - since v6 (Dec 2026) the product comes first, on night blue: the first screen (`.front`: the eye, the thesis, and three ways on: Get MCP access, Talk to us, Into the eye), then five short parts (`#problem`, `#what`, `#better`, `#results`, `#start`) and a bridge to the journey. The dive's track starts after them: `dive.js` holds the eye at the start until the track comes (`scrollP`, one line marked for it). The journey has captions of its own over the scene where no page is (`.jcap`), its parts in the header on wide screens (`.site-nav--journey`), and pills top right: Skip the intro, Replay the intro, Next, ↑ Product. The browser remembers which parts a visitor has seen (local storage, key `sehn-seen`, never sent anywhere), so "How it works" goes straight to the retina the second time. "Watch the journey" (the dive's `#bare` switch) hides the text and plays the journey by itself, about 70 s from the eye to the capillary; scrolling, a key or a click takes over, ▶ goes on
  - two doors, on the first screen and again at the end: **AI agents** join the MCP waitlist (`#join-agents`), **robots** talk to us (`#join-robots`). Both forms go to the HubSpot form "sehn.ai API key request", their message starting `MCP WAITLIST` or `ROBOTS: TALK TO US`; HubSpot sends its notification email for that form to whoever is set there (Diana; add Anton), so they can write to each person. Links with `data-open` open a door and jump to it without flying through the eye
- `public/research/` (coming): research notes, the longer technical texts. The first, `motion-first.html`, is still a draft for Anton to check and not published yet; the homepage's Research links come back with it
- `public/dive.js`: the dive behind the page: the eye, a fall through the retina's layers, a cut in the canopy, and a watercolour forest of retinal cells, drawn on one canvas behind the page, with the page's five parts scrolling over it as captions beside the scene (each with its card: the puzzle, the chat, the chart, the form), Cajal's labels over the forest (layers numbered down the left, cells named down the right with dotted leaders to cells in view), and the plate's folded legend at the end of the forest. Then the way on (the `#journey` spacer): up into the dark of the roof, along the optic nerve in a quick blur, through the white matter into the visual cortex as a birch wood in snow, tracked sideways through V1, V2 and V4 under the page's second half (each part's place in it is set on the page, `data-u` and `data-at`), to a capillary at rest, with the legends of Plates II and III at the very bottom. Captions marked `data-kz` arrive as Kanizsa squares (boundaries completing inward, then the paper filling in outward); in a pause after "The science" (`#resonance`), Plate III plays out adaptive resonance in V4's wood: what the eye brings rises, a wrong expectation is reset, the right one resonates, and only then is anything learned
  - `?p=0.66` holds the camera at a point of the scroll (0 to 1: the eye to the river; 1 to 2: the way on and the cortex), `?px=&py=` holds the pointer (-1..1), `?flat` flattens the layers, `?bare` hides the page over the forest, `?debug` shows timings and the drawing resolution, `?scale=0.6` fixes the resolution inside the eye (it adapts to the device otherwise), `?skip=slices,planes,veil,rays,river,trunks,boat,plate,snow` leaves parts out
  - in the console: `__dive.bench(p)` times a frame at a point, `__dive.memory()` and `__dive.steps()` show what the painting holds (forest, way, cortex) and how long its steps take, `__dive.readyAll()` says when everything is painted, `__dive.seek(p, px, py)` moves the camera, `__dive.pause()` and `__dive.frameAt(p, px, py, ms, flat)` draw frames on a fixed clock, for recording
- `public/auge/`: Diana's interactive eye and vision explainer
- `public/imprint.html`: imprint & privacy (placeholders marked in pink, still to fill in)
- `public/assets/brand/`: `logo.svg`, `sehn-magic-eye.png` (generated with `python tools/make_stereo.py public/assets/brand/sehn-magic-eye.png`)
- `public/assets/fonts/`: the fonts, served from the site itself (Fraunces, IBM Plex Sans, Old Standard TT; see its README)
- `public/assets/photos/`: founder photos, cropped to 300×300 for the 150px circles
- `public/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `og-image.png`
- `assets-source/`: the full asset library from the deck. **Not deployed**, because it contains images with unclear licenses (see its README)
- `tools/og.html`: source of the Open Graph image (screenshot at 1200×630)
- `lab/`: experiments, not deployed. `lab/dive/index.html` is a working copy of the page (loading `public/dive.js`, `styles.css` and `main.js`) whose API key form never sends anything; `lab/dive/keyframes/` holds the keyframe sheets (the dive, and the cortex beyond it).
- `lab/type/`: type specimen: the current fonts (A), Fraunces sharpened with Old Standard TT for every label (B, the chosen direction), and Old Standard TT throughout (C), on the faces, on real sections, and on a forest frame labelled like a Cajal plate (`?set=a|b|c`)
- `tools/make_keyframe_template.py`: writes the blank keyframe sheet `lab/dive/keyframes/keyframe-sheet.ora` (layered, opens in Krita) and a PNG preview
- `tools/make_cortex_sheet.py`: writes `lab/dive/keyframes/cortex-sheet.ora`, the cortex beats (nerve, chiasm, LGN, V1, V2, V4) with draft sketches and notes, to paint over (run it from `tools/`)
- `tools/artcraft.sh`: starts PhotoCraft, VectorCraft, DesignCraft and EffectCraft with their control servers, for the MCP bridges in `.mcp.json` (`stop` and `status` too)
- `screenshots/`: desktop and phone previews (of the first version)
- `archive/v1-deck-style/`: the first, slide-like version of the page, kept for comparison

## Open TODOs
- Fill in Mindsprings LLC's legal details in `imprint.html`.
