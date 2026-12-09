# Short prompt: put my existing character into my existing website

Fill in only the 3 lines marked ✏️, attach the character picture, and paste into Claude Code
(opened inside your website's project folder).

```text
Add an interactive 3D mascot hero to my existing website, using my existing character.

✏️ Character: <attached picture>  (extra expression pictures attached, if any)
✏️ Website: <this project folder | live URL>
✏️ Put it: <replace the current hero | new section on the home page | new page /mascot>

Rules:
- Do NOT invent a new look. First study my website and list what you found: colours,
  fonts, logo, spacing, buttons, tone of voice, menu, existing hero text. Use exactly
  those for the new hero, and reuse my existing header/footer and components.
- Keep my character exactly as it is (same colours, clothes, logo on clothes). Pull any
  accent colours from the character itself where my site has none.
- Write the hero text (headline, short line, speech-bubble lines) in my site's tone,
  from my site's real content. No made-up stats or reviews.
- Match my project's stack (plain HTML, React/Next.js, Vue, WordPress...) and code style.

Make the character alive (same as aira-lab):
- cut out the background, make an AI depth map, build a real 3D bust (.glb) from it,
  render with three.js kept in the project (no CDN);
- head follows the pointer, eyes follow and blink, body swivels a little when dragged;
- grab and pull the cheeks: skin stretches in 3D and wobbles back; each pull lowers a
  Patience meter and goes Calm → Wince → Worried → Surprised → Furious, with funny lines;
- clicks on face/hair/clothes give reactions; picture fallback if 3D can't run;
  works on phones; respects reduced motion.

Check your work: screenshot desktop + phone + a cheek pull + the Furious stage in a
headless browser, compare with my existing pages so it looks like it belongs, fix
anything off, then commit and tell me how to run it.
```

---

# Claude Code prompt: interactive 3D mascot hero

Copy everything inside the box into Claude Code. Fill in the lines marked ✏️; delete any
feature you don't want. Attach your files (character picture, sketch, reference video) in
the same message.

```text
Act as a senior creative developer + motion designer. Build an interactive 3D mascot
hero section for my website.

## My inputs  ✏️
- Brand / site name: <e.g. Aira Lab, aira-lab.in>
- What we do (one line): <e.g. we build interactive 3D websites>
- Mascot picture: <attached image, front-facing, plain background>  (or: "make one")
- Extra expression pictures (optional, same pose and framing): <wince / worried / surprised / furious>
- Layout sketch (optional): <attached photo>  – read it even if it is rotated or upside down
- Reference (optional): <attached screenshot or screen-recording of the effect I like>
- Colours: <e.g. dark #15171a background, mint #9fe3c6, orange #ff5a2c accent>
- Fonts: <e.g. Archivo Black for headings, Inter for text>
- Words on the page: <headline, tagline, menu items, keyword list, stats, button text>
- Where it will live: <plain HTML files | React/Next.js component | WordPress embed>

## What to build
1. Page layout: logo + menu + search at the top, a giant brand word behind the mascot,
   the mascot centred on a coloured circle, text and keyword list on the left, stats
   and a small email form on the right, a scrolling text band at the bottom.
   Responsive: stack cleanly on phones, nothing overlaps on short laptop screens.
2. Turn my picture into a real 3D bust:
   - cut the character out of its background (rembg with the birefnet-portrait model),
   - make a depth map (Depth Anything V2 ONNX, downloaded from GitHub releases),
   - build a closed 3D mesh from picture + depth (rounded volume, front + back sealed at
     the outline) and export it as a .glb, plus a geometry-only web version.
   Save these steps as re-runnable scripts in a tools/ folder.
3. Render it with three.js (copy three.js into a local vendor/ folder, no CDN), using
   custom shaders so that:
   - the head turns on the neck toward the pointer; the body swivels when dragged
     (limit about 35° so the flat sides never show) and springs back,
   - the eyes follow the pointer, blink on their own and wink on some clicks,
   - grabbing the face and dragging pulls the skin out in 3D like jelly and wobbles
     back on release (cheeks especially; two fingers on phones),
   - every pull lowers a "Patience" meter and moves the mascot through expression
     stages: Calm → Wince → Worried → Surprised → Furious (red face, angry brows,
     gritted teeth, 💢, shaking), each with its own speech-bubble line, a "Model sheet:
     <stage>" label and a "Pulls by you" counter; patience recovers when left alone,
   - if expression pictures exist in assets/expressions/<stage>.webp, swap to them;
     otherwise fake each face by warping the main picture in the shader,
   - clicking different parts (nose, eyes, smile, hair, badge, clothes) gives different
     lines and reactions; hovering each keyword triggers a mood (zoom, bounce, think,
     colour cycle, spotlight, glitch),
   - light follows the cursor; gentle breathing and idle look-around; respects
     prefers-reduced-motion.
4. Robustness: show the plain picture while the 3D loads and keep it if WebGL is not
   available; load images/models with fetch + blob URLs; never fetch data: URLs.

## How to work
- Before coding, tell me how you read my sketch and reference in a short list.
- Measure the exact pixel positions of eyes, brows, mouth, cheeks and nose in my
  picture (crop and grid it) and put them as constants at the top of the JS file.
- After each big step, open the page in headless Chromium (Playwright), screenshot
  desktop + phone + the interactions (pull, each stage, swivel), look at them, and fix
  what looks wrong before telling me it's done.
- Put everything in its own folder with a README: how to run it, how to swap the
  picture, which constants to adjust.
- Be honest about limits (e.g. one front picture can't make a true 360° model) and
  tell me what extra art would make it better.
- Commit and push when each working stage is done.
```

## Quick adjust prompts (send after the first build)

- "Make the pull softer / stronger: change the pull radius and the max pull distance."
- "He gets angry too fast. Make it take 6 pulls instead of 4."
- "Add a new stage called <name> between Worried and Surprised, with the line '<text>'."
- "Replace the main picture with the attached one and re-run the tools so everything matches."
- "Here are 4 expression pictures (wince, worried, surprised, furious). Cut them out and plug them in."
- "Change the colours to <…> and the fonts to <…>."
- "Turn this into a React component I can drop into my Next.js site."
- "Use this .glb from Meshy/Tripo/Hunyuan3D instead and keep all the interactions."
- "Reduce the page weight for phones (smaller model, compressed images)."

## Tips for the mascot picture (any AI image tool)

```text
3D animated-film style character render, <describe your mascot>, head and shoulders,
facing the camera, soft studio lighting, plain solid black background, high detail
```

For expressions, keep the same picture as a reference and change only the face:
"same character, same pose and framing, <winking in pain | nervous | shocked with huge
eyes and O mouth | furious, red face, brows down, gritted teeth>".
