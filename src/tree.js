import { el } from './editor.js'

export function markActive(url) {
  for (const node of el.fileList.querySelectorAll('a.file-node')) {
    const active = node.getAttribute('href') === url
    node.classList.toggle('active', active)
    if (active) node.setAttribute('aria-current', 'page')
    else node.removeAttribute('aria-current')
  }
  if (!url) return
  for (const dir of el.fileList.querySelectorAll('details.tree-dir')) {
    if (url.startsWith(dir.dataset.url)) dir.open = true
  }
  el.fileList.querySelector('a.file-node.active')?.scrollIntoView({ block: 'nearest' })
}

export function fileCount() {
  return el.fileList.querySelectorAll('a.file-node').length
}

export function toggleTree(force) {
  const open = typeof force === 'boolean' ? force : !el.tree.classList.contains('open')
  el.tree.classList.toggle('open', open)
  let backdrop = document.getElementById('tree-backdrop')
  if (open && !backdrop) {
    backdrop = document.createElement('div')
    backdrop.id = 'tree-backdrop'
    backdrop.className = 'tree-backdrop'
    backdrop.addEventListener('click', () => toggleTree(false))
    document.querySelector('.app-container').append(backdrop)
  }
  if (backdrop) backdrop.style.display = open ? 'block' : 'none'
}
