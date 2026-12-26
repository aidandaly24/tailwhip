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
copyFileSync('node_modules/mediabunny/LICENSE', 'dist/mediabunny-LICENSE.txt')
await build({
  entryPoints: { game: 'src/main.js', 'clip-encoder': 'src/clip-encoder.js' },
  external: ['/clip-encoder.js'],
  bundle: true,
  minify: true,
  format: 'esm',
  outdir: 'dist',
  legalComments: 'eof',
})
