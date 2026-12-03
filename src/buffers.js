import { el, toast } from './editor.js'
import { markActive, toggleTree } from './tree.js'
import { attachLightbox } from './lightbox.js'
import { mountScores, unmountScores } from './score.js'

const buffers = []
let current = null
let overflow = []

export function initBuffers() {
  const initial = capture(document, location.pathname)
  if (initial.found) {
    buffers.push(initial)
    current = initial.url
  }
  attachLightbox(el.output)
  mountScores(el.output)
  renderTabs()
  document.addEventListener('click', followInternalLink)
  window.addEventListener('popstate', () => open(location.pathname, { push: false }))
  el.tabOverflow.addEventListener('click', toggleOverflowMenu)
  window.addEventListener('resize', () => requestAnimationFrame(fitTabs))
}

export async function open(url, { push = true } = {}) {
  try {
    const buffer = buffers.find((b) => b.url === url) ?? (await load(url))
    if (!buffer) return
    if (buffer.found && !buffers.includes(buffer)) buffers.push(buffer)
    show(buffer)
    if (push && location.pathname !== buffer.url) history.pushState(null, '', buffer.url)
  } catch (error) {
    console.error(error)
    toast(`Could not open ${url}: ${error.message}`, 'error')
  }
}

export function print(html) {
  current = null
  setOutput(html)
  el.statusFile.textContent = '[cmd out]'
  el.scroll.scrollTop = 0
  markActive(null)
  renderTabs()
}

export function closeBuffer(url = current) {
  const index = buffers.findIndex((b) => b.url === url)
  if (index === -1) return
  buffers.splice(index, 1)
  if (url !== current) return renderTabs()
  const fallback = buffers.at(-1)
  if (fallback) return open(fallback.url)
  current = null
  setOutput('')
  el.statusFile.textContent = '[No Name]'
  markActive(null)
  renderTabs()
}

async function load(url) {
  const response = await fetch(url, { headers: { Accept: 'text/html' } })
  const doc = new DOMParser().parseFromString(await response.text(), 'text/html')
  if (!doc.getElementById('markdown-output')) {
    location.assign(url)
    return null
  }
  return capture(doc, new URL(response.url).pathname)
}

function capture(doc, url) {
  return {
    url,
    found: !doc.querySelector('meta[name="robots"][content="noindex"]'),
    title: doc.title,
    label: doc.getElementById('status-filename').textContent.trim(),
    html: doc.getElementById('markdown-output').innerHTML,
  }
}

function show(buffer) {
  current = buffer.found ? buffer.url : null
  setOutput(buffer.html)
  document.title = buffer.title
  el.statusFile.textContent = buffer.label
  el.scroll.scrollTop = 0
  attachLightbox(el.output)
  mountScores(el.output)
  markActive(buffer.url)
  renderTabs()
  if (window.innerWidth < 768) toggleTree(false)
}

function setOutput(html) {
  unmountScores()
  el.output.innerHTML = html
}

function followInternalLink(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const link = event.target.closest('a[href]')
  if (!link || link.target || link.hasAttribute('download')) return
  const url = new URL(link.href)
  const isPage = url.origin === location.origin && url.pathname.endsWith('/') && !url.search && !url.hash
  if (!isPage) return
  event.preventDefault()
  open(url.pathname)
}

function tabLabel(buffer) {
  return buffer.label.endsWith('/') ? buffer.label : buffer.label.split('/').at(-1)
}

function tabIcon(buffer) {
  if (buffer.label.endsWith('/')) return 'fas fa-folder-open'
  return /\.(gp|gp3|gp4|gp5|gpx)$/i.test(buffer.label) ? 'fas fa-guitar' : 'fas fa-file-code'
}

function renderTabs() {
  el.tabs.replaceChildren(...buffers.map((buffer) => {
    const tab = document.createElement('div')
    tab.className = `tab${buffer.url === current ? ' active' : ''}`
    tab.title = buffer.label
    tab.innerHTML = `<i class="${tabIcon(buffer)}"></i>`
    tab.append(` ${tabLabel(buffer)}`, closeButton(buffer.url))
    tab.addEventListener('click', () => open(buffer.url))
    return tab
  }))
  requestAnimationFrame(fitTabs)
}

function closeButton(url) {
  const button = document.createElement('span')
  button.className = 'tab-close'
  button.textContent = '×'
  button.addEventListener('click', (event) => {
    event.stopPropagation()
    closeBuffer(url)
  })
  return button
}

function fitTabs() {
  const tabs = [...el.tabs.querySelectorAll('.tab')]
  tabs.forEach((tab) => (tab.style.display = ''))
  el.tabOverflow.classList.remove('visible')
  overflow = []
  if (el.tabs.scrollWidth <= el.tabs.clientWidth) {
    document.getElementById('tab-overflow-menu')?.remove()
    return
  }
  el.tabOverflow.classList.add('visible')
  for (let i = tabs.length - 1; i >= 1; i--) {
    tabs[i].style.display = 'none'
    overflow.unshift(buffers[i])
    if (el.tabs.scrollWidth <= el.tabs.clientWidth) break
  }
  el.tabOverflow.textContent = `+${overflow.length}`
}

function toggleOverflowMenu() {
  let menu = document.getElementById('tab-overflow-menu')
  if (menu) return menu.remove()
  if (overflow.length === 0) return

  const rect = el.tabOverflow.getBoundingClientRect()
  menu = document.createElement('div')
  menu.id = 'tab-overflow-menu'
  menu.className = 'tab-overflow-menu'
  menu.style.top = `${rect.bottom}px`
  menu.style.right = `${window.innerWidth - rect.right}px`
  for (const buffer of overflow) {
    const item = document.createElement('div')
    item.className = `tab-overflow-item${buffer.url === current ? ' active' : ''}`
    item.innerHTML = `<i class="${tabIcon(buffer)}"></i>`
    const label = document.createElement('span')
    label.textContent = buffer.label
    item.append(label, closeButton(buffer.url))
    item.addEventListener('click', () => {
      menu.remove()
      open(buffer.url)
    })
    menu.append(item)
  }
  document.body.append(menu)

  const dismiss = (event) => {
    if (menu.contains(event.target) || event.target === el.tabOverflow) return
    menu.remove()
    document.removeEventListener('click', dismiss)
  }
  setTimeout(() => document.addEventListener('click', dismiss), 0)
}
