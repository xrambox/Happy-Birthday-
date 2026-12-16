# A Sky for Bubu

An interactive birthday experience for Purva's 25th.

She lights 25 stars. Each one plays a note. The notes turn out to be *Happy Birthday*, which has exactly 25 notes. The stars become a heart, the sky sings the song back, stardust spells her name, the stars fall and become candles she blows out with her real breath, and then she opens your letter while the night turns to sunrise.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
```

To test on your phone over Wi-Fi **with the microphone** (browsers only allow the mic over HTTPS):

```bash
npm run dev:https    # open the "Network" URL on your phone, accept the certificate warning
```

## Languages

The site opens in **German**. The button at the top right switches to English and back, at any point, without losing her place. Her choice is remembered on her device. `?lang=en` or `?lang=de` in the link forces a language.

## Change the words or photos

Everything personal is in **one file: [`src/content.ts`](src/content.ts)**. You never need to touch the logic.

Every line of text exists twice, once under `de` and once under `en`. If you change one, change the other.

| What | Where in `content.ts` |
| --- | --- |
| Your letter | `letter.paragraphs` (in `de` and in `en`) |
| The 25 star notes | `content.stars`: odd stars have a photo and your words, even stars have a love quote |
| Photos | files in `public/photos/` (`01.jpg` to `13.jpg`), set per star with `photo: 'photos/01.jpg'` |
| The words the stardust forms | `reveal.words` |
| A song for the letter (optional) | put an mp3 in `public/music/`, set `music.letterTrack` |
| Lock it until her birthday (optional) | `opensAt`, e.g. `'2027-03-14T00:00:00+01:00'` |

The 13 photos were picked at random from the `Images` folder. To swap one, replace the file in `public/photos/` with another photo under the same name.

The link preview text (what WhatsApp shows) is in [`index.html`](index.html): the `<title>` and `og:` tags.

### Shortcuts while editing

| URL | Effect |
| --- | --- |
| `?act=stars` / `reveal` / `explore` / `cake` / `letter` / `final` | jump straight to that part |
| `?fast=4` | play all animation 4× faster |
| `?lang=en` | open in English |
| `?key=ankit` | bypass the birthday lock (change `previewKey` in `content.ts`) |

Example: `http://localhost:5173/?act=cake`

## Share it as one link

```bash
npm run build        # creates the dist/ folder
```

`dist/` is a plain static site. Any of these gives you an HTTPS link in about a minute:

- **Netlify Drop**: drag the `dist` folder onto <https://app.netlify.com/drop>
- **Vercel**: `npx vercel dist --prod`
- **Cloudflare Pages**: `npx wrangler pages deploy dist`
- **GitHub Pages**: push `dist` to a `gh-pages` branch (the build uses relative paths, so sub-folders work)

It must be served over **HTTPS** for the microphone to work. All of the above are.

## Before you send it

1. Read the German and English text in `src/content.ts` once and change anything that does not sound like you, then run `npm run build && npm run preview`.
2. Open the deployed link **on a real phone** and go through it once, start to finish, with sound on.
3. Try blowing out the candles on her kind of phone if you can (iPhone Safari and Android Chrome handle the mic differently). If the mic is refused or does not react, swiping across the flames always works.
4. If you set `opensAt`, check the countdown shows, and that `?key=…` gets you past it.

## How it is built

| File | Job |
| --- | --- |
| `src/content.ts` | all words (German and English), photos, the letter, the language switch |
| `src/main.ts` | the story, act by act |
| `src/sky.ts` | WebGL sky (Three.js + custom shaders): stars, constellation, stardust words, fireworks, sunrise |
| `src/audio.ts` | Web Audio: music box, the song, ambient music, microphone blow detection |
| `src/cake.ts` | the cake and its 25 candles |
| `src/ui.ts` | captions, fades, the keepsake poster |
| `src/shapes.ts` | where the 25 stars sit |

Stack: Vite, TypeScript, Three.js, GSAP. All sound is generated in the browser, so there are no audio files unless you add a song.
