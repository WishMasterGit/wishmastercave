import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, describe, test } from 'node:test'
import { loadContent, pageUrl, parseDate, parseFrontmatter } from './content.js'
import legacyRedirects from './legacy-redirects.json' with { type: 'json' }
import { siteViews } from './plugin.js'

const repoRoot = path.resolve(import.meta.dirname, '..')

describe('frontmatter', () => {
  test('reads scalar, inline-list and block-list values', () => {
    const source = '---\ntitle: "Quoted: title"\ndate: 2020-06-11 14:00:00\ntags: [diy, kids]\nother:\n  - a\n  - b\n---\nBody'
    const { fields, body } = parseFrontmatter(source, 'x.md')
    assert.deepEqual(fields, { title: 'Quoted: title', date: '2020-06-11 14:00:00', tags: ['diy', 'kids'], other: ['a', 'b'] })
    assert.equal(body, 'Body')
  })

  test('requires a frontmatter block', () => {
    assert.throws(() => parseFrontmatter('# no frontmatter', 'x.md'), /x\.md: missing frontmatter/)
  })
})

describe('dates', () => {
  test('accepts YYYY-MM-DD with optional time and normalises padding', () => {
    assert.equal(parseDate('2025-8-31 1:17:00', 'x.md'), '2025-08-31')
    assert.equal(parseDate('2019-04-03  15:41:00', 'x.md'), '2019-04-03')
    assert.equal(parseDate('2024-02-29', 'x.md'), '2024-02-29')
  })

  test('rejects day/month swaps and other formats', () => {
    for (const bad of ['2018-27-02', '08-25-2025', '2023-02-29', '', undefined]) {
      assert.throws(() => parseDate(bad, 'x.md'), /x\.md: date/)
    }
  })
})

describe('rendering', () => {
  let dir

  after(() => rm(dir, { recursive: true, force: true }))

  test('maps files to folder URLs and resolves relative links', async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'wmc-content-'))
    await mkdir(path.join(dir, 'DIY', 'fountain'), { recursive: true })
    await writeFile(path.join(dir, 'DIY', 'fountain', 'pump.jpg'), 'jpg')
    await writeFile(path.join(dir, 'DIY', 'fountain.md'), [
      '---', 'title: Fountain', 'date: 2020-06-11', 'tags: diy', '---',
      'First paragraph.', '', '![pump](pump.jpg) [other](../notes.md#top) [ext](https://example.com)',
      '', '```bash', 'echo hi', '```',
    ].join('\n'))
    await writeFile(path.join(dir, 'notes.md'), '---\ntitle: Notes\ndate: 2021-01-01\n---\nHello')

    const { pages, assets } = await loadContent(dir, { warn: () => {} })
    const fountain = pages.find((page) => page.title === 'Fountain')

    assert.deepEqual(pages.map((page) => page.url), ['/notes/', '/DIY/fountain/'])
    assert.deepEqual(assets, ['DIY/fountain/pump.jpg'])
    assert.deepEqual(fountain.tags, ['diy'])
    assert.equal(fountain.folder, 'DIY')
    assert.equal(fountain.description, 'First paragraph.')
    assert.match(fountain.html, /<img src="\/DIY\/fountain\/pump\.jpg"/)
    assert.match(fountain.html, /<a href="\/notes\/#top">/)
    assert.match(fountain.html, /<a href="https:\/\/example\.com" target="_blank" rel="noopener noreferrer">/)
    assert.match(fountain.html, /<pre class="shiki/)
  })
})

describe('site', () => {
  test('a page and a folder cannot share a URL', () => {
    const page = (file) => ({ file, url: pageUrl(file), title: file, date: '2020-01-01', tags: [], folder: path.posix.dirname(file).replace(/^\.$/, ''), html: '', text: '' })
    assert.throws(() => siteViews([page('DIY.md'), page('DIY/a.md')]), /DIY\.md: \/DIY\/ is also a folder/)
  })

  test('every legacy Hexo post URL redirects to an existing note', () => {
    for (const [from, to] of Object.entries(legacyRedirects)) {
      assert.match(from, /^\/.+\/$/)
      if (to === '/') continue
      assert.ok(existsSync(path.join(repoRoot, 'content', `${to.slice(1, -1)}.md`)), `${from} -> ${to} has no content file`)
    }
    assert.equal(Object.values(legacyRedirects).filter((to) => to !== '/').length, 25)
  })
})
