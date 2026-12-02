import site from '../site.config.js'
import { open } from './buffers.js'
import { commands, executeCmd } from './commands.js'
import { escapeHtml, setMode, state } from './editor.js'
import { currentTheme, setTheme, THEMES } from './themes.js'
import { fileCount } from './tree.js'

const CANVAS_CSS_WIDTH = 660
const CANVAS_CSS_HEIGHT = 300
const SEEN_KEY = 'alpha-seen'
const angles = { A: 0, B: 0 }
const animations = { donut: donutFrame, starfield: starfieldFrame, cube: cubeFrame }
let frameId = null

export function showAlphaOnFirstVisit() {
  if (location.pathname !== '/' || sessionStorage.getItem(SEEN_KEY)) return
  showAlpha()
}

export function showAlpha() {
  sessionStorage.setItem(SEEN_KEY, '1')
  const dash = document.getElementById('alpha-dashboard') ?? createDashboard()
  dash.querySelectorAll('.alpha-theme-dot').forEach((dot) => dot.classList.toggle('active', dot.dataset.theme === currentTheme()))
  dash.style.display = 'flex'
  requestAnimationFrame(() => dash.classList.add('active'))
  if (!frameId) startAnimation(dash)
  setMode('ALPHA')
}

export function hideAlpha() {
  const dash = document.getElementById('alpha-dashboard')
  if (!dash) return
  dash.classList.remove('active')
  stopAnimation()
  setTimeout(() => (dash.style.display = 'none'), 300)
  setMode('NORMAL')
}

export function handleAlphaKey(event) {
  event.preventDefault()
  const key = event.key.toLowerCase()
  if (['shift', 'control', 'alt', 'meta'].includes(key)) return
  hideAlpha()
  if (key === ':') return setMode('COMMAND')
  const action = site.alpha.actions.find((a) => a.key === key)
  if (action) runAction(action.cmd)
}

function runAction(cmd) {
  if (cmd.startsWith(':')) executeCmd(cmd)
  else open(cmd)
}

function createDashboard() {
  const { title = site.title, titleAccent = '', subtitle = '', actions = [] } = site.alpha
  const dash = document.createElement('div')
  dash.id = 'alpha-dashboard'
  dash.className = 'alpha-dashboard'

  const logo = document.createElement('div')
  logo.className = 'alpha-logo'
  ;[...title, ...titleAccent].forEach((char, i) => {
    const span = document.createElement('span')
    span.textContent = char
    span.className = 'alpha-char'
    span.style.setProperty('--i', i)
    span.style.setProperty('--char-color', i >= title.length ? 'var(--comment)' : 'var(--blue)')
    logo.append(span)
  })
  const cursor = document.createElement('span')
  cursor.className = 'alpha-cursor'
  cursor.textContent = '_'
  cursor.style.setProperty('--i', title.length + titleAccent.length)
  logo.append(cursor)

  const tagline = document.createElement('div')
  tagline.className = 'alpha-subtitle'
  tagline.textContent = subtitle

  const buttons = document.createElement('div')
  buttons.className = 'alpha-buttons'
  actions.forEach((action, i) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'alpha-btn'
    button.style.setProperty('--i', i)
    button.innerHTML = `<span class="alpha-key">${escapeHtml(action.key)}</span> <i class="${escapeHtml(action.icon)}"></i> ${escapeHtml(action.label)}`
    button.addEventListener('click', () => {
      hideAlpha()
      runAction(action.cmd)
    })
    buttons.append(button)
  })

  const footer = document.createElement('div')
  footer.className = 'alpha-footer'
  footer.innerHTML = `<span>${escapeHtml(title + titleAccent)}</span> &nbsp; ${fileCount()} files &nbsp; ${Object.keys(commands).length} commands`

  const themes = document.createElement('div')
  themes.className = 'alpha-theme-switcher'
  for (const theme of THEMES) {
    const dot = document.createElement('span')
    dot.className = 'alpha-theme-dot'
    dot.dataset.theme = theme
    dot.title = theme
    dot.addEventListener('click', () => {
      setTheme(theme)
      themes.querySelectorAll('.alpha-theme-dot').forEach((d) => d.classList.toggle('active', d === dot))
    })
    themes.append(dot)
  }

  const content = document.createElement('div')
  content.className = 'alpha-content'
  content.append(logo, tagline, buttons, footer, themes)
  dash.append(content)
  dash.addEventListener('click', (event) => {
    if (event.target === dash && state.mode === 'ALPHA') hideAlpha()
  })
  document.body.append(dash)
  return dash
}

function startAnimation(container) {
  if (site.alpha.animation === false) return
  let canvas = container.querySelector('.alpha-donut-canvas')
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.className = 'alpha-donut-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    container.prepend(canvas)
  }
  const ctx = canvas.getContext('2d', { alpha: true })
  if (!ctx) return
  const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1))
  canvas.width = Math.floor(CANVAS_CSS_WIDTH * dpr)
  canvas.height = Math.floor(CANVAS_CSS_HEIGHT * dpr)

  const drawFrame = (animations[site.alpha.animation] ?? cubeFrame)(ctx, canvas, dpr)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  const loop = () => {
    drawFrame(getComputedStyle(document.documentElement).getPropertyValue('--line-nr').trim() || '#3b4261')
    frameId = reducedMotion ? null : requestAnimationFrame(loop)
  }
  loop()
}

function stopAnimation() {
  if (frameId) cancelAnimationFrame(frameId)
  frameId = null
}

function donutFrame(ctx, canvas) {
  const W = 72
  const H = 22
  const chars = ' .,-~:;=!*#$@'
  const cellW = canvas.width / W
  const cellH = canvas.height / H
  return (color) => {
    const buffer = new Array(W * H).fill(' ')
    const depth = new Array(W * H).fill(0)
    const sA = Math.sin(angles.A), cA = Math.cos(angles.A)
    const sB = Math.sin(angles.B), cB = Math.cos(angles.B)
    for (let j = 0; j < 6.28; j += 0.07) {
      const sj = Math.sin(j), cj = Math.cos(j)
      for (let i = 0; i < 6.28; i += 0.02) {
        const si = Math.sin(i), ci = Math.cos(i)
        const h = cj + 2
        const D = 1 / (si * h * sA + sj * cA + 5)
        const t = si * h * cA - sj * sA
        const x = Math.floor(W / 2 + 30 * D * (ci * h * cB - t * sB))
        const y = Math.floor(H / 2 + 15 * D * (ci * h * sB + t * cB))
        const o = x + W * y
        const N = Math.floor(8 * ((sj * sA - si * cj * cA) * cB - si * cj * sA - sj * cA - ci * cj * sB))
        if (y >= 0 && y < H && x >= 0 && x < W && D > depth[o]) {
          depth[o] = D
          buffer[o] = chars[Math.max(0, Math.min(chars.length - 1, N))]
        }
      }
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = color
    ctx.textBaseline = 'top'
    ctx.font = `${Math.floor(cellH * 0.95)}px "JetBrains Mono", monospace`
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const char = buffer[y * W + x]
        if (char !== ' ') ctx.fillText(char, x * cellW, y * cellH)
      }
    }
    angles.A += 0.02
    angles.B += 0.01
  }
}

function starfieldFrame(ctx, canvas, dpr) {
  const { width: W, height: H } = canvas
  const glyphs = '.+*'
  const randomStar = (z = Math.random() * 1000) => ({ x: (Math.random() - 0.5) * W * 2, y: (Math.random() - 0.5) * H * 2, z })
  const stars = Array.from({ length: 200 }, () => randomStar())
  return (color) => {
    ctx.clearRect(0, 0, W, H)
    ctx.font = `${14 * dpr}px "JetBrains Mono", monospace`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.fillStyle = color
    stars.forEach((star, i) => {
      star.z -= 2
      if (star.z <= 0) stars[i] = star = randomStar(1000)
      const sx = W / 2 + (star.x / star.z) * 200
      const sy = H / 2 + (star.y / star.z) * 200
      if (sx < 0 || sx >= W || sy < 0 || sy >= H) return
      const brightness = 1 - star.z / 1000
      ctx.globalAlpha = brightness * 0.8
      ctx.fillText(glyphs[Math.min(glyphs.length - 1, Math.floor(brightness * glyphs.length))], sx, sy)
    })
    ctx.globalAlpha = 1
  }
}

function cubeFrame(ctx, canvas, dpr) {
  const { width: W, height: H } = canvas
  const size = Math.min(W, H) * 0.28
  const fontSize = 10 * dpr
  const vertices = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]
  const project = ([x, y, z]) => {
    const sA = Math.sin(angles.A), cA = Math.cos(angles.A), sB = Math.sin(angles.B), cB = Math.cos(angles.B)
    const y1 = y * cA - z * sA
    const z1 = y * sA + z * cA
    const x1 = x * cB - z1 * sB
    const z2 = x * sB + z1 * cB
    const scale = 3 / (3 + z2)
    return [W / 2 + x1 * size * scale, H / 2 + y1 * size * scale]
  }
  return (color) => {
    ctx.clearRect(0, 0, W, H)
    ctx.font = `${fontSize}px "JetBrains Mono", monospace`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.fillStyle = color
    for (const [a, b] of edges) {
      const [x1, y1] = project(vertices[a])
      const [x2, y2] = project(vertices[b])
      const steps = Math.floor(Math.hypot(x2 - x1, y2 - y1) / (fontSize * 0.6))
      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 0 : i / steps
        ctx.fillText('.', x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)
      }
    }
    for (const vertex of vertices) ctx.fillText('+', ...project(vertex))
    angles.A += 0.015
    angles.B += 0.01
  }
}
