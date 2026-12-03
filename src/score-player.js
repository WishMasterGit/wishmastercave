import { AlphaTabApi, Environment, FontFileFormat, PlayerMode, ScrollMode, Settings, model, synth } from '@coderline/alphatab/core'
import fontUrl from '@coderline/alphatab/font/Bravura.woff2?url'
import soundFontUrl from '@coderline/alphatab/soundfont/sonivox.sf3?url'
import workletUrl from './score-worklet.js?worker&url'
import { el, escapeHtml } from './editor.js'

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5]
const TOOLBAR_CLEARANCE = 64

Environment.initializeMain(
  () => new Worker(new URL('./score-worker.js', import.meta.url), { type: 'module' }),
  (context) => context.audioWorklet.addModule(workletUrl),
)

export function createPlayer(node) {
  const src = node.dataset.src
  node.innerHTML = `<div class="score-toolbar">
  <button type="button" class="score-play" title="Play" disabled><i class="fas fa-play"></i></button>
  <button type="button" class="score-stop" title="Stop" disabled><i class="fas fa-stop"></i></button>
  <span class="score-time">0:00 / 0:00</span>
  <select class="score-track" title="Track" hidden></select>
  <select class="score-speed" title="Speed">${SPEEDS.map((speed) => `<option value="${speed}"${speed === 1 ? ' selected' : ''}>${speed * 100}%</option>`).join('')}</select>
  <button type="button" class="score-loop" title="Loop" aria-pressed="false"><i class="fas fa-repeat"></i></button>
  <a class="score-download" href="${escapeHtml(src)}" download title="Download"><i class="fas fa-download"></i></a>
  <span class="score-status">Loading score...</span>
</div>
<div class="score-view"></div>`
  const [play, stop, time, track, speed, loop, , status] = node.querySelector('.score-toolbar').children
  const api = new AlphaTabApi(node.querySelector('.score-view'), createSettings())

  api.scoreLoaded.on((score) => {
    track.replaceChildren(...score.tracks.map((t, i) => new Option(t.name || `Track ${i + 1}`, i)))
    track.hidden = score.tracks.length < 2
  })
  api.renderStarted.on(() => (status.textContent = 'Rendering...'))
  api.renderFinished.on(() => (status.textContent = api.isReadyForPlayback ? '' : 'Loading sounds...'))
  api.soundFontLoad.on(({ loaded, total }) => {
    if (play.disabled) status.textContent = `Loading sounds ${total ? Math.round((loaded / total) * 100) : 0}%`
  })
  api.playerReady.on(() => {
    play.disabled = stop.disabled = false
    status.textContent = ''
  })
  api.playerStateChanged.on(({ state }) => {
    const playing = state === synth.PlayerState.Playing
    play.title = playing ? 'Pause' : 'Play'
    play.firstElementChild.className = playing ? 'fas fa-pause' : 'fas fa-play'
  })
  api.playerPositionChanged.on(({ currentTime, endTime }) => {
    const text = `${clock(currentTime)} / ${clock(endTime)}`
    if (time.textContent !== text) time.textContent = text
  })
  api.error.on((error) => (status.textContent = `Error: ${error.message}`))

  play.addEventListener('click', () => api.playPause())
  stop.addEventListener('click', () => api.stop())
  track.addEventListener('change', () => api.renderTracks([api.score.tracks[Number(track.value)]]))
  speed.addEventListener('change', () => (api.playbackSpeed = Number(speed.value)))
  loop.addEventListener('click', () => {
    api.isLooping = !api.isLooping
    loop.setAttribute('aria-pressed', String(api.isLooping))
  })

  const themeWatcher = new MutationObserver(() => {
    applyTheme(api.settings)
    api.updateSettings()
    api.render()
  })
  themeWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

  api.load(src)
  return {
    destroy() {
      themeWatcher.disconnect()
      api.destroy()
    },
  }
}

function createSettings() {
  const settings = new Settings()
  settings.core.smuflFontSources = new Map([[FontFileFormat.Woff2, fontUrl]])
  settings.player.playerMode = PlayerMode.EnabledSynthesizer
  settings.player.soundFont = soundFontUrl
  settings.player.scrollElement = el.scroll
  settings.player.scrollMode = ScrollMode.OffScreen
  settings.player.scrollOffsetY = -TOOLBAR_CLEARANCE
  applyTheme(settings)
  return settings
}

function applyTheme(settings) {
  const css = getComputedStyle(document.documentElement)
  const color = (name) => model.Color.fromJson(css.getPropertyValue(name).trim())
  const resources = settings.display.resources
  resources.mainGlyphColor = color('--fg')
  resources.scoreInfoColor = color('--fg')
  resources.barSeparatorColor = color('--fg')
  resources.secondaryGlyphColor = color('--comment')
  resources.staffLineColor = color('--comment')
  resources.barNumberColor = color('--orange')
}

function clock(ms) {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
