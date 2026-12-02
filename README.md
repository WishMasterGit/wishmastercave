# wishmastercave.com

A Neovim-styled static site. Every markdown file under `content/` becomes a page at the matching URL, so `content/DIY/mini_water_fountain.md` is served at `/DIY/mini_water_fountain/`.

## Writing

Add a `.md` file anywhere under `content/`, with frontmatter:

```markdown
---
title: Mini water fountain
date: 2020-06-11 14:00:00
tags: [diy, kids]
---

Text...

![pump](IMG_2423.JPEG)
```

- `title` and `date` (`YYYY-MM-DD`, optional time) are required; the build fails with the file name if either is missing or invalid.
- `tags` is optional: one value or a list.
- Images and other files go in a folder named after the post (`content/DIY/mini_water_fountain/`). Reference them by bare file name.
- Link to another note by its relative `.md` path, e.g. `[docker](../docker.md)`.
- Folders become sections in the file tree and get their own index page.
- Font Awesome icons work inline: `:fab fa-github:`.

## Commands

```bash
npm install
npm run dev       # live preview at http://localhost:5173, reloads on content changes
npm run build     # static site in dist/
npm run preview   # serve dist/
npm test
```

## Layout

| Path | What it is |
|------|------------|
| `content/` | Notes and their images |
| `public/` | Files copied as-is (`/assets/…`, favicons) |
| `site.config.js` | Title, links, start screen, themes |
| `index.html` | Page shell, filled in for every page at build time |
| `build/` | Vite plugin: markdown rendering, page generation, legacy redirects |
| `src/` | Browser code: buffers, file tree, Telescope, `:` commands, DuckDB console |

Old Hexo URLs (`/2020/06/11/DIY/mini_water_fountain/`) redirect via `build/legacy-redirects.json`. Renaming a note that appears there fails the build until the map is updated.

## Deploying

`deploy/deploy.sh [git-ref]` builds a commit in a sandbox and publishes it to `/srv/wishmastercave`.
`deploy/install.sh` is the one-time root setup for the local web service.

## Credits

The UI started as a copy of [neovim-web](https://github.com/vojay-dev/neovim-web) by Volker Janz (MIT, see `LICENSES/neovim-web.txt`) and has since diverged.
