const bronze=0x98643d,gold=0xe0b46d,oak=0x825033,walnut=0x553424
const blue=0x29475a,half=Math.PI/2

// Recessed medallions in the reading room pick up the blue of the
// central rug. Stay close to the ceiling under the occupied upper floor.
function rose(b,x,z){
  b.tower('boards',walnut,x,2.415,z,.689,.077,.689)
  b.tower('brass',bronze,x,2.371,z,.606,.024,.606)
  b.tower('plaster',blue,x,2.35,z,.536,.026,.536)
  for(let i=0;i<4;i++)
    b.foliage('brass',gold,x,2.336,z,.104,.057,.477,0,0,i*Math.PI/4)
  b.tower('brass',bronze,x,2.311,z,.151,.062,.151)
}

function coffers(b,x,z,w,d,n,m){
  b.origin(x,0,z)
  b.block('plaster',0xccbea4,0,2.478,0,w,.048,d)
  const rail=(a,lateral)=>{
    const span=lateral?w:d
    for(const [h,t,breadth,y,paint] of [
      [.044,'boards',.334,2.445,oak],[.118,'boards',.194,2.409,walnut],
      [.014,'boards',.124,2.347,oak],[.01,'brass',.019,2.337,bronze]]){
      b.block(t,paint,lateral?0:a,y+(lateral?.002:0),lateral?a:0,
        lateral?span:breadth,h,lateral?breadth:span)
    }
  }
  for(let i=0;i<=n;i++)rail(w*(i/n-.5),false)
  for(let j=0;j<=m;j++)rail(d*(j/m-.5),true)
  for(let i=1;i<n;i++)for(let j=1;j<m;j++){
    const u=w*(i/n-.5),v=d*(j/m-.5)
    b.block('boards',walnut,u,2.359,v,.31,.095,.31,0,0,Math.PI/4)
    b.foliage('brass',bronze,u,2.298,v,.162,.09,.162)
  }
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    if((i+j)%2===0)rose(b,w*((i+.5)/n-.5),d*((j+.5)/m-.5))
  }
}

function readingLamp(b,lights,x,z,yaw){
  b.origin(x,0,z,yaw)
  b.block('boards',walnut,0,1.631,.413,.42,1.375,.098)
  b.block('forged',bronze,0,1.571,.466,.323,.961,.045)
  b.block('plaster',blue,0,1.571,.498,.281,.915,.029)
  for(const h of [1.076,2.068])b.block('brass',gold,0,h,.488,.367,.101,.036)
  for(const s of [-1,1]){
    b.block('brass',gold,s*.099,1.625,.517,.025,.756,.024)
    b.block('wood',oak,s*.308,2.16,.441,.643,.124,.163,s*.717)
    b.foliage('brass',gold,s*.355,2.203,.536,.086,.087,.044)
  }
  b.block('forged',bronze,0,1.31,.616,.066,.071,.337)
  b.ring('forged',bronze,0,1.186,.637,.341,.319,.222,0,0,half)
  b.tower('brass',bronze,0,1.344,.778,.331,.072,.331)
  b.tower('brass',gold,0,1.386,.778,.372,.021,.372)
  b.tower('plaster',0xffda93,0,1.462,.778,.106,.162,.106)
  b.fire('flame',0xffc473,0,1.531,.778,1.275,1.565,1.275)
  b.panel('aura',0xffc065,0,1.658,.834,.831,.893)
  lights.push(b.point(0,1.677,1.012))
}

export function readingRoom(b,lights){
  // The L-shaped south end leaves the staircase open to the floor above.
  coffers(b,2680,1566.46,15.15,12.1,5,4)
  coffers(b,2682,1575,11.1,4.97,4,2)
  for(const z of [1563,1569])readingLamp(b,lights,2672,z,half)
  readingLamp(b,lights,2688,1563,-half)
  readingLamp(b,lights,2684,1578,Math.PI)
}
