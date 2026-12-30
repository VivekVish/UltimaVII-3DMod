// Persist in the same per-slot camera snapshot that both renderers and
// Continue already read. A copied native Exult .sav alone lacks this data.
export const sceneIds = Object.freeze([
  'stables', 'gate', 'travel', 'bridge', 'throne', 'lucy', 'theatre', 'batlin',
  'ship', 'carpet', 'alagner', 'soulcage', 'reunion', 'well', 'tetra', 'sphere', 'cube', 'lever', 'blackgate'
])
const known = new Set(sceneIds)
function check(id) {
  if (!known.has(id)) throw new RangeError('Unknown cinematic ID ' + id)
}

export function createCinematicHistory(initialPose) {
  const played = new Set()
  // A story can advance without a camera ever reaching the screen.
  // This list suppresses obsolete first-time scenes without crediting them.
  const passed = new Set()
  let pending = null

  // Replace the whole set on every world revision. Old history cannot leak
  // into a different adventure, an earlier save, or a death recovery.
  function restore(pose) {
    pending = null
    played.clear()
    passed.clear()
    const saved = pose?.cinematics
    if (saved?.version !== 1 || !Array.isArray(saved.played)) return
    for (const id of saved.played) if (known.has(id)) played.add(id)
    if (Array.isArray(saved.passed)) {
      for (const id of saved.passed) if (known.has(id) && !played.has(id)) passed.add(id)
    }
  }
  restore(initialPose)

  function firstOccurrence(id) {
    check(id)
    if (played.has(id) || passed.has(id)) return false
    passed.add(id)
    return true
  }
  function seen(id) {
    check(id)
    return played.has(id)
  }
  // Use the returned metadata for manual, quick and automatic saves. The
  // actual slot and Continue metadata are selected by the existing store.
  function capture(meta = {}) {
    const cinematics = {version: 1, played: sceneIds.filter(id => played.has(id))}
    if (passed.size) cinematics.passed = sceneIds.filter(id => passed.has(id))
    return {...meta, pose: {...meta.pose, cinematics}}
  }
  // Reserve only after a genuine trigger. Call started() only when the director
  // confirms a completed or explicitly skipped presentation. A failed preparation releases the slot via cancel().
  // An old token becomes inert if the player loads another world.
  function reserve(id) {
    if (seen(id) || pending) return null
    const token = {
      started() {
        if (pending !== token) return false
        passed.delete(id)
        played.add(id)
        pending = null
        return true
      },
      cancel() {
        if (pending !== token) return false
        pending = null
        return true
      }
    }
    pending = token
    return token
  }
  return Object.freeze({seen, firstOccurrence, reserve, capture, restore})
}
