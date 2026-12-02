import { handleAlphaKey } from './alpha.js'
import { executeCmd } from './commands.js'
import { el, setMode, state } from './editor.js'
import { chooseSelection, closeTelescope, moveSelection, openTelescope } from './telescope.js'

const SCROLL_STEP = 50
let awaitingSecondG = false

export function initKeys() {
  document.addEventListener('keydown', onKeyDown)
  el.cmdInput.addEventListener('input', () => {
    if (el.cmdInput.value === '') setMode('NORMAL')
  })
}

function onKeyDown(event) {
  if (state.mode === 'ALPHA') return handleAlphaKey(event)
  if (state.mode === 'TELESCOPE') return telescopeKey(event)
  if (state.mode === 'COMMAND') return commandKey(event)
  if (isTyping(event.target) || event.metaKey || event.altKey) return
  normalKey(event)
}

function telescopeKey(event) {
  const plain = { Escape: closeTelescope, Enter: chooseSelection, ArrowDown: () => moveSelection(1), ArrowUp: () => moveSelection(-1) }
  const withCtrl = { n: () => moveSelection(1), p: () => moveSelection(-1) }
  const action = event.ctrlKey ? withCtrl[event.key] : plain[event.key]
  if (!action) return
  event.preventDefault()
  action()
}

function commandKey(event) {
  if (event.key === 'Enter') {
    event.preventDefault()
    executeCmd(el.cmdInput.value)
  } else if (event.key === 'Escape') {
    setMode('NORMAL')
  }
}

function normalKey(event) {
  if (event.ctrlKey) {
    if (event.key === 'p') {
      event.preventDefault()
      openTelescope()
    }
    return
  }
  const secondG = awaitingSecondG
  awaitingSecondG = false
  switch (event.key) {
    case 'j':
      return el.scroll.scrollBy({ top: SCROLL_STEP, behavior: 'smooth' })
    case 'k':
      return el.scroll.scrollBy({ top: -SCROLL_STEP, behavior: 'smooth' })
    case 'G':
      return el.scroll.scrollTo({ top: el.scroll.scrollHeight, behavior: 'smooth' })
    case 'g':
      if (secondG) el.scroll.scrollTo({ top: 0, behavior: 'smooth' })
      else awaitingSecondG = true
      return
    case ':':
      event.preventDefault()
      return setMode('COMMAND')
    case '/':
      event.preventDefault()
      return openTelescope()
  }
}

function isTyping(target) {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
}
