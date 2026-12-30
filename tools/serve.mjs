import arena from '../api/arena.js'
import weekly from '../api/weekly.js'
import paddock from '../api/paddock.js'
import save from '../api/save.js'
import room from '../api/room.js'
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
const server = http.createServer(async (req, res) => {
  let file = new URL(req.url, 'http://localhost').pathname
  if (file === '/api/arena') return arena(req,res)
  if (file === '/api/weekly') return weekly(req, res)
  if (file === '/api/paddock') return paddock(req, res)
  if (file === '/api/save') return save(req, res)
  if (file === '/api/room') return room.emit('request', req, res)
  if (file === '/privacy') file='/privacy.html'
  if (file === '/pitwall') file='/pitwall.html'
  if (file === '/' || file === '/test-drive') file = '/index.html'
  try {
    const bytes = await readFile('./dist' + file)
    res.setHeader(
      'Content-Type',
      {
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.html': 'text/html',
        '.webp': 'image/webp',
        '.mp3': 'audio/mpeg',
        '.woff2': 'font/woff2',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
      }[extname(file)] || 'application/octet-stream',
    )
    res.end(bytes)
  } catch {
    res.writeHead(404).end()
  }
})
server.on('upgrade', (...args) => room.emit('upgrade', ...args))
server.listen(Number(process.env.QA_PORT) || 4173)
