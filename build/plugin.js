import { readFile } from 'node:fs/promises'
import path from 'node:path'
import site from '../site.config.js'
import { loadContent } from './content.js'
import legacyRedirects from './legacy-redirects.json' with { type: 'json' }
import { fillTemplate, folderPaths, folderView, homeView, notFoundView, postView, redirectPage } from './render.js'

export default function sitePlugin({ contentDir = 'content' } = {}) {
  let root
  let contentRoot
  let sitePromise

  const loadSite = () => {
    sitePromise ??= loadContent(contentRoot).then((content) => ({ ...content, views: siteViews(content.pages) }))
    return sitePromise
  }

  return {
    name: 'wishmastercave-site',
    enforce: 'post',

    configResolved(config) {
      root = config.root
      contentRoot = path.resolve(root, contentDir)
    },

    configureServer(server) {
      const reload = (file) => {
        if (!file.startsWith(contentRoot + path.sep)) return
        sitePromise = null
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.add(contentRoot)
      server.watcher.on('add', reload).on('change', reload).on('unlink', reload)

      server.middlewares.use(async (req, res, next) => {
        try {
          const url = decodeURIComponent(new URL(req.url, 'http://dev').pathname)
          const { pages, assets, views } = await loadSite()
          if (url === '/manifest.json') return send(res, 200, 'application/json', manifest(pages))
          if (assets.includes(url.slice(1))) {
            req.url = `/@fs${path.join(contentRoot, url.slice(1))}`
            return next()
          }
          if (!url.endsWith('/') && views.has(`${url}/`)) {
            res.writeHead(301, { Location: `${url}/` })
            return res.end()
          }
          const isPagePath = !url.startsWith('/@') && !path.posix.extname(url)
          if (!isPagePath) return next()
          const view = views.get(url) ?? notFoundView(site, pages)
          const template = await server.transformIndexHtml(url, await readFile(path.join(root, 'index.html'), 'utf8'))
          send(res, views.has(url) ? 200 : 404, 'text/html', fillTemplate(template, view, site))
        } catch (error) {
          next(error)
        }
      })
    },

    generateBundle: {
      order: 'post',
      async handler(_, bundle) {
        const shell = bundle['index.html']
        if (shell?.type !== 'asset') this.error('Vite did not emit index.html')
        const template = String(shell.source)
        const { pages, assets, views } = await loadSite()

        for (const [url, view] of views) {
          const source = fillTemplate(template, view, site)
          if (url === '/') shell.source = source
          else this.emitFile({ type: 'asset', fileName: `${url.slice(1)}index.html`, source })
        }
        this.emitFile({ type: 'asset', fileName: '404.html', source: fillTemplate(template, notFoundView(site, pages), site) })
        this.emitFile({ type: 'asset', fileName: 'manifest.json', source: manifest(pages) })

        for (const asset of assets) {
          this.emitFile({ type: 'asset', fileName: asset, source: await readFile(path.join(contentRoot, asset)) })
        }

        for (const [from, to] of Object.entries(legacyRedirects)) {
          if (views.has(from)) this.error(`legacy URL ${from} is a live page again; drop it from build/legacy-redirects.json`)
          if (!views.has(to)) this.error(`legacy URL ${from} redirects to ${to}, which no longer exists; update build/legacy-redirects.json`)
          this.emitFile({ type: 'asset', fileName: `${from.slice(1)}index.html`, source: redirectPage(to, site) })
        }
      },
    },
  }
}

export function siteViews(pages) {
  const views = new Map([['/', homeView(site, pages)]])
  for (const folder of folderPaths(pages)) views.set(`/${folder}/`, folderView(folder, site, pages))
  const owners = new Map()
  for (const page of pages) {
    if (owners.has(page.url)) throw new Error(`${page.file}: ${page.url} is also the URL of ${owners.get(page.url)}; rename one of them`)
    owners.set(page.url, page.file)
    views.set(page.url, postView(page, site, pages))
  }
  return views
}

function manifest(pages) {
  return JSON.stringify(pages.map(({ kind, url, file, title, date, tags, folder, words, text }) => ({ kind, url, file, title, date, tags, folder, words, text })))
}

function send(res, status, type, body) {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8` })
  res.end(body)
}
