# Manga Recap

Turn a Kotatsu `.zip` or a Mihon / Komikku / SY / Yokai `.tachibk` backup into shareable recap cards.
Everything runs in the browser. The backup is never uploaded.

## Run it on your computer

```
npm install
npm run dev
```

## Put it online for free

Build the site first:

```
npm run build
```

This creates a `dist` folder. It is a plain static site, so any of these work:

**Netlify (easiest, no code upload):** go to https://app.netlify.com/drop and drag the `dist` folder onto the page.

**Cloudflare Pages or Vercel (from GitHub):**
1. Push this project to a GitHub repository.
2. Create a new project on Cloudflare Pages or Vercel and pick that repository.
3. Build command: `npm run build`. Output folder: `dist`.

## Tests

```
npm test
```
