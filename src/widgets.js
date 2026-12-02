import site from '../site.config.js'
import { executeCmd } from './commands.js'
import { el } from './editor.js'
import { openTelescope } from './telescope.js'
import { toggleTree } from './tree.js'

export function initWidgets() {
  initClock()
  initScrollPercent()
  initRepoLink()
  initMobileCommand()
  initMouseTrackBar()
  for (const id of ['telescope-widget', 'tree-search', 'mobile-search']) {
    document.getElementById(id).addEventListener('click', () => openTelescope())
  }
  document.getElementById('mobile-tree').addEventListener('click', () => toggleTree())
}

function initClock() {
  const clock = document.getElementById('clock-widget')
  const tick = () => (clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
  tick()
  setInterval(tick, 1000)
}

function initScrollPercent() {
  el.scroll.addEventListener('scroll', () => {
    const scrollable = el.scroll.scrollHeight - el.scroll.clientHeight
    el.statusPercent.textContent = scrollable > 0 && el.scroll.scrollTop > 0 ? `${Math.round((el.scroll.scrollTop / scrollable) * 100)}%` : 'TOP'
  }, { passive: true })
}

function initRepoLink() {
  const link = document.getElementById('git-branch')
  link.href = site.repo.url
  link.querySelector('span').textContent = site.repo.branch
}

function initMobileCommand() {
  const input = document.getElementById('mobile-cmd-input')
  const run = () => {
    if (!input.value.trim()) return
    executeCmd(input.value)
    input.value = ''
    input.blur()
    toggleTree(false)
  }
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') run()
  })
  document.getElementById('mobile-cmd-btn').addEventListener('click', (event) => {
    event.preventDefault()
    run()
  })
}

function initMouseTrackBar() {
  const statusLine = document.querySelector('.status-line')
  const bar = document.createElement('div')
  bar.id = 'mouse-track-bar'
  bar.className = 'mouse-track-bar'
  bar.innerHTML = '<span class="mouse-track-indicator"></span>'
  statusLine.before(bar)
  const indicator = bar.firstElementChild
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n))

  let current = bar.getBoundingClientRect().width / 2
  let target = current
  let velocity = 0
  let lastTouchAt = 0

  const follow = (clientX) => {
    const rect = bar.getBoundingClientRect()
    target = clamp(clientX - rect.left, 0, rect.width)
  }
  const pulse = () => {
    indicator.classList.remove('pulse')
    void indicator.offsetWidth
    indicator.classList.add('pulse')
  }

  window.addEventListener('mousemove', (event) => follow(event.clientX), { passive: true })
  window.addEventListener('mousedown', (event) => {
    if (Date.now() - lastTouchAt < 700) return
    follow(event.clientX)
    pulse()
  }, { passive: true })
  window.addEventListener('touchend', (event) => {
    const touch = event.changedTouches[0]
    if (!touch) return
    lastTouchAt = Date.now()
    follow(touch.clientX)
  }, { passive: true })
  window.addEventListener('resize', () => {
    const { width } = bar.getBoundingClientRect()
    target = clamp(target, 0, width)
    current = clamp(current, 0, width)
    velocity = 0
  })

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const tick = () => {
    velocity = (velocity + (target - current) * 0.045) * 0.72
    current += velocity
    indicator.style.left = `${Math.round(current)}px`
    requestAnimationFrame(tick)
  }
  tick()
}
