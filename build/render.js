import path from 'node:path'
import { escapeHtml } from './content.js'

const ICON_COLORS = ['var(--blue)', 'var(--purple)', 'var(--yellow)', 'var(--green)', 'var(--red)', 'var(--cyan)', 'var(--orange)', 'var(--magenta)']
const PLACEHOLDERS = ['head', 'tree', 'links', 'content', 'filename']
const KIND_ICONS = { note: 'fab fa-markdown', score: 'fas fa-guitar' }
const KIND_LABELS = { note: 'note', score: 'guitar pro' }

export function postView(page, site, pages) {
  return {
    title: `${page.title} · ${site.title}`,
    description: page.description || site.description,
    url: page.url,
    type: 'article',
    filename: page.file,
    tree: renderTree(pages, page.url),
    content: renderPost(page),
  }
}

export function homeView(site, pages) {
  const intro = `<p>${escapeHtml(site.description)}</p>
<p class="hint">Press <kbd>/</kbd> to search, <kbd>:</kbd> for commands, <kbd>:help</kbd> to see them all.</p>`
  return {
    title: site.title,
    description: site.description,
    url: '/',
    type: 'website',
    filename: '~/',
    tree: renderTree(pages, '/'),
    content: renderList(site.title, intro, pages, { showFolder: true }),
  }
}

export function folderView(folder, site, pages) {
  const url = `/${folder}/`
  const inside = pages.filter((page) => page.url.startsWith(url))
  return {
    title: `${folder}/ · ${site.title}`,
    description: `${inside.length} notes in ${folder}/`,
    url,
    type: 'website',
    filename: `${folder}/`,
    tree: renderTree(pages, url),
    content: renderList(`${folder}/`, '', inside, { showFolder: inside.some((page) => page.folder !== folder) }),
  }
}

export function notFoundView(site, pages) {
  return {
    title: `Not found · ${site.title}`,
    description: site.description,
    url: null,
    type: 'website',
    noindex: true,
    filename: '[No Name]',
    tree: renderTree(pages, null),
    content: `<h1>E212: Can't open file for reading</h1>
<p>Nothing lives at this path. Press <kbd>/</kbd> to search, or go back <a href="/">home</a>.</p>`,
  }
}

export function folderPaths(pages) {
  const folders = new Set()
  for (const { folder } of pages) {
    const parts = folder ? folder.split('/') : []
    parts.forEach((_, i) => folders.add(parts.slice(0, i + 1).join('/')))
  }
  return [...folders].sort()
}

export function fillTemplate(template, view, site) {
  const values = {
    head: renderHead(view, site),
    tree: view.tree,
    links: renderLinks(site.links),
    content: view.content,
    filename: escapeHtml(view.filename),
  }
  return PLACEHOLDERS.reduce((html, name) => {
    const marker = `<!--app:${name}-->`
    if (!html.includes(marker)) throw new Error(`index.html is missing ${marker}`)
    return html.replace(marker, () => values[name])
  }, template)
}

export function redirectPage(target, site) {
  const href = escapeHtml(target)
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Moved · ${escapeHtml(site.title)}</title>
<link rel="canonical" href="${escapeHtml(site.url)}${href}">
<meta http-equiv="refresh" content="0; url=${href}">
<meta name="robots" content="noindex">
<p>This page moved to <a href="${href}">${href}</a>.</p>
</html>
`
}

function renderHead(view, site) {
  const tags = [
    `<title>${escapeHtml(view.title)}</title>`,
    `<meta name="description" content="${escapeHtml(view.description)}">`,
    `<meta property="og:type" content="${view.type}">`,
    `<meta property="og:title" content="${escapeHtml(view.title)}">`,
    `<meta property="og:description" content="${escapeHtml(view.description)}">`,
  ]
  if (view.noindex) tags.push('<meta name="robots" content="noindex">')
  if (view.url) {
    const absolute = escapeHtml(`${site.url}${view.url}`)
    tags.push(`<link rel="canonical" href="${absolute}">`, `<meta property="og:url" content="${absolute}">`)
  }
  return tags.join('\n    ')
}

function renderPost(page) {
  const meta = [
    page.date && `<span><i class="far fa-calendar"></i> <time datetime="${page.date}">${page.date}</time></span>`,
    page.byline && `<span><i class="fas fa-user"></i> ${escapeHtml(page.byline)}</span>`,
    breadcrumb(page.file),
    ...page.tags.map((tag) => `<span class="page-tag">#${escapeHtml(tag)}</span>`),
  ]
  return `<h1>${escapeHtml(page.title)}</h1>
<p class="page-meta">${meta.filter(Boolean).join(' ')}</p>
${page.html}`
}

function renderList(heading, intro, pages, { showFolder }) {
  const items = pages.map((page) => {
    const folder = showFolder && page.folder ? ` <a class="post-folder" href="/${escapeHtml(page.folder)}/">${escapeHtml(page.folder)}/</a>` : ''
    const date = page.date ? `<time class="post-date" datetime="${page.date}">${page.date}</time>` : `<span class="post-date">${KIND_LABELS[page.kind]}</span>`
    return `<li>${date} <a href="${escapeHtml(page.url)}">${escapeHtml(page.title)}</a>${folder}</li>`
  })
  return `<h1>${escapeHtml(heading)}</h1>
${intro}
<ul class="post-list">
${items.join('\n')}
</ul>`
}

function breadcrumb(file) {
  const parts = file.split('/')
  const crumbs = parts.slice(0, -1).map((part, i) => {
    const url = `/${parts.slice(0, i + 1).join('/')}/`
    return `<a href="${escapeHtml(url)}">${escapeHtml(part)}</a>`
  })
  return `<span class="page-path"><a href="/">~</a>/${[...crumbs, escapeHtml(parts.at(-1))].join('/')}</span>`
}

function renderTree(pages, currentUrl) {
  return `<nav class="tree" aria-label="Files">${renderNode(buildTree(pages), currentUrl)}</nav>`
}

function buildTree(pages) {
  const root = { path: '', folders: new Map(), pages: [] }
  for (const page of pages) {
    let node = root
    for (const name of page.folder ? page.folder.split('/') : []) {
      const folderPath = node.path ? `${node.path}/${name}` : name
      if (!node.folders.has(name)) node.folders.set(name, { name, path: folderPath, folders: new Map(), pages: [] })
      node = node.folders.get(name)
    }
    node.pages.push(page)
  }
  return root
}

function renderNode(node, currentUrl) {
  const folders = [...node.folders.values()].sort((a, b) => byName(a.name, b.name)).map((folder) => {
    const url = `/${folder.path}/`
    const open = currentUrl?.startsWith(url) ? ' open' : ''
    return `<details class="tree-dir" data-url="${escapeHtml(url)}"${open}><summary class="file-node"><i class="fas fa-chevron-right tree-caret"></i><i class="fas fa-folder tree-folder"></i>${escapeHtml(folder.name)}</summary><div class="tree-children">${renderNode(folder, currentUrl)}</div></details>`
  })
  const files = [...node.pages].sort((a, b) => byName(path.posix.basename(a.file), path.posix.basename(b.file))).map((page) => {
    const current = page.url === currentUrl ? ' active" aria-current="page' : ''
    const name = path.posix.basename(page.file)
    return `<a class="file-node${current}" href="${escapeHtml(page.url)}" title="${escapeHtml(page.title)}"><i class="${KIND_ICONS[page.kind]}" style="color: ${iconColor(name)}"></i>${escapeHtml(name)}</a>`
  })
  return folders.join('') + files.join('')
}

function renderLinks(links) {
  return links
    .map((link) => `<a class="file-node" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer"><i class="${escapeHtml(link.icon)}"></i>${escapeHtml(link.label)}</a>`)
    .join('')
}

function iconColor(name) {
  const hash = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0)
  return ICON_COLORS[hash % ICON_COLORS.length]
}

function byName(a, b) {
  return a.localeCompare(b, undefined, { sensitivity: 'base' })
}
