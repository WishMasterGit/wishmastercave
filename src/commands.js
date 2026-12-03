import site from '../site.config.js'
import { showAlpha } from './alpha.js'
import { closeBuffer, open, print } from './buffers.js'
import { escapeHtml, loadManifest, setMode, toast } from './editor.js'
import { openTelescope } from './telescope.js'
import { nextTheme } from './themes.js'

const SQL_CELL_LIMIT = 100

export const commands = {
  help: { desc: 'Show this help menu', run: () => print(helpHtml()) },
  e: { desc: 'Open a note or folder, e.g. :e coding/web-bluetooth', run: (args) => openPath(args.join(' ')) },
  telescope: { desc: 'Fuzzy finder for notes, commands and links', run: () => openTelescope() },
  sql: { desc: 'Query the notes with DuckDB SQL', run: (args) => runSql(args.join(' ')) },
  theme: { desc: 'Cycle through themes', run: () => print(`<p>Theme: <strong>${escapeHtml(nextTheme().toUpperCase())}</strong></p>`) },
  alpha: { desc: 'Show the start screen', run: () => showAlpha() },
  socials: { desc: 'List social links', run: () => print(socialsHtml()) },
  date: { desc: 'Show the current date and time', run: () => print(dateHtml()) },
  ...(site.contact?.email && {
    contact: { desc: 'Send a mail', run: () => (location.href = `mailto:${site.contact.email}`) },
  }),
  clear: { desc: 'Clear the output', run: () => print('') },
  q: { desc: 'Close the current buffer', run: () => closeBuffer() },
}

export async function executeCmd(input) {
  setMode('NORMAL')
  const [name, ...args] = input.trim().replace(/^:/, '').trim().split(/\s+/)
  if (!name) return
  if (Object.hasOwn(commands, name)) return commands[name].run(args)
  if (await openPath(name, { quiet: true })) return
  toast(`E492: Not an editor command: ${name}`, 'error')
}

export async function resolvePath(query) {
  const wanted = query.trim().replace(/^~?\/*/, '').replace(/(\.md)?\/?$/i, '').toLowerCase()
  if (!wanted) return '/'
  const pages = await loadManifest().catch(() => [])
  const exact = pages.find((page) => page.file.toLowerCase() === `${wanted}.md`)
  if (exact) return exact.url
  const depth = wanted.split('/').length
  const inFolder = pages.find((page) => `${page.folder.toLowerCase()}/`.startsWith(`${wanted}/`))
  if (inFolder) return `/${inFolder.folder.split('/').slice(0, depth).join('/')}/`
  const byName = pages.filter((page) => page.file.toLowerCase().split('/').at(-1) === `${wanted}.md`)
  return byName.length === 1 ? byName[0].url : null
}

async function openPath(query, { quiet = false } = {}) {
  const url = await resolvePath(query)
  if (url) {
    open(url)
    return true
  }
  if (!quiet) toast(`E37: No such file: ${query}`, 'error')
  return false
}

async function runSql(sql) {
  const { connect, query } = await import('./sql.js')
  const progress = []
  try {
    await connect((message) => {
      progress.push(`<p class="progress">&gt; ${escapeHtml(message)}</p>`)
      print(progress.join(''))
    })
  } catch (error) {
    console.error(error)
    return print(`<p class="error">Database error: ${escapeHtml(error.message)}</p>`)
  }
  if (progress.length) toast('DuckDB ready', 'success')
  if (!sql.trim()) return print(sqlHelpHtml())
  try {
    print(resultHtml(await query(sql)))
  } catch (error) {
    print(`<p class="error">SQL error: ${escapeHtml(error.message)}</p>`)
  }
}

function helpHtml() {
  const rows = Object.entries(commands)
    .map(([name, command]) => `<tr><td>:${name}</td><td>${escapeHtml(command.desc)}</td></tr>`)
    .join('')
  return `<h1>Available commands</h1>
<p>Type <kbd>:</kbd> then a command. <kbd>/</kbd> opens Telescope, <kbd>j</kbd>/<kbd>k</kbd> scroll, <kbd>gg</kbd>/<kbd>G</kbd> jump.</p>
<table class="cmd-table">${rows}</table>
<p class="muted">A note's name works as a command too, e.g. <code>:docker</code>.</p>`
}

function sqlHelpHtml() {
  return `<h1>DuckDB SQL console</h1>
<p>Table <code>pages</code>: path, file, kind (note or score), title, date, folder, tags, word_count, content.</p>
<ul>
<li><code>:sql SELECT title, word_count FROM pages ORDER BY word_count DESC</code></li>
<li><code>:sql SELECT folder, count(*) FROM pages GROUP BY ALL</code></li>
<li><code>:sql SELECT title FROM pages WHERE content ILIKE '%docker%'</code></li>
</ul>`
}

function resultHtml({ columns, rows }) {
  if (rows.length === 0) return '<p>Query OK, 0 rows.</p>'
  const head = columns.map((column) => `<th>${escapeHtml(column.name)}</th>`).join('')
  const body = rows
    .map((row) => `<tr>${columns.map((column) => `<td>${escapeHtml(formatCell(row[column.name], column))}</td>`).join('')}</tr>`)
    .join('')
  return `<div class="sql-results"><table><tr>${head}</tr>${body}</table></div>
<p class="muted">${rows.length} row${rows.length === 1 ? '' : 's'}.</p>`
}

function formatCell(value, column) {
  if (value === null || value === undefined) return 'NULL'
  if (column.isDate) return new Date(Number(value)).toISOString().slice(0, 10)
  const text = typeof value === 'object'
    ? JSON.stringify(value, (_, v) => (typeof v === 'bigint' ? Number(v) : v))
    : String(value)
  return text.length > SQL_CELL_LIMIT ? `${text.slice(0, SQL_CELL_LIMIT)}…` : text
}

function socialsHtml() {
  const items = site.links
    .map((link) => `<li><i class="${escapeHtml(link.icon)}"></i> <a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)}</a></li>`)
    .join('')
  return `<h1>Social links</h1><ul>${items}</ul>`
}

function dateHtml() {
  const now = new Date()
  return `<h1>System status</h1>
<ul>
<li><strong>Date:</strong> ${escapeHtml(now.toLocaleDateString())}</li>
<li><strong>Time:</strong> ${escapeHtml(now.toLocaleTimeString())}</li>
<li><strong>Timezone:</strong> ${escapeHtml(Intl.DateTimeFormat().resolvedOptions().timeZone)}</li>
</ul>`
}
