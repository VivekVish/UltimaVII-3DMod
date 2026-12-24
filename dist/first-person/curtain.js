import {BoxGeometry,Box3,Vector3} from './lib/three.module.min.js'

// Usecode 0291 and 02a6 toggle the two orientations of the same six
// curtains. In each pair the even frame is drawn apart and the odd one closed.
export function isCurtain(o){
  return (o?.shape===657||o?.shape===678)&&!o.actor&&Number.isInteger(o.frame)&&
    o.frame>=0&&o.frame<12&&Math.max(o.w,o.d)===4&&Math.min(o.w,o.d)===1&&o.h===5
}

const cloth=[0x823784,0x9a302d,0x336044,0x344583,0x48433f,0x986443]
function panels(o){
  // Local x, centre height, width and drop. Keep the rail and upper
  // valance reachable while standing between either pair of folds.
  const top=[0,2.23,4,.54]
  return o.frame&1?[top,[0,1.05,3.8,1.98]]:
    [top,[-1.34,1.05,1.12,1.98],[1.34,1.05,1.12,1.98]]
}

export function curtainBoxes(o){
  if(!isCurtain(o))return
  const vertical=o.d>o.w,x=o.x-(o.w-1)/2,z=o.y-(o.d-1)/2
  return panels(o).map(([u,y,w,h])=>new Box3().setFromCenterAndSize(
    new Vector3(x+(vertical?0:u),o.z*.5+y,z+(vertical?u:0)),
    new Vector3(vertical?.24:w,h,vertical?w:.24)))
}

// Both faces of the hem follow the folds exactly, even from underneath.
const folds=new Map()
function panel(count,hem=false){
  const key=hem?-count:count
  if(folds.has(key))return folds.get(key)
  const g=new BoxGeometry(1,1,1,6*count,hem?1:4,1),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),u=x+.5
    const wave=Math.sin(u*count*Math.PI*2+.34*Math.sin(12*u))
    p.setXYZ(i,x,y,p.getZ(i)*(hem?.034:.028)+.064*wave)
  }
  g.computeVertexNormals()
  folds.set(key,g)
  return g
}

export function curtain(b,o){
  if(!isCurtain(o))return false
  const pieces=panels(o)
  const dye=cloth[o.frame>>1]
  b.cylinder('brass',0xc69448,0,2.45,0,.055,4,.055,Math.PI/2)
  for(const side of [-1,1])b.ball('brass',0xc69448,1.94*side,2.45,0,.112,.10,.112)
  for(const [x,y,w,h] of pieces){
    const upper=y>2,n=x?6:15
    const width=upper?3.82:w
    b.primitive(panel(n))('linen',dye,x,upper?2.198:y,0,width,upper?.476:h)
    if(b.near)b.primitive(panel(n,true))('linen',0xd6a86d,x,y-h/2+.06,0,width,.023)
  }
  return true
}
