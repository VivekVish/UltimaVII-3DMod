// Module workers resolve relative imports without the page's import map.
import * as THREE from './lib/three.module.min.js'

const box = new THREE.BoxGeometry()
// A small fillet catches highlights on beams, cut stones and hardware.
// Each face's border cells shrink to a fixed distance in world units,
// independent of the length of the beam or the thickness of the wall.
const rounded = new THREE.BoxGeometry(1,1,1,3,3,3)
const directions = new Float32Array(rounded.attributes.position.count*3)
for (let i=0;i<directions.length;i+=3) {
  const p = rounded.attributes.position.array
  const axis = c => Math.abs(c)>.4 ? Math.sign(c) : 0
  const x=axis(p[i]), y=axis(p[i+1]), z=axis(p[i+2])
  const length = Math.sqrt(x*x+y*y+z*z)
  directions[i]=x/length
  directions[i+1]=y/length
  directions[i+2]=z/length
}
const slab = new THREE.PlaneGeometry()
const cylinder = new THREE.CylinderGeometry(.5, .5, 1, 12)
const cone = new THREE.CylinderGeometry(.05, .5, 1, 8)
const stone = new THREE.DodecahedronGeometry(.5)
const globe = new THREE.SphereGeometry(.5, 10, 6)
const ring = new THREE.TorusGeometry(.42, .08, 6, 16)
const roofCone = new THREE.ConeGeometry(.5,1,8)
const tower = new THREE.CylinderGeometry(.5,.5,1,8)
const banner = new THREE.PlaneGeometry(1,1,20,12)
const folds = banner.attributes.position
for (let i=0;i<folds.count;i++) {
  const x=folds.getX(i), y=folds.getY(i), t=.5-y
  folds.setZ(i,.52*Math.sin(x*23+t)*(.45+t*.47)+.14*Math.sin(x*35-2*t))
  folds.setY(i,y-.14*t**7*(1-Math.abs(2*x))+.009*Math.sin(7*x+2*t))
  folds.setX(i,x+.024*Math.sin(4*t))
}
banner.computeVertexNormals()
const foliage = new THREE.OctahedronGeometry(.5)
const lathe = (points, count) => new THREE.LatheGeometry(points.map(([r,y]) => new THREE.Vector2(r,y)),count)
const cask = lathe([[0,0],[.421,0],[.479,.2],[.5,.5],[.479,.8],[.421,1],[.411,1],[.411,.965],[0,.965]],16)
const jar = lathe([[0,0],[.31,0],[.47,.219],[.49,.52],[.41,.754],[.234,.84],[.237,.932],[.327,.957],
  [.31,1],[.236,1],[.184,.949],[.181,.87],[0,.826]],16)
const candlestick = lathe([
  [0,.006],[.161,.006],[.178,.022],[.176,.045],[.139,.055],[.129,.073],[.121,.079],
  [.085,.086],[.049,.122],[.039,.155],[.061,.175],[.057,.199],[.037,.216],[.026,.296],
  [.034,.381],[.057,.396],[.059,.415],[.038,.429],[.042,.466],[.094,.503],[.14,.51],
  [.144,.546],[.129,.55],[.111,.526],[.068,.528],[.067,.584],[0,.583]
],20)
const wax = lathe([[0,.53],[.052,.53],[.052,.78],[.04,.775],[.032,.76],[0,.758]],16)
const fire = lathe([[0,0],[.031,.021],[.046,.058],[.041,.101],[.014,.151],[.001,.212]],12)
for(let i=0; i<fire.attributes.position.count; i++) {
  const p=fire.attributes.position
  p.setX(i,p.getX(i)+.031*Math.pow(p.getY(i)/.212,3))
}
const puddle = new THREE.CircleGeometry(.5,48)
for (let i=1; i<puddle.attributes.position.count; i++) {
  const a = (i-1)*Math.PI/24, r = .42+.054*Math.sin(a*5)+.042*Math.sin(a*11)+.031*Math.cos(a*17)
  puddle.attributes.position.setXY(i,r*Math.cos(a),r*Math.sin(a))
}
const triangle = new THREE.BufferGeometry()
triangle.setAttribute('position', new THREE.Float32BufferAttribute([-.5,0,0, .5,0,0, 0,1,0], 3))
triangle.setAttribute('normal', new THREE.Float32BufferAttribute([0,0,1, 0,0,1, 0,0,1], 3))
triangle.setAttribute('uv', new THREE.Float32BufferAttribute([0,0,1,0,.5,1], 2))

// The hips meet along a common ridge. Lay the shingles in horizontal courses
// on each face, following the actual slant distance from eave to ridge.
function hipGeometry(width, depth, rise, inset) {
  const x = width/2, z = depth/2, end = x-inset
  const vertices = [], uv = []
  for (const s of [-1,1]) {
    const left = [-s*x,0,s*z], right = [s*x,0,s*z]
    const a = [-s*end,rise,0], b = [s*end,rise,0]
    const height = Math.hypot(z,rise)
    vertices.push(...left,...right,...b,...left,...b,...a,...right,s*x,0,-s*z,...b)
    uv.push(0,0,width,0,x+end,height,0,0,x+end,height,inset,height,
      0,0,depth,0,z,Math.hypot(inset,rise))
  }
  const shape = new THREE.BufferGeometry()
  shape.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  shape.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  shape.computeVertexNormals()
  return shape
}

const density = {stone: .3, masonry: .365, wood: .38, boards:.38, shake: .18, plaster: .48, glass: 1.44, forged:.62, straw:.66}

// Merge all shapes with the same finish into one draw. Texture coordinates
// use world dimensions, avoiding giant bricks on long walls and small ones
// on the adjacent corner block. Cap initial allocation for sparse finishes.
class Batch {
  constructor(finish) {
    this.finish = finish
    this.vertices = this.indices = 0
    this.vertexData = new Float32Array(8 * 1024)
    this.indexData = new Uint32Array(2048)
  }

  add(geometry, matrix, normal, color, w, h, d) {
    const {position, normal: normals, uv} = geometry.attributes
    const count = position.count, index = geometry.index
    const length = index ? index.count : count
    while ((this.vertices + count)*11 > this.vertexData.length) {
      const grown = new Float32Array(this.vertexData.length * 2)
      grown.set(this.vertexData)
      this.vertexData = grown
    }
    while (this.indices + length > this.indexData.length) {
      const grown = new Uint32Array(this.indexData.length * 2)
      grown.set(this.indexData)
      this.indexData = grown
    }
    const scale = density[this.finish], arr = this.vertexData
    const p = position.array, n = normals.array, m = matrix.elements, a = normal.elements
    const pigment = geometry.userData.bakedPaint && geometry.attributes.color.array
    const paintedUV = geometry.userData.paintedUV && uv.array
    const fillet = geometry===rounded ? Math.min(.042,w*.13,h*.13,d*.13) : 0
    const offset = Math.abs(m[12]*.7183 + m[13]*.1619 + m[14]*.5133) % 1
    const timber = this.finish==='wood'
    const facade = this.finish==='stone' || this.finish==='masonry'
    const age = timber || facade || this.finish==='boards'
    let at = this.vertices * 11
    for (let i = 0; i < count; i++) {
      let x = p[3*i], y = p[3*i+1], z = p[3*i+2]
      const nx = n[3*i], ny = n[3*i+1], nz = n[3*i+2]
      let vx=nx, vy=ny, vz=nz
      if (fillet) {
        vx=directions[i*3]
        vy=directions[i*3+1]
        vz=directions[i*3+2]
        x = Math.sign(x)*(.5-fillet/w) + vx*fillet/w
        y = Math.sign(y)*(.5-fillet/h) + vy*fillet/h
        z = Math.sign(z)*(.5-fillet/d) + vz*fillet/d
        vx*=w
        vy*=h
        vz*=d
      }
      const px = m[0]*x + m[4]*y + m[8]*z + m[12]
      const py = m[1]*x + m[5]*y + m[9]*z + m[13]
      const pz = m[2]*x + m[6]*y + m[10]*z + m[14]
      arr[at++] = px
      arr[at++] = py
      arr[at++] = pz
      const ax = a[0]*vx + a[3]*vy + a[6]*vz
      const ay = a[1]*vx + a[4]*vy + a[7]*vz
      const az = a[2]*vx + a[5]*vy + a[8]*vz
      const len = Math.sqrt(ax*ax + ay*ay + az*az) || 1
      arr[at++] = ax/len
      arr[at++] = ay/len
      arr[at++] = az/len
      // Painted models can supply their own UVs as well as vertex colour.
      // Untextured handheld models still use their baked colour alone.
      if (pigment) {
        arr[at++] = paintedUV ? paintedUV[i*2] : 0
        arr[at++] = paintedUV ? paintedUV[i*2+1] : 0
        arr[at++] = pigment[i*3]
        arr[at++] = pigment[i*3+1]
        arr[at++] = pigment[i*3+2]
        continue
      }
      let u = uv.array[i*2], v = uv.array[i*2+1]
      if (scale) {
        const width = Math.abs(nx) > .9 ? d : w, height = Math.abs(ny) > .9 ? d : h
        if (fillet) {
          u = .5 + (nx ? -nx*z : nz<0 ? -x : x)
          v = .5 + (ny ? -ny*z : y)
        }
        u *= scale * width
        v *= scale * height
        if (timber && width > height * 1.4) {
          const swap = u
          u = v
          v = swap
        }
        if (timber && Math.min(width,height)<.45) {
          u = .014 + Math.floor(offset*7)/7 + u*.64
          v += offset
        } else if (geometry===tower || geometry===roofCone) {
          u *= Math.PI
        } else if (facade && Math.abs(ny)<.01 && (fillet || geometry===box)) {
          // Continue mortar courses across adjacent, independently authored
          // map pieces. Keep the tangent orientation on opposite sides.
          u = ((a[2]*nx+a[8]*nz)*px - (a[0]*nx+a[6]*nz)*pz)*scale*(nx ? w : d)
          v = py*scale
        } else if (age || this.finish==='plaster') u+=offset
      }
      arr[at++] = u
      arr[at++] = v
      if (geometry===banner) {
        // Untinted banners carry their unfolded facing and wind phase in
        // the color slot, preserving a single batch for opposite walls.
        arr[at++] = m[8]/d
        arr[at++] = m[10]/d
        arr[at++] = (m[12]*.41 + m[14]*.59) % (Math.PI*2)
        continue
      }
      const variation = age ? (.91 + offset*.17) * (.54+.46*Math.min(1,Math.max(0,py)*2)) : 1
      arr[at++] = color.r*variation
      arr[at++] = color.g*variation
      arr[at++] = color.b*variation
    }
    for (let i = 0; i < length; i++) this.indexData[this.indices++] = this.vertices + (index ? index.array[i] : i)
    this.vertices += count
  }

  buffers() {
    return {finish:this.finish, vertexData:this.vertexData.subarray(0,this.vertices*11),
      indexData:this.indexData.subarray(0,this.indices)}
  }
}

export function batchGeometry({vertexData,indexData,boundingSphere}) {
  const vertices = new THREE.InterleavedBuffer(vertexData,11)
  const geometry = new THREE.BufferGeometry()
  geometry.setIndex(new THREE.BufferAttribute(indexData,1))
  for (const [key,width,start] of [['position',3,0],['normal',3,3],['uv',2,6],['color',3,8]]) {
    geometry.setAttribute(key,new THREE.InterleavedBufferAttribute(vertices,width,start))
  }
  // Structured cloning drops the worker's Sphere and Vector3 prototypes.
  // Locally built meshes keep Three's normal lazy bounds.
  if (boundingSphere) geometry.boundingSphere=new THREE.Sphere().copy(boundingSphere)
  return geometry
}

// The local X axis follows the long side of an Exult object. Y is height.
export function construction(state) {
  const batches = new Map()
  const base = new THREE.Matrix4(), matrix = new THREE.Matrix4()
  const rotation = new THREE.Euler(0,0,0,'YXZ')
  const scale = new THREE.Vector3(), normal = new THREE.Matrix3(), paint = new THREE.Color()
  let near = true

  function origin(x, y, z, yaw = 0, pitch = 0) {
    base.makeRotationY(yaw)
    if(pitch)base.multiply(matrix.makeRotationX(pitch))
    base.setPosition(x,y,z)
    near = !state || (x-state.x)**2+(z-state.y)**2<24*24
  }
  function point(x,y,z) {
    return new THREE.Vector3(x,y,z).applyMatrix4(base).toArray()
  }
  function primitive(geometry) {
    return (finish, color, x, y, z, w, h, d = 1, roll = 0, pitch = 0, yaw = 0) => {
      if (w <= 0 || h <= 0 || d <= 0) return
      matrix.makeRotationFromEuler(rotation.set(pitch,yaw,roll))
      matrix.scale(scale.set(w,h,d))
      matrix.setPosition(x,y,z)
      matrix.premultiply(base)
      normal.getNormalMatrix(matrix)
      if (!batches.has(finish)) batches.set(finish, new Batch(finish))
      batches.get(finish).add(geometry, matrix, normal, paint.set(color), w,h,d)
    }
  }
  const panel = primitive(slab)
  const block = primitive(box), beam = primitive(rounded)
  function detail(finish, color, x,y,z,w,h,d,roll,pitch,yaw) {
    // A survey step changes the near flag for an entire row at once.
    // Keep the outline and normals of the same edge at every distance.
    const curved = (finish==='wood' || finish==='forged' || finish==='plaster' || finish==='stone') &&
      w*h*d>.012 && Math.min(w,h,d)>.074
    const draw = curved ? beam : block
    draw(finish,color,x,y,z,w,h,d,roll,pitch,yaw)
  }
  function shade(x, y, z, width, depth) {
    panel('shadow',0xffffff,x,y+.022,z,width,depth,1,0,-Math.PI/2)
  }
  function hip(color, width, depth, rise, inset, finish='shake') {
    primitive(hipGeometry(width,depth,rise,inset))(finish,color,0,.18,0,1,1,1)
  }
  function finish() {
    return Array.from(batches.values(), batch=>batch.buffers())
  }
  return { origin, point, primitive, get near(){return near}, box: detail, block, beam, panel, hip, cylinder: primitive(cylinder), cone: primitive(cone),
    foliage: primitive(foliage), tower: primitive(tower), spire: primitive(roofCone), banner: primitive(banner),
    candlestick:primitive(candlestick), wax:primitive(wax), fire:primitive(fire), puddle:primitive(puddle),
    cask:primitive(cask), jar:primitive(jar), rock: primitive(stone), ball: primitive(globe), ring: primitive(ring),
    triangle: primitive(triangle), shade, finish }
}
