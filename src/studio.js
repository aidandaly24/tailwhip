import { clock, clamp } from './sim.js'
import { filmAngles, icon } from './ui.js'

const fps = 24
const camera = () => ({ yaw: -0.75, pitch: 0.19, zoom: 1 })
const tool = (action, label, body) =>
  '<button data-action="film-' + action + '" aria-label="' + label + '">' + (body ?? label) + '</button>'

// A WebGL drawing buffer can be discarded immediately after presentation.
// Copy it synchronously in the render loop. The HUD, names and game audio
// stay out of the recording, and the recorder never runs during a race.
export function replayStudio(clip, layer, view, back) {
  const canvas = view.renderer.domElement
  clip.paused = true
  const canRecord = !!(globalThis.VideoEncoder && globalThis.VideoFrame)
  let phase = 'frame',
    orbit = null,
    drag = null,
    saved = null,
    url = null
  let video = null,
    start = 0,
    serial = 0,
    timer = 0
  const get = (selector) => layer.querySelector(selector)
  const frame = () => {
    clip.changed = true
  }
  function position() {
    if (phase !== 'frame') return
    const slider = get('input')
    slider.value = Math.round(clip.progress * 1000)
    slider.style.setProperty('--played', (100 * clip.progress).toFixed(2) + '%')
    get('time').textContent = clock(clip.time)
    get('[data-action="film-camera"]').textContent = orbit ? 'Orbit' : filmAngles[clip.angle]
    frame()
  }
  function adjust(dx, dy, zoom = 1) {
    orbit ||= view.orbitFromCamera(clip.cars[clip.focus])
    orbit.yaw += dx
    orbit.pitch = clamp(orbit.pitch + dy, 0.02, 1.32)
    orbit.zoom = clamp(orbit.zoom * zoom, 0.72, 2.15)
    position()
  }
  function editor(message) {
    release()
    phase = 'frame'
    layer.innerHTML =
      '<section class="studio">' +
      '<div class="orbit-pad" aria-label="Drag to orbit the kart"></div>' +
      '<header><div><small>Replay studio</small><b>' +
      clip.title +
      '</b></div>' +
      tool('back', 'Back to replay', '‹ Replay') +
      '</header>' +
      '<aside>' +
      tool('in', 'Zoom in', '+') +
      tool('out', 'Zoom out', '−') +
      tool('reset', 'Reset view', icon('retry')) +
      '</aside>' +
      '<footer><div class="shot-time"><span role="status"></span><time></time></div>' +
      '<input id="film-scrub" aria-label="Choose a frame" type="range" min="0" max="1000">' +
      '<div class="shot-tools">' +
      tool('camera', 'Switch camera', filmAngles[clip.angle]) +
      tool('photo', 'Save photo', icon('camera') + ' Photo') +
      (canRecord
        ? tool('clip', 'Save silent clip', icon('movie') + ' Clip') +
          tool('vertical', 'Save vertical highlight', '9:16')
        : '') +
      '</div></footer></section>'
    get('[role="status"]').textContent = message || 'Drag to orbit'
    get('input').oninput = (e) => {
      clip.seek(e.target.valueAsNumber / 1000)
      position()
    }
    const pad = get('.orbit-pad')
    pad.onpointerdown = (e) => {
      if (drag) return
      pad.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    }
    pad.onpointermove = (e) => {
      if (drag?.id !== e.pointerId) return
      adjust(((e.clientX - drag.x) * 5.4) / innerWidth, ((e.clientY - drag.y) * 2.3) / innerHeight)
      drag.x = e.clientX
      drag.y = e.clientY
    }
    pad.onlostpointercapture = () => {
      drag = null
    }
    pad.onwheel = (e) => {
      e.preventDefault()
      adjust(0, 0, e.deltaY > 0 ? 1 / 1.14 : 1.14)
    }
    position()
  }
  function release() {
    serial++
    drag = null
    clearTimeout(timer)
    if (url) URL.revokeObjectURL(url)
    url = saved = null
    video?.encoder.cancel()
    video = null
  }
  function ready(blob, kind) {
    if (!blob?.size) return editor('Could not save. Try again.')
    release()
    phase = 'ready'
    const ext = kind === 'photo' ? 'png' : blob.type.includes('mp4') ? 'mp4' : 'webm'
    const name = 'tailwhip-' + clip.category + '-' + Math.round(clip.stamp * 1000) + '.' + ext
    url = URL.createObjectURL(blob)
    let share = false
    if (navigator.share && navigator.canShare && globalThis.File) {
      try {
        saved = { files: [new File([blob], name, { type: blob.type.split(';')[0] })] }
        share = navigator.canShare(saved)
      } catch {}
    }
    layer.innerHTML =
      '<section class="studio saved"><header><div><small>Replay studio</small><b>' +
      (kind === 'photo' ? 'Photo ready' : 'Clip ready') +
      '</b></div>' +
      tool('back', 'Back to replay', '‹ Replay') +
      '</header>' +
      (kind === 'photo'
        ? '<img alt="Saved race frame">'
        : '<video playsinline muted controls loop></video>') +
      '<footer><div class="shot-time"><span role="status">' +
      (kind === 'photo' ? 'PNG photo' : 'Silent ' + ext.toUpperCase()) +
      '</span><span>' +
      (blob.size / 1048576).toFixed(2) +
      ' MB</span></div><div class="shot-tools">' +
      tool('edit', 'Reframe') +
      '<a download="' +
      name +
      '">' +
      icon('download') +
      ' Save</a>' +
      (share ? tool('share', 'Share', icon('share') + ' Share') : '') +
      '</div></footer></section>'
    get('a').href = url
    const preview = get('img,video')
    preview.src = url
    if (kind === 'clip') preview.play().catch(() => {})
  }
  function busy(message) {
    layer.innerHTML =
      '<section class="studio exporting"><footer><div class="shot-time"><span role="status">' +
      message +
      '</span>' +
      tool('cancel', 'Cancel') +
      '</div><progress max="1" value="0"></progress></footer></section>'
    frame()
  }
  async function record(vertical = false) {
    if (!canRecord) return
    start = clip.progress
    phase = 'loading'
    busy('Preparing clip')
    const id = serial
    timer = setTimeout(fail, 30000)
    try {
      const { createEncoder } = await import('/clip-encoder.js')
      if (id !== serial) return
      const encoder = await createEncoder(canvas, fps, vertical)
      if (id !== serial) return encoder.cancel()
      clearTimeout(timer)
      video = { encoder, index: 0, count: Math.round(clip.duration * fps), pending: false }
      phase = 'record'
      get('[role="status"]').textContent = 'Rendering silent clip'
      frame()
    } catch {
      if (id === serial) fail()
    }
  }
  function fail() {
    clip.seek(start)
    editor('Clip unavailable. Try Photo.')
  }
  function interrupt() {
    if (phase === 'loading' || phase === 'record' || phase === 'encoding') {
      clip.seek(start)
      editor('Recording stopped')
    }
  }
  function action(k) {
    if (k === 'back') return back()
    if (k === 'cancel') {
      if (phase === 'photo' || phase === 'develop') editor()
      else interrupt()
      return
    }
    if (phase === 'ready') {
      if (k === 'edit') editor()
      if (k === 'share' && saved)
        navigator.share(saved).catch((e) => {
          if (phase === 'ready' && e.name !== 'AbortError')
            get('[role="status"]').textContent = 'Use Save to download'
        })
      return
    }
    if (phase !== 'frame') return
    if (k === 'camera') {
      if (orbit) {
        orbit = null
        clip.angle = 0
      } else if (clip.angle === filmAngles.length - 1) orbit = camera()
      else clip.angle++
      position()
    }
    if (k === 'in' || k === 'out') adjust(0, 0, k === 'in' ? 1.2 : 1 / 1.2)
    if (k === 'reset') {
      orbit = null
      clip.angle = 0
      position()
    }
    if (k === 'photo') {
      phase = 'photo'
      busy('Saving frame')
    }
    if (k === 'clip' || k === 'vertical') record(k === 'vertical')
  }
  function keydown(e) {
    if (e.code === 'Escape') {
      e.preventDefault()
      if (!e.repeat) action(phase === 'ready' ? 'edit' : phase === 'frame' ? 'back' : 'cancel')
      return
    }
    if (phase !== 'frame' || e.target.tagName === 'INPUT') return
    const turn = { ArrowLeft: [-0.08, 0], ArrowRight: [0.08, 0], ArrowUp: [0, 0.06], ArrowDown: [0, -0.06] }[
      e.code
    ]
    if (turn) {
      e.preventDefault()
      adjust(...turn)
    }
    if (e.code === 'KeyC' && !e.repeat) action('camera')
  }
  async function drawn() {
    if (phase === 'photo') {
      const id = serial
      phase = 'develop'
      try {
        canvas.toBlob((blob) => {
          if (id === serial) ready(blob, 'photo')
        }, 'image/png')
      } catch {
        editor('Could not save this frame.')
      }
      return
    }
    if (phase !== 'record' || video.pending) return
    // Wait for encoder backpressure before moving the replay cursor.
    // Simulation, camera and presentation time share the same fixed clock.
    const id = serial
    const { encoder, index, count } = video
    video.pending = true
    timer = setTimeout(fail, 15000)
    try {
      await encoder.add(index)
      if (id !== serial) return
      get('progress').value = ++video.index / count
      if (video.index === count) {
        phase = 'encoding'
        get('[role="status"]').textContent = 'Finishing clip'
        const file = await encoder.finish()
        if (id !== serial) return
        clip.seek(start)
        ready(file, 'clip')
      } else {
        clearTimeout(timer)
        video.pending = false
      }
    } catch {
      if (id === serial) fail()
    }
  }
  editor()
  return {
    get filming() {
      return phase === 'record' && !video.pending
    },
    get orbit() {
      return orbit
    },
    get dt() {
      return 1 / fps
    },
    tick() {
      if (phase === 'record') clip.seek(video.index / (video.count - 1))
    },
    drawn,
    action,
    keydown,
    interrupt,
    dispose() {
      phase = 'closed'
      release()
    },
  }
}
