// Keep recovery available even if the game module cannot be downloaded.
document.getElementById('retry-load').addEventListener('click', () => location.reload())
window.addEventListener('error', (event) => {
  if (event.target?.tagName === 'SCRIPT' && event.target.getAttribute('src') === '/game.js') {
    document.getElementById('load')?.classList.add('failed')
  }
}, true)
