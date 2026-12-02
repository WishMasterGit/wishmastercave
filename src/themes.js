import site from '../site.config.js'

export const THEMES = site.themes

export function currentTheme() {
  const saved = localStorage.getItem('theme')
  return THEMES.includes(saved) ? saved : THEMES[0]
}

export function setTheme(name) {
  const theme = THEMES.includes(name) ? name : THEMES[0]
  localStorage.setItem('theme', theme)
  if (theme === THEMES[0]) delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = theme
  const label = document.getElementById('theme-name')
  label.className = `theme-${theme}`
  return theme
}

export function nextTheme() {
  return setTheme(THEMES[(THEMES.indexOf(currentTheme()) + 1) % THEMES.length])
}

export function initThemes() {
  setTheme(currentTheme())
  document.getElementById('theme-switch').addEventListener('click', nextTheme)
}
