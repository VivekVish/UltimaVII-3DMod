import {ironShutter} from './arch-gates.js'
import {pedestal} from './relics.js'

const sides=[-1,1],half=Math.PI/2
const bronze=0x8a572d,brass=0xc49548,silver=0xbed2e4,gold=0xe9c379
const cobalt=0x1a3581,indigo=0x0c1d46,slate=0x474959,iron=0x303039

// The nine 750s have overlapping edges. Give the centre row three
// tiles and each end three and a half, so the pile has a single surface.
function carpet(b,o){
  const row=(o.y-1607)/3,col=(o.x-2121)/4
  const d=row?3.5:3
  b.origin(o.x-1.5,0,1605.5+row*3.25)
  b.panel('linen',cobalt,0,.015,0,4,d,1,0,-half)
  if(!row&&!col)return
  function edge(length){
    b.panel('linen',indigo,0,.017,0,length,.52,1,0,-half)
    b.panel('linen',brass,0,.019,.072,length,.225,1,0,-half)
    b.panel('linen',gold,0,.021,-.182,length,.052,1,0,-half)
    if(!b.near)return
    for(let i=0;i<length*4;i++){
      const x=.125+i*.25-length*.5
      b.panel('linen',bronze,x,.022,.072,.132,.132,1,half/2,-half)
      b.panel('linen',gold,x,.023,.072,.077,.077,1,half/2,-half)
    }
  }
  if(row){
    b.origin(o.x-1.5,0,1605.5+row*4.72,row<0?Math.PI:0)
    edge(4)
  }
  if(col){
    b.origin(2119.5+col*5.72,0,1605.5+row*3,col*half)
    edge(3)
  }
}

// One lift of paving, then two lifts of carved stone. Leave the square
// spiral and its inlay flush under the real, independently movable wedge.
function dais(b){
  b.shade(0,0,0,5.8,5.8)
  b.box('stone',0x968878,0,.196,0,3.94,.392,3.94)
  b.block('plaster',slate,0,.373,0,4,.088,4)
  for(let i=-1.5;i<=1.5;i++)for(let j=-1.5;j<=1.5;j++)
    b.box('plaster',((i+j)&1)?0xb6a792:0xbeb5a5,i,.454,j,.997,.092,.997)
  if(!b.near)return
  for(const s of sides){
    for(const [thickness,at] of [[.054,1.83],[.021,1.72]]){
      b.block('brass',bronze,0,.501,s*at,2*at+thickness,.003,thickness)
      b.block('brass',bronze,s*at,.501,0,thickness,.003,2*at-thickness)
    }
    for(const t of sides){
      const x=s*1.54,z=t*1.54
      b.block('brass',bronze,x,.502,z,.268,.004,.268,0,0,half/2)
      b.block('polished',indigo,x,.505,z,.203,.003,.203,0,0,half/2)
      b.block('brass',gold,x,.507,z,.093,.003,.093,0,0,half/2)
    }
  }
}

function altar(b){
  pedestal(b,false)
  if(!b.near)return
  // Fluted corner posts echo the cut brass along the facing. The blue
  // settings are fixed in the base, never a substitute for the talisman.
  for(const s of sides)for(const t of sides){
    const x=s*.827,z=t*.827
    b.tower('plaster',slate,x,.483,z,.166,.435,.166)
    for(const y of [.304,.65]){
      b.tower('brass',bronze,x,y,z,.21,.049,.21)
      b.tower('brass',gold,x,y,z,.219,.011,.219)
    }
    for(let j=0;j<3;j++){
      const a=j*half/2
      b.cylinder('brass',silver,x+s*.078*Math.sin(a),.48,z+t*.078*Math.cos(a),.022,.293,.022)
    }
    b.rock('polished',cobalt,x+s*.061,.48,z+t*.061,.102,.141,.102)
  }
}

// Each retraction frame lowers the original shutter into its sill.
// The grooves cut into the two jambs remain outside the cleared passage.
function shutter(b,o){
  b.origin(2119.5,0,1611)
  if(o.shape===876)ironShutter(b,4,2.5,o.frame)
  for(const s of sides)for(const face of sides){
    const x=s*2.172
    // The eastern jamb is a wider pillar with a flared foot and cap.
    b.box('forged',iron,x,1.25,face*.472,.341,2.5,.211)
    b.block('brass',bronze,x,1.25,face*.582,.275,2.5,.019)
    b.block('forged',slate,x,1.25,face*.596,.222,2.5,.019)
    if(!b.near)continue
    for(let j=0;j<5;j++){
      const y=.25+j*.5
      b.block('brass',brass,x,y,face*.61,.123,.123,.02,half/2)
      b.tower('brass',bronze,x,y,face*.623,.091,.024,.091,0,half)
      b.tower('brass',silver,x,y,face*.639,.054,.016,.054,0,half)
    }
  }
}

export function truthProp(b,o){
  if(o.z>1||o.x<2114||o.x>2125||o.y<1601||o.y>1611)return false
  if(o.shape===718&&o.x===2120&&o.y===1604&&o.z===1)altar(b)
  else if(o.shape===1014&&o.frame===8&&o.x===2121&&o.y===1605&&o.z===0)dais(b)
  else if(o.shape===750&&o.z===0&&[2117,2121,2125].includes(o.x)&&[1604,1607,1610].includes(o.y))carpet(b,o)
  else if((o.shape===876||o.shape===935)&&o.x===2121&&o.y===1611&&o.z===0)shutter(b,o)
  else return false
  return true
}
