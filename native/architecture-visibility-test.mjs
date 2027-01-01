// node native/architecture-visibility-test.mjs. Submit the real architecture
// batches to an isolated, hidden DX12 device. Unique flat colours make two
// finishes competing for the same depth visible when draw order is reversed.
import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {Window} from 'happy-dom'
import {registerModules} from './modules.mjs'
import {loadBinary} from './binaries.mjs'

registerModules(resolve(import.meta.dirname,'../dist'))
const side=256
const ui=new Window({width:side,height:side})
Object.assign(globalThis,{window:ui,self:ui,document:ui.document})
const T=await import('./three.mjs')
const {installRenderer}=await import('./renderer.mjs')
const {planArchitecture}=await import('../dist/first-person/arch-layout.js')
const {gateRecess}=await import('../dist/first-person/arch-details.js')
const {batchGeometry}=await import('../dist/first-person/arch-geometry.js')
const {gateOccluders}=await import('../dist/first-person/interaction.js')
const {prepareSigns}=await import('../dist/first-person/signs.js')
const {townMesh}=await import('../dist/first-person/town-mesh.js')
const {tableSetting}=await import('../dist/first-person/provisions.js')
const player=loadBinary('player.node')
let renderer,device
before(()=>{
  const deviceName=player.init(side,side,1,readFileSync(new URL('world.hlsl',import.meta.url),'utf8'))
  device=installRenderer(player,{deviceName,onFrame(){}})
  const canvas=document.createElement('canvas')
  canvas.id='world'
  canvas.width=canvas.height=side
  renderer=new T.WebGLRenderer({canvas,antialias:false})
  assert.ok(renderer.isDirectX12)
})
after(async()=>{
  renderer.dispose()
  player.close()
  await ui.happyDOM.close()
})

function compare(scene,camera){
  function draw(order){
    scene.children.forEach((mesh,i)=>mesh.renderOrder=order*i)
    renderer.render(scene,camera)
    device.display()
    return player.present(1)
  }
  const a=draw(1),b=draw(-1)
  let changed=0
  for(let i=0;i<a.length;i+=4)
    if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])changed++
  return {changed,pixels:a}
}
function dispose(scene){
  for(const mesh of scene.children){
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
}
const orthographic=()=>new T.OrthographicCamera(-2.4,2.4,2.4,-2.4,.045,135)

test('The order comparison detects a pair of overlapping faces',()=>{
  const scene=new T.Scene(),camera=orthographic()
  camera.position.z=3
  for(const color of [0xff0000,0x00ff00])
    scene.add(new T.Mesh(new T.PlaneGeometry(4,4),new T.MeshBasicMaterial({color})))
  assert.ok(compare(scene,camera).changed>side*side/2)
  dispose(scene)
})

const piece=(shape,w=4,h=5,d=1,x=1620,y=1232,z=0)=>({shape,w,d,h,x,y,z,frame:0,name:'',solid:1})

function bounds(batches,finish){
  const geometry=batchGeometry(batches.find(b=>b.finish===finish))
  geometry.computeBoundingBox()
  geometry.dispose()
  return geometry.boundingBox
}

test('Fortress gateways leave the original wall walks and all four lanes underneath open',()=>{
  const gates=[
    [937,1219,0], // Castle Britannia
    [1017,2111,0],[1091,2217,1],[1017,2323,0], // Trinsic
    [1465,2787,0],[1769,2935,0], // Serpent’s Hold and the Meditation Retreat
    [2723,1561,1],[2735,1561,1],[2729,1555,0],[2729,1567,0] // Lycaeum
  ]
  for(const [x,y,frame] of gates){
    const gate={...piece(257,4,1,4,x,y,4),frame}
    const top=(gate.z+gate.h)/2
    const objects=[gate]
    if(x===2735){
      const board={...piece(379,1,1,1,x,1559,4),quality:52,solid:0}
      objects.push(board)
      prepareSigns(objects,new Map([['379:52','Gateway']]))
      assert.equal(board.sign.cz,y-1.5,'board centered over the east entrance')
      assert.ok(board.sign.cx>x+.88&&!board.sign.back,'lettering faces out past the keystone')
    }
    const {batches}=planArchitecture(objects,{x,y,z:5,map:0,radius:52,objects})
    assert.equal(bounds(batches,'plaster').max.y,top,'deck at lift five')
    // Sentri's helmet reaches 2.11 units. Sweep above the whole party
    // across the seams between tiles as well as their centers.
    const clearance=2.16
    const passage=new T.Box3().setFromCenterAndSize(new T.Vector3(x-1.5,clearance/2,y-1.5),
      new T.Vector3(frame?6:3.6,clearance,frame?3.6:6))
    const triangle=new T.Triangle()
    for(const batch of batches){
      if(batch.finish==='aura'||batch.finish==='shadow')continue
      const geometry=batchGeometry(batch),index=geometry.index
      geometry.computeBoundingBox()
      assert.ok(geometry.boundingBox.max.y<=top,`${batch.finish} above the deck at ${x},${y}`)
      for(let i=0;i<index.count;i+=3){
        triangle.setFromAttributeAndIndices(geometry.attributes.position,index.getX(i),index.getX(i+1),index.getX(i+2))
        if(passage.intersectsTriangle(triangle))assert.fail(`${batch.finish} in the passage at ${x},${y}`)
      }
      geometry.dispose()
    }
    const arches=gateOccluders(gate)
    const deck=arches.find(({o})=>o===gate)?.box
    assert.equal(deck?.max.y,top,'walk remains a placement surface')
    assert.ok(Math.abs(deck.min.y-bounds(batches,'masonry').min.y)<.00001,'solid deck underside matches the stone')
    assert.ok(arches.some(({box})=>box.min.y<.1),'ground floor jambs')
    assert.ok(arches.every(({box})=>box.max.y<=top),'no invisible piers above the arch')
    assert.ok(arches.every(({box})=>!box.intersectsBox(passage)),'clear sight through the outer lanes')
    const {position,index}=townMesh(objects)
    assert.ok(position.every((v,i)=>i%3!==1||v<=top),'distant skyline stays open')
    const points=new T.BufferAttribute(position,3)
    for(let i=0;i<index.length;i+=3){
      triangle.setFromAttributeAndIndices(points,index[i],index[i+1],index[i+2])
      assert.ok(!passage.intersectsTriangle(triangle),'distant arch clears all four lanes')
    }
  }
})

test('The Retreat keeps its original parapet and independently moving grille',()=>{
  const gate=piece(257,4,1,4,1769,2935,4)
  const parapet={...piece(896,4,3,1,1769,2935,5),frame:2}
  const objects=[gate,parapet]
  const {batches}=planArchitecture(objects,{x:1767,y:2933,z:5,map:0,radius:52,objects})
  const cap=bounds(batches,'plaster').max.y
  assert.ok(cap>3.7&&cap<4,'crenellations remain above the deck')
  const leaf={...piece(270,4,5,1,1769,2935),frame:6,door:1}
  const closed=planArchitecture([leaf]).batches
  assert.ok(bounds(closed,'forged').max.y>2.4,'closed gate retains its bars')
  const open=planArchitecture([{...leaf,shape:376,frame:5,w:1,d:4}]).batches
  const bars=bounds(open,'forged')
  assert.ok(bars.max.x-bars.min.x<.5&&bars.max.z-bars.min.z>3.5,'open gate swings against the pier')
})

test('The upstairs Lycaeum tapestry hangs between the west wall and the grandfather clock',()=>{
  const objects=[piece(293,1,4,4,2692,1561,6),piece(910,1,5,2,2692,1559,6),
    {...piece(879,1,5,1,2692,1560,6),frame:3},piece(366,1,5,3,2692,1563,6),
    piece(869,4,5,1,2691,1560,6)]
  const clock=piece(252,1,4,1,2693,1560,6)
  for(const distance of [0,30]){
    const state={x:2695+distance,y:1560,z:6,map:0,radius:52,objects}
    const {batches}=planArchitecture(objects,state)
    // Keep the clock's brass fittings out of the rod measurement.
    const back=bounds(planArchitecture([clock],{...state,objects:[clock]}).batches,'wood').min.x
    const wall=bounds(batches,'stone'),cloth=bounds(batches,'tapestry'),rod=bounds(batches,'brass')
    assert.ok(cloth.min.x>wall.max.x&&cloth.max.x<back,'cloth clears the pillar and clock')
    assert.ok(rod.min.x>2692.5&&rod.max.x<back,'rod stays on the room side')
    assert.ok(cloth.min.z<1558&&cloth.max.z>1561,'spans both wall sections')
  }
})

test('Lord British’s musket rests along the Royal Museum pedestal and fits its target',()=>{
  const stand=piece(898,3,2,1,924,1324)
  const musket={...piece(278,5,1,1,925,1324,1),movable:1}
  const objects=[musket,stand]
  // At this distance the pedestal omits its polished ornaments, leaving
  // only the musket in the polished batch.
  const state={x:895,y:1324,z:0,map:0,radius:52,objects}
  const {batches}=planArchitecture(objects,state)
  const cap=bounds(batches,'plaster'),gun=bounds(batches,'polished')
  assert.ok(gun.min.y>=cap.max.y&&gun.min.y-cap.max.y<.02,'rests on the top slab')
  assert.ok(gun.max.x-gun.min.x>1.2&&gun.max.z-gun.min.z<.3,'aligned with the long edge')
  const {dx,base,width,height,depth}=tableSetting(musket,objects)
  const target=new T.Box3().setFromCenterAndSize(
    new T.Vector3(musket.x+dx,base+height/2,musket.y),new T.Vector3(width,height,depth))
  assert.ok(target.containsBox(gun))
  assert.equal(tableSetting(musket,[musket]),undefined)
  assert.equal(tableSetting({...musket,z:0},objects),undefined)
  assert.equal(musket.z,1)
})

function inspect(label,o,roof){
  const {x,y,z,w,d,h}=o,objects=[o]
  if(roof)objects.push(piece(roof,4,1,4,x,y,5))
  const height=h/2-(o.shape===257?gateRecess:0)
  const centre=new T.Vector3(x-(w-1)/2,(z+h-height)/2,y-(d-1)/2)
  // Generate at each detail level, then inspect at the same scale.
  for(const distance of [0,30]){
    const scene=new T.Scene()
    const state={x:x+distance,y,z:0,map:0,radius:52,objects}
    for(const batch of planArchitecture(objects,state).batches){
      if(batch.finish==='shadow'||batch.finish==='aura')continue
      const color=new T.Color().setHSL(scene.children.length*.618%1,1,.5)
      scene.add(new T.Mesh(batchGeometry(batch),new T.MeshBasicMaterial({color})))
    }
    assert.ok(scene.children.length>=2,label)
    for(const [face,v] of Object.entries({top:[0,1,0],base:[0,-1,0],end:[1,0,0],front:[0,0,1],angle:[1,1,2]})){
      const camera=face==='angle'?new T.PerspectiveCamera(65,1,.045,135):orthographic()
      camera.position.copy(centre).addScaledVector(new T.Vector3(...v).normalize(),6)
      if(!v[0]&&!v[2])camera.up.set(0,0,-1)
      camera.lookAt(centre)
      const {changed,pixels}=compare(scene,camera)
      const view=label+' at '+distance+' tiles, '+face
      // A bevel touching a rail can share a raster sample at an angle.
      assert.ok(changed<=(face==='angle'?3:0),view+' changed '+changed+' pixels')
      // Shortened cores must still join their caps without holes.
      if(face==='front'&&o.shape!==852){
        const marginX=Math.ceil(side*(.5-(w-.25)/9.6)),marginY=Math.ceil(side*(.5-(height-.12)/9.6))
        for(let j=marginY;j<side-marginY;j++)for(let i=marginX;i<side-marginX;i++){
          const k=4*(j*side+i)
          assert.ok(pixels[k]+pixels[k+1]+pixels[k+2]>0,view)
        }
      }
    }
    dispose(scene)
  }
}

test('Stone walls, stairs and fortress caps keep a single visible finish',()=>{
  inspect('wall',piece(151))
  inspect('pier',piece(151,1))
  inspect('stairs',piece(385,4,1))
  inspect('battlement',piece(852,4,3))
  inspect('fortress',piece(191,4,5,4))
  inspect('fortress gateway',piece(257,4,1,4,937,1219,4))
  inspect('library gateway',{...piece(257,4,1,4,2723,1561,4),frame:1})
})
test('Stone and timber edges keep their geometry and shading as the survey moves eight tiles',()=>{
  for(const o of [piece(903,4,3),piece(192,4,5,4),piece(151),piece(355)]){
    const survey=distance=>planArchitecture([o],{x:o.x,y:o.y-distance,z:0,map:0,radius:52,objects:[o]}).batches
    const near=survey(20),far=survey(28)
    assert.equal(near.length,far.length)
    for(const batch of near){
      const other=far.find(b=>b.finish===batch.finish)
      assert.ok(other)
      assert.equal(batch.vertexData.length,other.vertexData.length,'shape '+o.shape+' '+batch.finish)
      assert.deepEqual(batch.vertexData,other.vertexData)
      assert.deepEqual(batch.indexData,other.indexData)
    }
  }
})
test('Timber bays, closed doors and window frames hide their panel edges',()=>{
  inspect('timber',piece(355))
  inspect('post',piece(355,1))
  inspect('door',piece(211))
  inspect('stone window',piece(732,4,3))
  inspect('Trinsic window',piece(732,4,3,1,1065,2180))
})
test('Closed shutters cover the bay from post to post, including at an angle',()=>{
  // The last bay has Moonglow's one-lift overlap with the wall below.
  for(const [vertical,lift] of [[false,2],[true,2],[false,1]]){
    const [closed,open,sill]=vertical?[291,322,374]:[290,372,358]
    const w=vertical?1:4,d=vertical?4:1
    for(const shape of [closed,open])for(const distance of [0,30]){
      const shutter=piece(shape,w,3,d,1620,1232,lift)
      const {x,y}=shutter
      const objects=[shutter,piece(sill,w,2,d),
        ...[-4,1].map(i=>piece(497,1,5,1,vertical?x:x+i,vertical?y+i:y))]
      const scene=new T.Scene()
      const state={x:x+distance,y,z:0,map:0,radius:52,objects}
      for(const batch of planArchitecture(objects,state).batches){
        if(batch.finish!=='shadow')scene.add(new T.Mesh(batchGeometry(batch),new T.MeshBasicMaterial()))
      }
      const centre=new T.Vector3(x-(w-1)/2,1.75,y-(d-1)/2)
      for(const slope of [0,-.35,.35]){
        // Project the whole opening and a sliver of each post onto the image.
        const half=2.1/Math.hypot(1,slope)
        const camera=new T.OrthographicCamera(-half,half,.75,-.75,.045,135)
        camera.position.copy(centre).add(vertical?new T.Vector3(3,0,3*slope):new T.Vector3(3*slope,0,3))
        camera.lookAt(centre)
        const {pixels}=compare(scene,camera)
        const view='shape '+shape+' at lift '+lift+', distance '+distance+', slope '+slope
        if(shape===closed){
          for(let i=0;i<pixels.length;i+=4)if(!pixels[i])assert.fail(view+' has a gap at pixel '+i/4)
        }else assert.equal(pixels[4*(side/2*side+side/2)],0,view+' should be open')
      }
      dispose(scene)
    }
  }
})
test('Roof-specific facades leave no competing trim at wall ends',()=>{
  for(const roof of [156,170]){
    inspect('wall under roof '+roof,piece(151),roof)
    inspect('pier under roof '+roof,piece(151,1),roof)
  }
})
