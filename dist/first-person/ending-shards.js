import * as THREE from 'three'
import {endingWidth,endingHeight,endingPixel} from './black-gate-size.js'
import {generator} from './ending-hall.js'

const V = THREE.Vector3, Q = THREE.Quaternion
const step = 1 / 72, steps = 4 * 72

// In film 2 the first flash shines through the fault before the black
// fragments move. Map that point from the original gate to the 3D slab.
function fracturePoint({frames, palettes, width}) {
  let x = 0, y = 0, count = 0
  for (let k = 1; k <= 3; ++k) {
    const pixels = frames[k], rgb = palettes[k]
    for (let i = 0; i < pixels.length; ++i) {
      const c = pixels[i] * 3
      if (rgb[c] + rgb[c+1] + rgb[c+2] < 540) continue
      x += i % width
      y += Math.floor(i / width)
      ++count
    }
  }
  return count ? new V((x/count - 159.5)*endingPixel, (166 - y/count)*endingPixel, 0) : new V(0,3.85,0)
}

// The outside endpoints lie on the rectangle, including all four corners.
// Adjacent wedges share each cut so the pieces tile the intact slab.
function fracture(center, random) {
  const half = endingWidth/2
  const rim = [new V(-half,0), new V(half,0), new V(half,endingHeight), new V(-half,endingHeight)]
  const rays = [], pieces = []
  for (let i = 0; i < rim.length; ++i) {
    const divisions = i % 2 ? 5 : 4
    for (let j = 0; j < divisions; ++j) {
      const u = j ? (j + (random() - .5)*.67) / divisions : 0
      const p = rim[i].clone().lerp(rim[(i+1)%4], u)
      rays.push([0, .07+.09*random(), .19+.14*random(), .40+.17*random(), .64+.20*random(), 1]
        .map(r => center.clone().lerp(p,r)))
    }
  }
  rays.forEach((a,i) => {
    const b = rays[(i+1)%rays.length]
    pieces.push([center,a[1],b[1]])
    for (let r = 1; r < a.length - 1; ++r) {
      if (random() < .27) pieces.push([a[r],a[r+1],b[r]], [b[r],a[r+1],b[r+1]])
      else pieces.push([a[r],a[r+1],b[r+1],b[r]])
    }
  })
  return pieces
}

// Cut a small reflective bevel around both faces of each prism. Keep all
// triangles in one draw call, with the original local positions for seeking.
function prism(polygon, vertices, colors, random) {
  const p = polygon.reduce((sum,v) => sum.add(v),new V()).divideScalar(polygon.length)
  const corners = polygon.map(v => v.clone().sub(p))
  const farthest = corners.reduce((a,b) => a.lengthSq() > b.lengthSq() ? a : b)
  const radius = farthest.length()
  const start = vertices.length
  const face = new THREE.Color(0x100e1f).multiplyScalar(.55+random())
  const side = new THREE.Color(0x302a53).multiplyScalar(.7+random())
  const edge = new THREE.Color(0x9592cc).multiplyScalar(.65+random())
  function triangle(a,b,c,tint) {
    vertices.push(a,b,c)
    for (let i=0; i<3; ++i) colors.push(tint.r,tint.g,tint.b)
  }
  function strip(a,b,tint) {
    for (let i=0; i<a.length; ++i) {
      const j = (i+1)%a.length
      triangle(a[i],a[j],b[i],tint)
      triangle(b[i],a[j],b[j],tint)
    }
  }
  const ring = (z,scale) => corners.map(v => new V(v.x*scale,v.y*scale,z))
  const inset = 1 - Math.min(.15,.026/radius)
  const front = ring(.115,inset), back = ring(-.115,inset)
  const near = ring(.098,1), far = ring(-.098,1)
  for (let i=2; i<corners.length; ++i) {
    triangle(front[0],front[i-1],front[i],face)
    triangle(back[0],back[i],back[i-1],face)
  }
  strip(back,far,edge)
  strip(far,near,side)
  strip(near,front,edge)
  const longest = farthest.clone().normalize()
  const breadth = Math.max(...corners.map(c => Math.abs(c.x*longest.y-c.y*longest.x)))
  return {p, radius, corners, longest, breadth, start, end:vertices.length}
}

// Lowest point of the tumbling prism, relative to the centre of mass.
function support(body, q, contact, normal, point) {
  normal.set(0,0,.115).applyQuaternion(q)
  if (normal.y > 0) normal.negate()
  contact.y = Infinity
  for (const corner of body.corners) {
    point.copy(corner).applyQuaternion(q).add(normal)
    if (point.y < contact.y) contact.copy(point)
  }
  return -contact.y
}

// Record a short fixed-step fall and bounce. A frame can then be rendered
// independently of the screen refresh rate, in either direction.
function trajectory(body, center, random) {
  const p = body.p.clone(), q = new Q(), turn = new Q(), axis = new V(), contact = new V()
  const normal = new V(), point = new V()
  const delta = p.clone().sub(center)
  const delay = delta.length()*.018
  const v = new V(delta.x*.87 + 3*random()-1.5, delta.y*.84 + 1.1 + 4*random(), 1.8 + 5.1*random())
  const spin = new V(random()-.5,random()-.5,random()-.5).normalize()
    .multiplyScalar((4+6*random()) / (.54+body.radius))
  const inertia = 1 / (.04+.32*body.radius**2)
  // Slightly stagger the resting planes of overlapping pieces.
  const floor = .016 + .014*(body.start % 101)/101
  const poses = new Float32Array((steps+1)*7)
  for (let i=0; i<=steps; ++i) {
    if (i*step > delay) {
      v.y -= 12*step
      p.addScaledVector(v,step)
      turn.setFromAxisAngle(axis.copy(spin).normalize(),spin.length()*step)
      q.premultiply(turn).normalize()

      // Keep flying fragments out of the columns along the aisle.
      const post = point.set(Math.sign(p.x)*6, p.y, 2 + 5*Math.round((p.z-2)/5))
      const distance = post.distanceTo(p), clearance = .58 + body.radius*.78
      if (distance < clearance) {
        normal.subVectors(p,post).normalize()
        p.addScaledVector(normal,clearance-distance)
        v.addScaledVector(normal,-1.38*Math.min(0,v.dot(normal)))
      }
      if (Math.abs(p.x) > 9-body.radius) {
        p.x = Math.sign(p.x)*(9-body.radius)
        v.x *= -.36
      }

      const h = support(body,q,contact,normal,point) + floor
      if (p.y < h) {
        p.y = h
        const speed = v.y + spin.z*contact.x - spin.x*contact.z
        const impulse = -1.31*Math.min(0,speed) / (1+inertia*(contact.x**2+contact.z**2))
        v.y += impulse
        spin.x -= contact.z*impulse*inertia
        spin.z += contact.x*impulse*inertia
        spin.multiplyScalar(.86)
        v.x *= .82
        v.z *= .82
      }
    }
    p.toArray(poses,7*i)
    q.toArray(poses,7*i+3)
  }
  return poses
}

// Directional contact patches soften with altitude. Batch the quads to
// avoid adding a shadow pass for every torch in the hall.
function contactShadows(count) {
  const g = new THREE.BufferGeometry()
  const vertices = new THREE.BufferAttribute(new Float32Array(count*12),3)
  const uvs = [], indices = []
  for (let i=0; i<count; ++i) {
    const n = 4*i
    uvs.push(-1,-1,-1,1,1,1,1,-1)
    indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  g.setIndex(indices)
  g.setAttribute('position',vertices)
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2))
  const mesh = new THREE.Mesh(g,new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:`varying vec3 shade;
      void main(){
        shade=vec3(uv,.78/(1.+position.y*position.y*1.4));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,.015,position.z,1.);
      }`,
    fragmentShader:`varying vec3 shade;
      void main(){
        gl_FragColor=vec4(0.,0.,.008,shade.z*(1.-smoothstep(.16,1.,dot(shade.xy,shade.xy))));
      }`
  }))
  mesh.name = 'Debris shadows'
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  return mesh
}

export function createShards(scene, film) {
  const random = generator(11095)
  const center = fracturePoint(film)
  const vertices = [], colors = []
  const bodies = fracture(center,random).map(polygon => {
    const piece = prism(polygon,vertices,colors,random)
    piece.poses = trajectory(piece,center,random)
    return piece
  })
  const geometry = new THREE.BufferGeometry()
  const positions = new THREE.BufferAttribute(new Float32Array(vertices.length*3),3)
    .setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position',positions)
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  const shards = new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
    vertexColors:true, roughness:.24, metalness:.46
  }))
  shards.name = 'Obsidian fragments'
  shards.frustumCulled = false
  shards.visible = false
  const shadows = contactShadows(bodies.length)
  const patches = shadows.geometry.attributes.position
  shards.add(shadows)
  scene.add(shards)

  const p = new V(), q = new Q(), point = new V(), next = new Q()
  let previous = -1
  return time => {
    shards.visible = time >= 0
    if (time < 0) return
    const frame = Math.min(steps,time/step)
    if (previous === frame) return
    previous = frame
    const index = Math.min(steps-1,Math.floor(frame))
    const offset = index * 7
    let shadow = 0
    for (const body of bodies) {
      const poses = body.poses
      p.fromArray(poses,offset).lerp(point.fromArray(poses,offset+7),frame-index)
      q.fromArray(poses,offset+3).slerp(next.fromArray(poses,offset+10),frame-index)
      for (let i=body.start; i<body.end; ++i) {
        point.copy(vertices[i]).applyQuaternion(q).add(p)
        positions.setXYZ(i,point.x,point.y,point.z)
      }
      point.copy(body.longest).applyQuaternion(q)
      const angle = Math.atan2(point.z,point.x), x = Math.cos(angle), z = Math.sin(angle)
      const r = body.radius*1.24+.16+p.y*.14, b = body.breadth*1.22+.18+p.y*.18
      patches.setXYZ(shadow++, p.x-r*x+b*z,p.y,p.z-r*z-b*x)
      patches.setXYZ(shadow++, p.x-r*x-b*z,p.y,p.z-r*z+b*x)
      patches.setXYZ(shadow++, p.x+r*x-b*z,p.y,p.z+r*z+b*x)
      patches.setXYZ(shadow++, p.x+r*x+b*z,p.y,p.z+r*z-b*x)
    }
    patches.needsUpdate = true
    positions.needsUpdate = true
    geometry.computeVertexNormals()
  }
}
