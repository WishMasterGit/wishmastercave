import site from '../site.config.js'
import { open } from './buffers.js'
import { commands, executeCmd } from './commands.js'
import { escapeHtml, loadManifest, setMode, state, toast } from './editor.js'

const MIN_CONTENT_QUERY = 3
let session = null

export async function openTelescope() {
  if (state.mode === 'TELESCOPE' || state.mode === 'ALPHA') return
  setMode('TELESCOPE')
  const pages = await loadManifest().catch((error) => {
    toast(`Search index unavailable: ${error.message}`, 'error')
    return []
  })
  if (state.mode !== 'TELESCOPE') return

  const items = [...pageItems(pages), ...commandItems(), ...linkItems()]
  const overlay = overlayElement()
  overlay.innerHTML = `<div class="telescope-panel">
    <div class="telescope-header">
      <span class="telescope-icon"><i class="fas fa-search"></i> Telescope</span>
      <input type="text" class="telescope-input" placeholder="Search notes, commands, links..." autocomplete="off" spellcheck="false" aria-label="Search">
    </div>
    <div class="telescope-results"></div>
  </div>`
  const input = overlay.querySelector('.telescope-input')
  const results = overlay.querySelector('.telescope-results')

  session = { items, pages, input, results, filtered: items, selected: 0 }
  input.addEventListener('input', () => {
    session.filtered = search(session, input.value)
    session.selected = 0
    render()
  })

  overlay.style.display = 'flex'
  requestAnimationFrame(() => overlay.classList.add('active'))
  render()
  setTimeout(() => input.focus(), 50)
}

export function closeTelescope() {
  const overlay = document.getElementById('telescope-overlay')
  if (!overlay) return
  overlay.classList.remove('active')
  setTimeout(() => (overlay.style.display = 'none'), 200)
  session = null
  setMode('NORMAL')
}

export function moveSelection(delta) {
  if (!session?.filtered.length) return
  session.selected = Math.max(0, Math.min(session.filtered.length - 1, session.selected + delta))
  render()
}

export function chooseSelection() {
  const item = session?.filtered[session.selected]
  if (!item) return
  closeTelescope()
  item.action()
}

function pageItems(pages) {
  return pages.map((page) => ({
    section: 'Notes',
    label: page.title,
    desc: page.file,
    icon: page.kind === 'score' ? 'fas fa-guitar' : 'fab fa-markdown',
    color: 'var(--green)',
    searchText: `${page.title} ${page.file} ${page.tags.join(' ')}`.toLowerCase(),
    url: page.url,
    action: () => open(page.url),
  }))
}

function commandItems() {
  return Object.entries(commands).map(([name, command]) => ({
    section: 'Commands',
    label: `:${name}`,
    desc: command.desc,
    icon: 'fas fa-terminal',
    color: 'var(--cyan)',
    searchText: `${name} ${command.desc}`.toLowerCase(),
    action: () => executeCmd(`:${name}`),
  }))
}

function linkItems() {
  return site.links.map((link) => ({
    section: 'Links',
    label: link.label,
    desc: link.url,
    icon: link.icon,
    color: 'var(--purple)',
    searchText: `${link.label} ${link.url}`.toLowerCase(),
    action: () => window.open(link.url, '_blank', 'noopener'),
  }))
}

function search({ items, pages }, rawQuery) {
  const query = rawQuery.toLowerCase().trim()
  if (!query) return items
  const matched = items
    .filter((item) => fuzzyMatch(query, item.searchText))
    .map((item) => ({ item, exact: item.searchText.includes(query) }))
    .sort((a, b) => sectionOrder(a.item) - sectionOrder(b.item) || b.exact - a.exact)
    .map(({ item }) => item)
  if (query.length < MIN_CONTENT_QUERY) return matched

  const seen = new Set(matched.map((item) => item.url).filter(Boolean))
  const contentMatches = pages
    .filter((page) => !seen.has(page.url))
    .map((page) => ({ page, at: page.text.toLowerCase().indexOf(query) }))
    .filter(({ at }) => at !== -1)
    .map(({ page, at }) => ({
      section: 'Content',
      label: page.title,
      desc: `…${page.text.slice(Math.max(0, at - 20), at + query.length + 40)}…`,
      icon: 'fas fa-align-left',
      color: 'var(--yellow)',
      searchText: '',
      url: page.url,
      action: () => open(page.url),
    }))
  return [...matched, ...contentMatches]
}

function sectionOrder(item) {
  return ['Notes', 'Commands', 'Links'].indexOf(item.section)
}

function fuzzyMatch(query, text) {
  let qi = 0
  for (let ti = 0; ti < text.length && qi < query.length; ti++) {
    if (text[ti] === query[qi]) qi++
  }
  return qi === query.length
}

function highlight(text, rawQuery) {
  const query = rawQuery.toLowerCase().trim()
  let qi = 0
  return [...text].map((char) => {
    const hit = qi < query.length && char.toLowerCase() === query[qi]
    if (hit) qi++
    return hit ? `<span class="telescope-match">${escapeHtml(char)}</span>` : escapeHtml(char)
  }).join('')
}

function render() {
  const { filtered, selected, input, results } = session
  if (filtered.length === 0) {
    results.innerHTML = '<div class="telescope-empty">No results found</div>'
    return
  }
  let section = ''
  const rows = []
  filtered.forEach((item, i) => {
    if (item.section !== section) {
      section = item.section
      const heading = document.createElement('div')
      heading.className = 'telescope-section'
      heading.textContent = section
      rows.push(heading)
    }
    const row = document.createElement('div')
    row.className = `telescope-row${i === selected ? ' selected' : ''}`
    const desc = item.desc ? `<span class="telescope-desc">${escapeHtml(item.desc)}</span>` : ''
    row.innerHTML = `<i class="${item.icon}" style="color: ${item.color}; width: 18px; text-align: center;"></i>
      <span class="telescope-label">${item.searchText ? highlight(item.label, input.value) : escapeHtml(item.label)}</span>${desc}`
    row.addEventListener('click', (event) => {
      event.stopPropagation()
      closeTelescope()
      item.action()
    })
    rows.push(row)
  })
  results.replaceChildren(...rows)
  results.querySelector('.telescope-row.selected')?.scrollIntoView({ block: 'nearest' })
}

function overlayElement() {
  let overlay = document.getElementById('telescope-overlay')
  if (!overlay) {
    overlay = document.createElement('div')
    overlay.id = 'telescope-overlay'
    overlay.className = 'telescope-overlay'
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) closeTelescope()
    })
    document.body.append(overlay)
  }
  return overlay
}
