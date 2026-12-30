import { SourceMap } from 'node:module'
import { readFileSync } from 'node:fs'

const [file, row, col] = process.argv.slice(2)
if (
  !['game', 'clip-encoder', 'pitwall'].includes(file) ||
  ![row, col].every((n) => Number.isSafeInteger(+n) && +n > 0)
) {
  console.error('Usage: node tools/trace.mjs game LINE COLUMN')
  process.exit(1)
}
const map = new SourceMap(JSON.parse(readFileSync('.work/maps/' + file + '.js.map', 'utf8')))
const result = map.findEntry(+row - 1, +col - 1)
if (!result.originalSource) {
  console.error('No source mapping for that frame')
  process.exit(1)
}
console.log(
  result.originalSource.replace(/^\.\.\/\.\.\//, '') +
    ':' +
    (result.originalLine + 1) +
    ':' +
    (result.originalColumn + 1),
  result.name || '',
)
