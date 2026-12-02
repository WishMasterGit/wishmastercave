import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-700.css'
import '@fortawesome/fontawesome-free/css/fontawesome.css'
import '@fortawesome/fontawesome-free/css/solid.css'
import '@fortawesome/fontawesome-free/css/regular.css'
import '@fortawesome/fontawesome-free/css/brands.css'
import './styles/themes.css'
import './styles/app.css'
import { showAlphaOnFirstVisit } from './alpha.js'
import { initBuffers } from './buffers.js'
import { loadManifest } from './editor.js'
import { initKeys } from './keys.js'
import { initThemes } from './themes.js'
import { initWidgets } from './widgets.js'

initThemes()
initBuffers()
initWidgets()
initKeys()
showAlphaOnFirstVisit()
window.requestIdleCallback?.(() => loadManifest().catch(() => {}))
