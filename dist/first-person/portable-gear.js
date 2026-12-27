// Reuse the party's painted models for dropped equipment, inventory
// tiles and inspection. Keep bespoke quest props in their own builders.
import {arcArt,heldItem,quiverArt,sparkPieces,restingSword,restingStaff} from './arms-art.js'

const crest=new Set([543,572,578,609,663])
const bundle=new Set([417,554,556,558,560,568,722,723,948])
const arc=new Set([597,598,606,647])
const prop=new Set([278,547,548,549,550,551,552,553,559,561,562,563,564,565,567,581,589,590,591,592,
  593,596,599,601,602,603,605,608,614,615,618,620,622,625,626,629,630,635,636,637,659,698,703,707,792,885,947])
const models=new Map()
let spark

export function gearModel(shape) {
  return shape===474||crest.has(shape)||arc.has(shape)||bundle.has(shape)||prop.has(shape)
}

function laidDown(shape){
  const mesh=arc.has(shape)?arcArt(shape,false):bundle.has(shape)?quiverArt(shape,false):
    heldItem(shape,false,crest.has(shape))
  const g=mesh.geometry
  mesh.material.dispose()
  g.morphAttributes={}
  g.userData.bakedPaint=true
  // Centre the footprint on the tile, laying the decorated face up.
  if(crest.has(shape)){
    g.rotateX(Math.PI/2)
    if(shape===609)g.rotateY(Math.PI)
  }
  else if(arc.has(shape)){
    if(shape===597||shape===606)g.rotateZ(Math.PI/2)
  }else if(!bundle.has(shape))g.rotateX(-Math.PI/2)
  g.center()
  g.computeBoundingBox()
  const {min,max}=g.boundingBox
  const scale=crest.has(shape)?1.63:bundle.has(shape)?1.28:Math.min(1.45,1.23/Math.max(max.x-min.x,max.z-min.z))
  g.translate(0,-min.y,0).scale(scale,scale,scale)
  return g
}

export function portableGear(b,o){
  const shape=o.shape
  if(!gearModel(shape))return false
  if(shape===553){
    restingStaff(b)
    return true
  }
  if(shape===707){
    restingSword(b,true,15)
    return true
  }
  if(shape===474){
    if(!spark)spark=sparkPieces().map(g=>{
      g.userData.bakedPaint=true
      return g.rotateX(-Math.PI/2).translate(0,.013,-.22)
    })
    for(const piece of spark)b.primitive(piece)('polished',0xffffff,0,0,0,1.5,1.5,1.5,0,0,-.59)
    b.shade(0,0,0,.42,.66)
    return true
  }
  if(!models.has(shape))models.set(shape,laidDown(shape))
  const draw=b.primitive(models.get(shape))
  // 948 is the triple projectile. Actual crossbow stacks are 723 and 417.
  const n=shape===948?3:bundle.has(shape)?Math.min(b.near?5:2,o.quantity||1):1
  for(let i=0;i<n;i++) {
    const k=i-(n-1)/2
    draw('polished',0xffffff,k*.049,.009,0,1,1,1,0,0,-.62+k*.071)
  }
  b.shade(0,0,0,crest.has(shape)?.98:.69,crest.has(shape)?.98:.72)
  return true
}
