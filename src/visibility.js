import { Box3, Sphere, Vector3 } from 'three'

// Check the actual sightline in world space. The camera swings sideways
// through a slide and can sit several meters above an airborne player.
// Keep a small dead band for cars running along the edge of the view.
export function blocksChase(eye, target, other, height, giant, wasHidden) {
  const x = eye.x - target.x,
    z = eye.z - target.z
  const dx = other.x - target.x,
    dz = other.z - target.z
  const len2 = x * x + z * z
  if (len2 < 1) return false
  const u = (dx * x + dz * z) / len2
  if (u <= 0 || u > 1.25) return false
  const pad = wasHidden ? 0.21 : 0
  const half = (giant ? 1.79 : 1.25) + pad
  const across = dx * z - dz * x
  if (across * across > half * half * len2) return false
  const line = target.y + (eye.y - target.y) * u
  return height - pad < line + 0.78 && height + (giant ? 3.15 : 2.12) + pad > line - 0.5
}

// Static roadside poses are already in world space. Cache bounds once per
// venue, including the rotation and non-uniform scale of each instance.
export function roadsideBatch(mesh, poses, colors, range, submit) {
  const casters = mesh.castShadow
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
  const box = new Box3()
  const bounds = poses.map((pose) => {
    const sphere = box.copy(mesh.geometry.boundingBox).applyMatrix4(pose).getBoundingSphere(new Sphere())
    sphere.radius += 0.16
    return sphere
  })
  // Cache spatially coherent groups. A rejected cell skips the per-instance
  // frustum checks, even for the large forests surrounding the course.
  const cells = new Map()
  for (let i = 0; i < poses.length; i++) {
    const p = bounds[i].center
    const key = poses.length < 96 ? 0 : Math.floor(p.x / 32) + 65536 * Math.floor(p.z / 32)
    let cell = cells.get(key)
    if (!cell) {
      cell = { sphere: new Sphere(), ids: [] }
      cells.set(key, cell)
    }
    cell.ids.push(i)
    cell.sphere.union(bounds[i])
  }
  const groups = [...cells.values()]
  const previous = new Int32Array(poses.length).fill(-1)
  const far = new Int32Array(poses.length)
  const delta = new Vector3()
  let casting = 0,
    total = 0,
    n = 0,
    dirty = false
  // WebGL shares the instance buffer between the two passes. Put shadow
  // casters at the front, then draw the full list in the color pass.
  if (casters) {
    mesh.onBeforeShadow = () => {
      mesh.count = casting
    }
    mesh.onAfterShadow = () => {
      mesh.count = total
    }
  }
  function insert(i) {
    if (previous[n] !== i) {
      mesh.setMatrixAt(n, poses[i])
      if (colors.length) mesh.setColorAt(n, colors[i])
      previous[n] = i
      dirty = true
    }
    n++
  }
  return (eye, dir, threshold, view, shadows) => {
    n = 0
    dirty = false
    let farCount = 0
    for (const { sphere, ids } of groups) {
      const reach = range + sphere.radius
      const cellD2 = delta.subVectors(sphere.center, eye).lengthSq()
      if (cellD2 > reach * reach) continue
      const shade = casters && shadows && (groups.length === 1 || shadows.intersectsSphere(sphere))
      const see = !view || groups.length === 1 || view.intersectsSphere(sphere)
      if (!see && !shade) continue
      if (
        !view && !shade && cellD2 > (32 + sphere.radius) ** 2 &&
        delta.dot(dir) < threshold * Math.sqrt(cellD2) - 16 - 2 * sphere.radius
      ) continue
      for (const i of ids) {
        const b = bounds[i]
        const d2 = delta.subVectors(b.center, eye).lengthSq()
        if (d2 > (range + b.radius) ** 2) continue
        if (shade && shadows.intersectsSphere(b)) {
          insert(i)
          continue
        }
        if (!see) continue
        // The reflection sees a wider cone. Even there, cast only into
        // the sun's actual frustum, not the entire reflected landscape.
        const visible = view ? view.intersectsSphere(b)
          : d2 <= 32 * 32 || delta.dot(dir) >= threshold * Math.sqrt(d2) - 16 - b.radius
        if (visible) {
          if (shadows) far[farCount++] = i
          else insert(i)
        }
      }
    }
    casting = n
    mesh.castShadow = casters && casting > 0
    for (let i = 0; i < farCount; i++) insert(far[i])
    total = n
    if (dirty || total !== mesh.count) submit(mesh, total)
  }
}

// Keep a separate bound for each shoulder and road strip. A bend on the
// other side of the camera does not need to submit hundreds of rail faces.
// Move the index ranges only when a section enters or leaves either view.
export function roadSurface(mesh, spans, moving) {
  const geo = mesh.geometry,
    index = geo.index
  const casts = mesh.castShadow,
    vertex = new Vector3()
  let total = 0,
    casting = 0
  for (const span of spans) {
    const bounds = new Box3()
    for (const i of span.range) bounds.expandByPoint(vertex.fromBufferAttribute(geo.attributes.position, i))
    bounds.expandByScalar(0.25)
    if (moving) {
      bounds.min.y -= 9
      bounds.max.y += 2
    }
    span.bounds = bounds
    span.use = -1
  }
  if (casts) {
    mesh.onBeforeShadow = () => geo.setDrawRange(0, casting)
    mesh.onAfterShadow = () => geo.setDrawRange(0, total)
  }
  return (view, shadows) => {
    let dirty = false
    for (const span of spans) {
      let use = 0
      if (span.sector.visible) {
        if (casts && (!shadows || shadows.intersectsBox(span.bounds))) use = 2
        else if (!view || view.intersectsBox(span.bounds)) use = 1
      }
      if (span.use !== use) {
        span.use = use
        dirty = true
      }
    }
    if (!dirty) return
    total = 0
    for (let pass = 2; pass >= 1; pass--) {
      for (const { use, range } of spans) {
        if (use !== pass) continue
        index.array.set(range, total)
        total += range.length
      }
      if (pass === 2) casting = total
    }
    mesh.castShadow = casting > 0
    mesh.visible = total > 0
    if (total) {
      index.clearUpdateRanges()
      index.addUpdateRange(0, total)
      index.needsUpdate = true
    }
    geo.setDrawRange(0, total)
  }
}
