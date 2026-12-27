// Each surface uses photographed albedo, a tangent-space OpenGL normal map
// and packed occlusion/roughness. See materials/CREDITS.md for provenance.
import * as THREE from 'three'
import {paintScene} from './arch-stage.js'
import {terfinWeave} from './arch-terfin-weave.js'
import {courtBrocade,palaceTiles} from './arch-spektran-weave.js'
import {deceitTiles} from './arch-deceit-tiles.js'
import {gateCloth} from './arch-tapestries.js'
import {pennantWeave,pennantWind} from './arch-pennant.js'
import {rainFinish} from './rain-finish.js'
import {texture} from './wild-textures.js'
import {etherMaterial} from './ether-gem.js'
import {lensMaterial} from './lens-glass.js'
import {hourCase,hourGlass,hourSand} from './hourglass-materials.js'
import {caddelliteGlass} from './caddellite-glass.js'
import {caddelliteMetal} from './caddellite-metal.js'
import {oreMaterial} from './mine-ore.js'
import {chipMaterial} from './stone-chips.js'
import {planMaterial} from './ship-plans.js'
import {honorSilk} from './jhelom-items.js'

const pending = []
const loader = typeof document === 'undefined' ? null : new THREE.TextureLoader()
function scanned(slug, size, tint, strength, ambient, roughness=1, metalness=0) {
  const material = new THREE.MeshStandardMaterial({vertexColors:true, roughness, metalness,
    normalScale:new THREE.Vector2(strength,strength), aoMapIntensity:ambient})
  if (!loader) return material
  function read(pass) {
    const url = new URL('./materials/'+slug+'_'+pass+'_'+size+'.jpg', import.meta.url)
    return loader.loadAsync(url.href).then(map => {
      map.wrapS = map.wrapT = THREE.RepeatWrapping
      map.anisotropy = 8
      if (pass==='diff') map.colorSpace = THREE.SRGBColorSpace
      return map
    })
  }
  pending.push(Promise.all(['diff','nor_gl','arm'].map(read)).then(([color,normal,arm]) => {
    material.map = color
    material.normalMap = normal
    material.roughnessMap = material.aoMap = arm
    material.color.setRGB(...tint)
    material.needsUpdate = true
  }).catch(() => console.warn('Using vertex colour in place of missing material', slug)))
  return material
}

// These preload when the module is fetched, while the game is starting.
// All world chunks share the same materials and GPU texture allocations.
const scans = {
  stone:   scanned('castle_wall_slates','2k',[2.15,2.4,2.8],1.16,.74,1.28),
  masonry: scanned('medieval_blocks_05','2k',[1.75,2.35,3.15],1.05,.9),
  wood:    scanned('old_planks_02','2k',[4.3,4.68,4.87],1.21,.95),
  boards:  scanned('medieval_wood','2k',[2.1,2.35,2.65],1.16,.88,1.28),
  shake:   scanned('roof_slates_02','2k',[1.55,1.7,1.95],1.28,1),
  plaster: scanned('rough_plaster_03','1k',[2.07,2.35,2.74],.62,.72),
  straw:   scanned('riet_01','1k',[3.4,3.7,3.9],1.12,.87),
  forged:  scanned('rusty_metal','1k',[1.64,4.65,15.8],.68,.62,1.22,.49)
}
for (const [kind,material] of Object.entries(scans)) {
  rainFinish(material,({wood:.81,boards:.84,plaster:.43,straw:.26,forged:.7})[kind])
}
export const architectureReady = Promise.all(pending)

// A save can open far from any buildings. The image loader fetches the
// scans, but WebGL otherwise uploads all the 2K maps on the first town
// frame. Give them to the renderer while the starting view is loading.
export async function uploadArchitecture(renderer) {
  await architectureReady
  for (const m of Object.values(scans)) {
    for (const map of [m.map,m.normalMap,m.roughnessMap]) {
      if (map) renderer.initTexture(map)
    }
  }
}

// The ordinary walls and the instanced door leaves use different GPU
// programs even when they share the same finish. Compile both paths with
// the live scene's lighting, without drawing or uploading dummy vertices.
export function architecturePrograms() {
  const {wood,brass,shadow}=materials()
  const group=new THREE.Group(),geometry=new THREE.BufferGeometry()
  for (const finish of [wood,brass,shadow]) {
    group.add(new THREE.Mesh(geometry,finish),new THREE.InstancedMesh(geometry,finish,0))
  }
  return group
}

function randomStream(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296
}

function surface(draw, grain = 0, size = 512) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')
  const random = randomStream(161803)
  g.scale(size / 512, size / 512)
  draw(g, random)
  if (grain) {
    const bitmap = g.getImageData(0, 0, size, size)
    const px = bitmap.data
    // Periodic value noise at a few scales, giving the surfaces patches of
    // weathering which stay put when Exult streams the next chunk.
    const field = new Float32Array(size * size)
    for (const [n, strength] of [[8, .4], [32, .35], [128, .65]]) {
      const grid = Float32Array.from({length: n * n}, () => random() - .5)
      for (let y = 0; y < size; y++) {
        const yy = y * n / size, v = yy % 1, a = Math.floor(yy) * n, b = (a + n) % (n * n)
        for (let x = 0; x < size; x++) {
          const xx = x * n / size, u = xx % 1, i = Math.floor(xx), j = (i + 1) % n
          field[y * size + x] += strength * (
            ((1-u) * grid[a+i] + u * grid[a+j]) * (1-v) +
            ((1-u) * grid[b+i] + u * grid[b+j]) * v)
        }
      }
    }
    for (let p = 0, i = 0; p < px.length; p += 4, i++) {
      const change = grain * (field[i] + random() - .5)
      for (let j = 0; j < 3; j++) px[p+j] += change
    }
    g.putImageData(bitmap, 0, 0)
  }
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  map.colorSpace = THREE.SRGBColorSpace
  return map
}


// Thin streaks and small bubbles in hand-blown glass. The centre stays
// mostly clear, while the thicker edges catch the light from either room.
function crownGlass(g,random) {
  const sheen=g.createLinearGradient(0,0,512,294)
  for(const [t,c] of [[0,'#9fb7ba87'],[.12,'#c5dada50'],[.205,'#f9ffffa4'],
    [.211,'#b3dedf60'],[.237,'#ffffff82'],[.252,'#cae3e550'],[.49,'#a4b9bc54'],
    [.72,'#e0f1f054'],[.805,'#f2ffff96'],[.812,'#cddfe05c'],[1,'#aec8c978']])sheen.addColorStop(t,c)
  g.fillStyle=sheen
  g.fillRect(0,0,512,512)
  for(let i=0;i<86;i++) {
    const x=random()*512,y=random()*512,r=.38+random()**4*1.7
    g.beginPath()
    g.ellipse(x,y,r,r*1.48,.51,0,Math.PI*2)
    g.strokeStyle='rgba(247,255,255,.33)'
    g.lineWidth=.66
    g.stroke()
    g.fillStyle='rgba(69,112,116,.19)'
    g.fill()
  }
}

function linen(g,random) {
  g.fillStyle='#f7efe9'
  g.fillRect(0,0,512,512)
  // Fine warp and weft over a washed herringbone pattern. These filter
  // down to a near-neutral tint when the player stands across the room.
  for(let i=0;i<512;i+=4){
    g.fillStyle='rgba(72,44,29,'+(.043+random()*.092)+')'
    g.fillRect(0,i,512,1)
    g.fillRect(i,0,1,512)
    g.fillStyle='rgba(255,255,254,.51)'
    g.fillRect(i+1,0,1,512)
  }
  g.strokeStyle='#633c240e'
  g.lineWidth=2
  g.beginPath()
  for(let y=-16;y<=512;y+=8) {
    g.moveTo(0,y)
    for(let x=16;x<=512;x+=16) g.lineTo(x,y+(x%32?16:0))
  }
  g.stroke()
}

function lattice(g, random) {
  g.fillStyle = '#201510'
  g.fillRect(0, 0, 512, 512)
  for (let x = 0; x <= 512; x += 64) {
    for (let y = 0; y <= 512; y += 64) {
      if ((x+y)%128) continue
      const color = g.createLinearGradient(x, y-64, x, y+64)
      color.addColorStop(0, '#867974')
      color.addColorStop(.55, '#ecdfca')
      color.addColorStop(1, '#fffaf1')
      g.globalAlpha = .63 + random()*.37
      g.fillStyle = color
      g.beginPath()
      g.moveTo(x, y-57)
      g.lineTo(x+56, y)
      g.lineTo(x, y+57)
      g.lineTo(x-56, y)
      g.closePath()
      g.fill()
    }
  }
}

function stainedGlass(g,rnd) {
  g.fillStyle='#302736'
  g.fillRect(0,0,512,512)
  const colors=['#245694','#358098','#4672a1','#b64435','#d9933d','#ffc677']
  for (let x=0;x<=512;x+=32) for (let y=0;y<=512;y+=32) {
    if ((x+y)%64) continue
    const radius=Math.hypot(x-256,y-256)
    const band=Math.floor(radius/52)
    g.fillStyle=colors[band===0 || band===3 || x===32 || x===480 ? 5 : band%5]
    g.globalAlpha=.7+.3*rnd()
    g.beginPath()
    g.moveTo(x,y-28)
    g.lineTo(x+28,y)
    g.lineTo(x,y+28)
    g.lineTo(x-28,y)
    g.closePath()
    g.fill()
  }
}

// Woven borders, indigo rosettes and repeating stepped diamonds. One
// continuous field covers each rug or tapestry, independent of its size.
function brocade(g,rnd) {
  g.fillStyle='#a34531'
  g.fillRect(0,0,512,512)
  g.translate(256,256)
  const sand='#e9c694', navy='#253d50', ochre='#dda758'
  function diamond(x,y,r,color) {
    g.fillStyle=color
    g.beginPath()
    g.moveTo(x-r,y)
    g.lineTo(x,y+r)
    g.lineTo(x+r,y)
    g.lineTo(x,y-r)
    g.closePath()
    g.fill()
  }
  for(let i=-4;i<=4;i++) for (let j=-4;j<=4;j++) {
    const x=i*44,y=j*44
    diamond(x,y,19,ochre)
    diamond(x,y,16,navy)
    diamond(x,y,8,sand)
    diamond(x,y,5,'#83432d')
  }
  for (const [inset,width,color] of [[4,6,navy],[12,3,ochre],[29,24,navy],[45,4,sand],[52,4,ochre]]) {
    g.lineWidth=width
    g.strokeStyle=color
    g.strokeRect(inset-256,inset-256,512-inset*2,512-inset*2)
  }
  for(let i=0;i<4;i++) {
    for(let j=-7;j<=7;j++) {
      diamond(j*30,-227,11,ochre)
      diamond(j*30,-227,6,sand)
    }
    g.rotate(Math.PI/2)
  }
  for(let i=0;i<8;i++) {
    diamond(0,69,64,sand)
    diamond(0,69,59,navy)
    diamond(0,94,22,ochre)
    g.rotate(Math.PI/4)
  }
  for(const [r,color] of [[76,ochre],[68,navy],[50,sand],[39,'#9e3930'],[16,ochre]]) {
    diamond(0,0,r,color)
  }
  for(let i=-256;i<256;i+=2) {
    g.fillStyle=rnd()>.5?'#f3bb891b':'#29120a2a'
    g.fillRect(i,-256,.9,512)
  }
}

function landscape(g,rnd) {
  const sky=g.createLinearGradient(0,0,0,512)
  sky.addColorStop(0,'#365674')
  sky.addColorStop(.61,'#ffce8a')
  sky.addColorStop(1,'#c47947')
  g.fillStyle=sky
  g.fillRect(0,0,512,512)
  g.fillStyle='#ffefbd'
  g.beginPath()
  g.arc(345,239,46,0,Math.PI*2)
  g.fill()
  for (const [level,color] of [[262,'#877478'],[320,'#5d5963'],[391,'#44484a'],[455,'#263435']]) {
    g.fillStyle=color
    for(let x=0;x<512;x++) {
      const h=level+38*Math.sin(.017*x+level)+12*Math.cos(.052*x)-4*rnd()
      g.fillRect(x,h,1,512-h)
      if (level>=390 && rnd()<.21) {
        const height=rnd()*153
        for(let i=0;i<height;i+=3) g.fillRect(x-i*.071,h-height+i,i*.152,6)
      }
    }
  }
}

function cloth(g,rnd) {
  const crimson = '#821d2a', thread = '#dbaf55'
  g.fillStyle = crimson
  g.fillRect(0,0,512,512)
  g.fillStyle = thread
  for (const x of [19,485]) {
    g.fillRect(x,0,8,512)
    g.fillRect(x-9,0,3,512)
    g.fillRect(x+14,0,3,512)
  }
  for (const y of [21,38,476,493]) g.fillRect(0,y,512,4)
  g.save()
  g.translate(256,235)
  g.scale(1,.48)
  for (let i=0;i<16;i++) {
    g.beginPath()
    g.moveTo(-15,97)
    g.lineTo(0,i%4===0?212:i%2===0?179:154)
    g.lineTo(15,97)
    g.fill()
    g.rotate(Math.PI/8)
  }
  g.strokeStyle = thread
  g.lineWidth = 9
  g.beginPath()
  g.arc(0,0,83,0,Math.PI*2)
  g.stroke()
  g.beginPath()
  g.arc(0,0,59,0,Math.PI*2)
  g.fill()
  g.restore()
  for (let i=0;i<3000;i++) {
    g.fillStyle = rnd()>.5 ? '#dcb29323' : '#39131121'
    g.fillRect(rnd()*512,rnd()*512,.8,15+rnd()*85)
  }
}

export const clothTime = {value:0}
export function updateCloth(time) {
  clothTime.value = time
}

// Pin the top seam, carry ripples down the folds and let the free hem
// lift away from the masonry. Both visible and shadow passes use this field.
function bannerWind(shader) {
  shader.uniforms.uClothTime = clothTime
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      uniform float uClothTime;
      attribute vec3 color;
      vec3 clothDrift(vec2 st) {
        vec3 front = vec3(color.x,0.,color.y);
        vec3 across = vec3(front.z,0.,-front.x);
        float h = 1.-st.y, phase = color.z, t = uClothTime;
        float gust = .5+.5*sin(1.36*t+phase-1.84*h);
        float a = sin(2.6*t+phase+6.*st.x-4.1*h);
        float b = sin(4.7*t+phase+17.*st.x-6.3*h);
        return front*(h*(.049+.031*a+.016*b)+h*h*gust*.108)
          + across*h*h*(.071*sin(1.56*t-1.2*h+phase)+.012*a)
          + vec3(0.,.022*gust*h*h,0.);
      }`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed += clothDrift(uv);`)
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vec3 front = vec3(color.x,0.,color.y);
      vec3 across = vec3(front.z,0.,-front.x);
      vec3 centerDrift = clothDrift(uv);
      // Convert the UV slope to world units for a 1.21 x 2.92 banner.
      float dx = dot(front,clothDrift(uv+vec2(.01,0.))-centerDrift)/.0121;
      float dy = dot(front,clothDrift(uv+vec2(0.,.01))-centerDrift)/.0292;
      objectNormal = normalize(objectNormal-dot(objectNormal,front)*(across*dx+vec3(0.,dy,0.)));`)
}

const weaves=new Map()
function islandCloth(field,rug=false) {
  const key=rug?'rug':field
  if(!weaves.has(key)) {
    const map=surface((ctx,random)=>terfinWeave(ctx,random,field,rug),31,1024)
    weaves.set(key,new THREE.MeshStandardMaterial({map,roughness:.93,side:THREE.DoubleSide}))
  }
  return weaves.get(key)
}

let greenstone
function palaceCloth(carpet) {
  const key=carpet?'courtRug':'courtSilk'
  if(!weaves.has(key)){
    const map=surface((ctx,random)=>courtBrocade(ctx,random,carpet),25,1024)
    weaves.set(key,new THREE.MeshStandardMaterial({map,roughness:.82,side:THREE.DoubleSide}))
  }
  return weaves.get(key)
}

function carvedStone() {
  if(greenstone)return greenstone
  // Pale mineral bands follow the carved sections of each effigy. A dense
  // grain breaks up highlights without projecting building mortar onto faces.
  const map=surface((ctx,random)=>{
    ctx.fillStyle='#e1e0da'
    ctx.fillRect(0,0,512,512)
    for(let j=0;j<86;j++){
      const a=random()*Math.PI*2,y=random()*712-100
      ctx.beginPath()
      for(let x=0;x<=512;x+=2){
        const h=y+43*Math.sin(x*.012)+9*Math.sin(x*.07+a)+2*Math.sin(x*.219+a)
        ctx.lineTo(x,h+random()*1.55)
      }
      ctx.lineWidth=.5+random()*3.5
      ctx.strokeStyle=random()<.5?'#554c4626':'#fffee925'
      ctx.stroke()
    }
  },47)
  return greenstone=new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:.63,
    bumpMap:map,bumpScale:.009})
}

const flats=[]
function stagePainting(side) {
  if(flats[side])return flats[side]
  const map=surface((ctx,rnd)=>paintScene(ctx,rnd,side),36,1024)
  if(map)map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping
  return flats[side]=new THREE.MeshStandardMaterial({map,roughness:.94})
}

let stock
export function materials() {
  if (stock) return stock
  const glow = (map = null) => new THREE.MeshBasicMaterial({map, vertexColors: true})
  const radial = surface(g => {
    const ramp = g.createRadialGradient(256,256,0,256,256,256)
    ramp.addColorStop(0, '#ffffffea')
    ramp.addColorStop(.27, '#ffffffa0')
    ramp.addColorStop(.61, '#ffffff3c')
    ramp.addColorStop(1, '#ffffff00')
    g.fillStyle = ramp
    g.fillRect(0,0,512,512)
  }, 0, 128)
  let pennant,treeBark,treeLeaf,basalt
  stock = {
    ...scans,
    get etherGem(){return etherMaterial(false)},
    get boundGem(){return etherMaterial(true)},
    get museumLens(){return lensMaterial()},
    get hourCase(){return hourCase()},
    get hourGlass(){return hourGlass()},
    get hourSand(){return hourSand()},
    get blueOre(){return caddelliteGlass()},
    get caddelliteMetal(){return caddelliteMetal()},
    get mineOre(){return oreMaterial()},
    get stoneChips(){return chipMaterial()},
    get shipPlan(){return planMaterial()},
    get honorSilk(){return honorSilk()},
    get basalt(){
      if(!basalt){
        basalt=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.83,
          map:loader?texture('rock-color',true):null,normalMap:loader?texture('rock-normal'):null,
          normalScale:new THREE.Vector2(1.16,1.16)})
        // Cool reflected light at the foot of the crater, including in
        // the compact renderer where there are no point lights.
        basalt.onBeforeCompile=shader=>{
          shader.vertexShader='varying vec3 ridge;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nridge=position;')
          shader.fragmentShader='varying vec3 ridge;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
            vec3 toPool=vec3(2719.5,.7,383.5)-ridge;
            float facing=max(0.,dot(normal,mat3(viewMatrix)*normalize(toPool)));
            float bounce=(1.-smoothstep(.7,8.6,ridge.y))*(.21+.79*facing);
            totalEmissiveRadiance+=diffuseColor.rgb*vec3(.103,.198,.42)*bounce;
          `)
        }
      }
      return basalt
    },
    mineralWash: new THREE.MeshBasicMaterial({map:radial,vertexColors:true,transparent:true,depthWrite:false,
      opacity:.38,blending:THREE.AdditiveBlending}),
    get treeBark(){
      if(!treeBark){
        const arm=loader?texture('bark-arm'):null
        treeBark=new THREE.MeshStandardMaterial({vertexColors:true,roughnessMap:arm,aoMap:arm,
          map:loader?texture('bark-color',true):null,normalMap:loader?texture('bark-normal'):null,
          normalScale:new THREE.Vector2(1.32,1.32)})
      }
      return treeBark
    },
    get treeLeaf(){
      return treeLeaf??=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.76,side:THREE.DoubleSide,
        map:loader?texture('leaves',true):null,alphaMap:loader?texture('leaves-alpha'):null,alphaTest:.43})
    },
    clearGlass: new THREE.MeshStandardMaterial({map:surface(crownGlass,10),vertexColors:true,
      roughness:.19,metalness:.07,side:THREE.DoubleSide,forceSinglePass:true,
      transparent:true,depthWrite:false,opacity:.44}),
    cloth: new THREE.MeshStandardMaterial({map:surface(cloth,38),side:THREE.DoubleSide,roughness:.91}),
    clothDepth: new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide}),
    get pennant(){
      if(!pennant){
        const map=surface(pennantWeave,22,1024)
        if(map)map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping
        pennant=new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:.004,
          side:THREE.DoubleSide,roughness:.85})
        pennant.onBeforeCompile=stock.pennantDepth.onBeforeCompile
      }
      return pennant
    },
    pennantDepth: new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide}),
    iron: new THREE.MeshStandardMaterial({vertexColors:true,roughness:.68}),
    brass: new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.48}),
    caseGlass: new THREE.MeshStandardMaterial({vertexColors:true,roughness:.12,metalness:.12,
      opacity:.22,transparent:true,depthWrite:false}),
    // Several panes can overlap between the aisle and the back row.
    counterGlass: new THREE.MeshStandardMaterial({vertexColors:true,roughness:.28,
      opacity:.085,transparent:true,depthWrite:false}),
    polished: new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.05,envMapIntensity:.21}),
    glass: glow(surface(lattice, 28, 512)),
    linen: new THREE.MeshStandardMaterial({map:surface(linen,20),vertexColors:true,roughness:.97}),
    vitrail: glow(surface(stainedGlass,25)),
    tapestry: new THREE.MeshStandardMaterial({map:surface(brocade,38),vertexColors:true,roughness:.95}),
    get terfinBlack(){return islandCloth('#211d28')},
    get terfinBlue(){return islandCloth('#192e5d')},
    get terfinRed(){return islandCloth('#831f22')},
    get terfinRug(){return islandCloth('#272430',true)},
    get terfinStone(){return carvedStone()},
    get palaceTile(){
      if(!weaves.has('palaceTile')){
        const map=surface(palaceTiles,28,1024)
        weaves.set('palaceTile',new THREE.MeshStandardMaterial({map,vertexColors:true,
          bumpMap:map,bumpScale:.026,roughness:.64,metalness:.06}))
      }
      return weaves.get('palaceTile')
    },
    get deceitTile(){
      if(!weaves.has('deceitTile')){
        const map=surface(deceitTiles,48,1024)
        weaves.set('deceitTile',new THREE.MeshStandardMaterial({map,vertexColors:true,
          bumpMap:map,bumpScale:.026,roughness:.72,metalness:.06}))
      }
      return weaves.get('deceitTile')
    },
    get courtRug(){return palaceCloth(true)},
    get courtSilk(){return palaceCloth(false)},
    get gateBlack(){return gateCloth('gateBlack',surface,clothTime)},
    get gateBlue(){return gateCloth('gateBlue',surface,clothTime)},
    get gateRed(){return gateCloth('gateRed',surface,clothTime)},
    get gatePurple(){return gateCloth('gatePurple',surface,clothTime)},
    get gateTorn(){return gateCloth('gateTorn',surface,clothTime)},
    painting: new THREE.MeshStandardMaterial({map:surface(landscape,49),vertexColors:true,roughness:.86}),
    get stageTree(){return stagePainting(0)},
    get stageHouse(){return stagePainting(1)},
    flame: glow(),
    shadow: new THREE.MeshBasicMaterial({map: radial, transparent: true, depthWrite: false, color: 0x1a110c, opacity: .52}),
    aura: new THREE.MeshBasicMaterial({map: radial, transparent: true, depthWrite: false, color: 0xff8132, opacity: .38, blending: THREE.AdditiveBlending})
  }
  stock.cloth.onBeforeCompile = stock.clothDepth.onBeforeCompile = bannerWind
  stock.pennantDepth.onBeforeCompile=shader=>pennantWind(shader,clothTime)
  stock.glass.color.setRGB(1.38,1.18,.96)
  stock.flame.color.setRGB(3.6,2.4,1.26)
  return stock
}
