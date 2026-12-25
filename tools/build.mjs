import { build } from 'esbuild'
import { cpSync, mkdirSync, copyFileSync } from 'node:fs'
mkdirSync('dist', { recursive: true })
cpSync('public', 'dist', { recursive: true })
for (const [name, weight] of [
  ['barlow', '600-normal'],
  ['barlow-condensed', '800-italic'],
  ['anton', '400-normal'],
]) {
  const path = 'node_modules/@fontsource/' + name + '/'
  copyFileSync(path + 'files/' + name + '-latin-' + weight + '.woff2', 'dist/' + name + '.woff2')
  copyFileSync(path + 'LICENSE', 'dist/' + name + '-LICENSE.txt')
}
await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  format: 'esm',
  outfile: 'dist/game.js',
  legalComments: 'eof',
})
