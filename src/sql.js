import wasmUrl from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url'
import workerUrl from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url'
import { loadManifest } from './editor.js'

let connectionPromise

export function connect(onProgress) {
  connectionPromise ??= openDatabase(onProgress).catch((error) => {
    connectionPromise = null
    throw error
  })
  return connectionPromise
}

export async function query(sql) {
  const connection = await connect(() => {})
  const table = await connection.query(sql)
  return {
    columns: table.schema.fields.map((field) => ({ name: field.name, isDate: /^Date/.test(String(field.type)) })),
    rows: table.toArray().map((row) => row.toJSON()),
  }
}

async function openDatabase(onProgress) {
  onProgress('Downloading engine...')
  const duckdb = await import('@duckdb/duckdb-wasm')
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), new Worker(workerUrl))
  await db.instantiate(wasmUrl)
  const connection = await db.connect()

  onProgress('Ingesting site pages...')
  const rows = (await loadManifest()).map((page) => ({
    path: page.url,
    file: page.file,
    kind: page.kind,
    title: page.title,
    date: page.date,
    folder: page.folder,
    tags: page.tags,
    word_count: page.words,
    content: page.text,
  }))
  await db.registerFileText('pages.json', JSON.stringify(rows))
  await connection.insertJSONFromPath('pages.json', { name: 'pages' })
  return connection
}
