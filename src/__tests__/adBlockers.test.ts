import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

// Ad blockers (Brave has one built in) hide elements by class name. The admin
// panels were called "ad-panel" and so never showed for anyone using one.
const BLOCKED = /(?<![\w-])(ad|ads|advert|adverts|sponsor|sponsored)-[a-z]/

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(f =>
  f.isDirectory() ? (f.name === '__tests__' ? [] : files(join(dir, f.name))) : /\.(tsx|css)$/.test(f.name) ? [join(dir, f.name)] : [])

test('no class name looks like an advert to an ad blocker', () => {
  const found = files('src').flatMap(f => readFileSync(f, 'utf8').split('\n')
    .flatMap((line, i) => BLOCKED.test(line) ? [`${f}:${i + 1} ${line.trim().slice(0, 100)}`] : []))
  expect(found).toEqual([])
})
