// Loaded only when someone chooses Clip. Nothing here runs on the race path.
import {
  BufferTarget,
  CanvasSource,
  getFirstEncodableVideoCodec,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  WebMOutputFormat,
} from 'mediabunny'

export async function createEncoder(canvas, frameRate, vertical = false) {
  const scale = Math.min(1, 1440 / Math.max(canvas.width, canvas.height))
  const surface = document.createElement('canvas')
  surface.width = Math.max(2, Math.floor((canvas.width * scale) / 2) * 2)
  surface.height = Math.max(2, Math.floor((canvas.height * scale) / 2) * 2)
  if (vertical) {
    const factor = Math.min(45, Math.max(20, Math.floor(Math.min(canvas.height / 32, canvas.width / 18))))
    surface.width = factor * 18
    surface.height = factor * 32
  }
  const context = surface.getContext('2d', { alpha: false })
  const { width, height } = surface
  const quality = QUALITY_HIGH
  const codec = await getFirstEncodableVideoCodec(['avc', 'vp9', 'vp8'], {
    width,
    height,
    quality,
    frameRate,
  })
  if (!codec || !context) throw new Error('Video export is unavailable')
  const mp4 = codec === 'avc'
  const output = new Output({
    format: mp4 ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(),
    target: new BufferTarget(),
  })
  const source = new CanvasSource(surface, { codec, quality, keyFrameInterval: 1 })
  output.addVideoTrack(source, { frameRate })
  await output.start()
  return {
    add(i) {
      if (vertical) {
        const scale = Math.min(canvas.width / width, canvas.height / height)
        const w = width * scale,
          h = height * scale
        context.drawImage(
          canvas,
          (canvas.width - w) * 0.5,
          (canvas.height - h) * 0.5,
          w,
          h,
          0,
          0,
          width,
          height,
        )
      } else context.drawImage(canvas, 0, 0, width, height)
      return source.add(i / frameRate, 1 / frameRate)
    },
    async finish() {
      await output.finalize()
      return new Blob([output.target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' })
    },
    cancel() {
      if (output.state === 'started') output.cancel().catch(() => {})
    },
  }
}
