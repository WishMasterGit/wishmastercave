import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { Marked } from 'marked'
import { createCssVariablesTheme, createHighlighter } from 'shiki'
import { SCORE_FILE, readScore } from './score.js'

const LANGUAGES = [
  'shellscript', 'powershell', 'json', 'yaml', 'toml', 'ini', 'xml', 'html', 'css',
  'javascript', 'typescript', 'python', 'fsharp', 'csharp', 'haxe', 'sql', 'dockerfile', 'markdown',
]
const PLAIN_LANGUAGES = new Set(['text', 'txt', 'plain', 'url'])
const codeTheme = createCssVariablesTheme({ name: 'nvim', variablePrefix: '--shiki-', fontStyle: true })
let highlighterPromise

export async function loadContent(contentDir, { warn = console.warn } = {}) {
  const files = await listFiles(contentDir)
  const markdown = createMarkdown(await loadHighlighter(), warn)
  const notes = files.filter(isMarkdown).map(async (file) => buildPage(file, await readFile(path.join(contentDir, file), 'utf8'), markdown))
  const scores = files.filter(isScore).map(async (file) => buildScorePage(file, readScore(file, await readFile(path.join(contentDir, file)))))
  const pages = await Promise.all([...notes, ...scores])
  pages.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.file.localeCompare(b.file))
  return { pages, assets: files.filter((file) => !isMarkdown(file)) }
}

export function parseFrontmatter(source, file) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(source)
  if (!match) throw new Error(`${file}: missing frontmatter block`)
  const fields = {}
  let listKey = null
  for (const line of match[1].split(/\r?\n/)) {
    const item = /^\s+-\s+(.*)$/.exec(line)
    if (item && listKey) {
      fields[listKey].push(unquote(item[1]))
      continue
    }
    const pair = /^([A-Za-z_][\w-]*):\s*(.*?)\s*$/.exec(line)
    if (!pair) continue
    const [, key, value] = pair
    listKey = value === '' ? key : null
    const inline = /^\[(.*)\]$/.exec(value)
    if (value === '') fields[key] = []
    else if (inline) fields[key] = inline[1].split(',').map(unquote).filter(Boolean)
    else fields[key] = unquote(value)
  }
  return { fields, body: source.slice(match[0].length) }
}

export function parseDate(value, file) {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/.exec(String(value ?? '').trim())
  const [year, month, day] = match ? match.slice(1).map(Number) : []
  const valid = match && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
  if (!valid) throw new Error(`${file}: date "${value}" is not YYYY-MM-DD [HH:MM[:SS]]`)
  return `${year}-${pad(month)}-${pad(day)}`
}

export function pageUrl(file) {
  return `/${file.replace(/\.md$/, '').replace(SCORE_FILE, '')}/`
}

export function stripHtml(html) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

function buildPage(file, source, markdown) {
  const { fields, body } = parseFrontmatter(source, file)
  if (typeof fields.title !== 'string' || !fields.title) throw new Error(`${file}: missing title`)
  const url = pageUrl(file)
  const html = renderIcons(markdown.render(body, { file, url }))
  const text = stripHtml(html)
  return {
    kind: 'note',
    file,
    url,
    title: fields.title,
    date: parseDate(fields.date, file),
    tags: [fields.tags ?? []].flat().filter(Boolean),
    folder: folderOf(file),
    html,
    text,
    words: text ? text.split(' ').length : 0,
    description: firstParagraph(html),
  }
}

function buildScorePage(file, score) {
  const title = score.title || path.posix.basename(file)
  const byline = [score.artist, score.album].filter(Boolean).join(' · ')
  const tracks = score.tracks.length ? ` Tracks: ${score.tracks.join(', ')}.` : ''
  return {
    kind: 'score',
    file,
    url: pageUrl(file),
    title,
    date: null,
    tags: [],
    folder: folderOf(file),
    byline,
    html: scoreEmbed(encodeURI(`/${file}`)),
    text: [title, score.subtitle, score.artist, score.album, score.music, score.words, score.tab, ...score.tracks].filter(Boolean).join(' '),
    words: 0,
    description: `Guitar Pro score${score.artist ? ` by ${score.artist}` : ''}.${tracks}`,
  }
}

function scoreEmbed(href) {
  const src = escapeAttr(href)
  const name = escapeHtml(decodeURIComponent(path.posix.basename(href)))
  return `<div class="score" data-src="${src}"><p class="score-status"><a href="${src}" download><i class="fas fa-download"></i> ${name}</a></p></div>`
}

function createMarkdown(highlighter, warn) {
  let current
  const loaded = new Set(highlighter.getLoadedLanguages())
  const marked = new Marked({
    gfm: true,
    renderer: {
      code({ text, lang }) {
        const requested = (lang ?? '').trim().split(/\s+/)[0].toLowerCase()
        const language = loaded.has(requested) ? requested : 'text'
        if (requested && language === 'text' && !PLAIN_LANGUAGES.has(requested)) warn(`${current.file}: no highlighting for "${requested}"`)
        return highlighter.codeToHtml(text, { lang: language, theme: codeTheme.name })
      },
      link({ href, title, tokens }) {
        const target = resolveLink(href, current)
        const external = /^https?:\/\//i.test(target)
        const attrs = [`href="${escapeAttr(target)}"`]
        if (title) attrs.push(`title="${escapeAttr(title)}"`)
        if (external) attrs.push('target="_blank" rel="noopener noreferrer"')
        return `<a ${attrs.join(' ')}>${this.parser.parseInline(tokens)}</a>`
      },
      paragraph({ tokens }) {
        const html = this.parser.parseInline(tokens)
        const onlyScore = tokens.length === 1 && tokens[0].type === 'image' && SCORE_FILE.test(tokens[0].href)
        return onlyScore ? `${html}\n` : `<p>${html}</p>\n`
      },
      image({ href, title, text }) {
        if (SCORE_FILE.test(href)) return scoreEmbed(resolveLink(href, current))
        const attrs = [`src="${escapeAttr(resolveLink(href, current))}"`, `alt="${escapeAttr(text)}"`, 'loading="lazy"']
        if (title) attrs.push(`title="${escapeAttr(title)}"`)
        return `<img ${attrs.join(' ')}>`
      },
    },
  })
  return {
    render(body, page) {
      current = page
      return marked.parse(body, { async: false })
    },
  }
}

function resolveLink(href, { file, url }) {
  if (!href || /^([a-z][a-z\d+.-]*:|\/|#)/i.test(href)) return href
  const [target, hash = ''] = href.split('#')
  const markdownLink = target.endsWith('.md')
  const base = markdownLink ? `/${path.posix.dirname(file)}/` : url
  const resolved = new URL(target, `http://site${base}`).pathname
  const pathname = markdownLink ? `${resolved.slice(0, -'.md'.length)}/` : resolved
  return hash ? `${pathname}#${hash}` : pathname
}

function renderIcons(html) {
  return html
    .split(/(<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>)/i)
    .map((part, i) => (i % 2 ? part : part.replace(/:((?:fa[a-z]*|fa-[a-z0-9-]+)(?: fa-[a-z0-9-]+)+):/g, '<i class="$1"></i>')))
    .join('')
}

function firstParagraph(html) {
  const match = /<p>([\s\S]*?)<\/p>/.exec(html)
  const text = match ? stripHtml(match[1]) : ''
  return text.length > 160 ? `${text.slice(0, 157).trimEnd()}...` : text
}

async function listFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true })
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    .filter((file) => !file.split('/').some((part) => part.startsWith('.')))
    .sort()
}

function loadHighlighter() {
  highlighterPromise ??= createHighlighter({ themes: [codeTheme], langs: LANGUAGES })
  return highlighterPromise
}

function isMarkdown(file) {
  return file.endsWith('.md')
}

function isScore(file) {
  return SCORE_FILE.test(file)
}

function folderOf(file) {
  const folder = path.posix.dirname(file)
  return folder === '.' ? '' : folder
}

function unquote(value) {
  return value.trim().replace(/^(['"])(.*)\1$/, '$2')
}

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

function pad(n) {
  return String(n).padStart(2, '0')
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

const escapeAttr = escapeHtml
