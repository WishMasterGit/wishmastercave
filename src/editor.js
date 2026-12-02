export const el = {
  output: document.getElementById('markdown-output'),
  scroll: document.getElementById('scroll-container'),
  tabs: document.getElementById('tab-container'),
  tabOverflow: document.getElementById('tab-overflow-btn'),
  cmdInput: document.getElementById('cmd-input'),
  cmdDisplay: document.getElementById('cmd-display'),
  modeSegment: document.getElementById('mode-segment'),
  tree: document.getElementById('nvim-tree'),
  fileList: document.getElementById('file-list-container'),
  statusFile: document.getElementById('status-filename'),
  statusPercent: document.getElementById('status-percent'),
}

export const state = { mode: 'NORMAL' }

export function setMode(mode) {
  state.mode = mode
  el.modeSegment.textContent = mode
  el.modeSegment.className = `segment mode-${mode.toLowerCase()}`
  const commandLine = mode === 'COMMAND'
  el.cmdDisplay.style.display = commandLine ? 'none' : 'block'
  el.cmdInput.style.display = commandLine ? 'block' : 'none'
  if (commandLine) {
    el.cmdInput.value = ':'
    el.cmdInput.focus()
  } else if (mode === 'NORMAL') {
    el.scroll.focus({ preventScroll: true })
  }
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

export function toast(message, type = 'info') {
  let container = document.getElementById('toast-container')
  if (!container) {
    container = document.createElement('div')
    container.id = 'toast-container'
    document.body.append(container)
  }
  const icon = { error: 'exclamation-triangle', success: 'check-circle' }[type] ?? 'info-circle'
  const item = document.createElement('div')
  item.className = `toast ${type}`
  item.innerHTML = `<i class="fas fa-${icon}"></i> `
  item.append(message)
  container.append(item)
  setTimeout(() => {
    item.style.animation = 'fade-out 0.3s ease forwards'
    setTimeout(() => item.remove(), 600)
  }, 3000)
}

let manifestPromise

export function loadManifest() {
  manifestPromise ??= fetch('/manifest.json')
    .then((response) => {
      if (!response.ok) throw new Error(`manifest.json: HTTP ${response.status}`)
      return response.json()
    })
    .catch((error) => {
      manifestPromise = null
      throw error
    })
  return manifestPromise
}
