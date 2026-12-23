// The meeting room runs north from the double doors to Ian's lectern.
// Its two banks of red columns carry a separate, taller roof. Use fixed
// spans even when only a few of the 4x4 tile modules have streamed in.
import * as T from './lib/three.module.min.js'
import {roofPlans,townRoof} from './arch-roofs.js'

const sides=[-1,1],half=Math.PI/2
const oak=0x8d5435,walnut=0x583329,gilt=0xffcf77,bronze=0xba8040,iron=0x4d3831
const center=1783.5,mid=2895.5
const disc=new T.CircleGeometry(.5,48)
const slope=Math.atan2(5,8.5),rafter=Math.hypot(8.5,5)
// Close the vertical ends of the two lean-tos with right triangles.
const cheeks=sides.map(s=>{
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,s*.5,1,0],3))
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,s>0?1:0,1],2))
  g.computeVertexNormals()
  return g
})

export function retreatRoofTile({x,y,z,shape}){
  return z===5&&(x&3)===3&&(y&3)===3&&(shape===908||shape===156||shape===966)&&
    (y>=2895&&y<=2911&&x>=1763&&x<=1807||y>=2883&&y<=2891&&x>=1775&&x<=1795)
}

// A leaded wheel of coloured glass set into a stepped surround. The
// small, downward-pointing crystal repeats the emblem on the porch.
function rose(b,h,size){
  const pane=b.primitive(disc)
  pane('wood',walnut,0,h,.207,size+.58,size+.58)
  pane('brass',bronze,0,h,.219,size+.32,size+.32)
  pane('forged',iron,0,h,.225,size+.21,size+.21)
  pane('vitrail',0xffffff,0,h,.232,size,size)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    b.block('forged',iron,.323*size*Math.cos(a),h+.323*size*Math.sin(a),.263,
      size*.369,.066,.086,a)
    if(b.near)b.tower('brass',gilt,(size*.5+.183)*Math.cos(a),h+(size*.5+.183)*Math.sin(a),.269,
      .114,.097,.114,0,half)
  }
  pane('brass',gilt,0,h,.273,.347*size,.347*size)
  pane('polished',0x8e1425,0,h,.281,.296*size,.296*size)
  b.triangle('glass',0xffefcc,0,h+.054*size,.292,.221*size,.188*size,1,Math.PI)
}

function gable(b,s){
  b.origin(center,0,mid+s*15.76)
  b.block('plaster',0xe8c89a,0,3.591,0,16,2.19,.38)
  for(const face of sides){
    b.origin(center,0,mid+s*15.76,face===1?0:Math.PI)
    b.triangle('plaster',0xe8c89a,0,4.67,.19,16.68,4.874)
    b.block('wood',walnut,0,2.605,.055,16.12,.264,.538)
    b.block('wood',oak,0,2.779,.18,16.09,.11,.193)
    b.block('brass',bronze,0,2.854,.218,16,.035,.122)
    const outer=face===s
    if(s>0&&outer)rose(b,6.969,2.633)
    else rose(b,5.54,3.954)
    for(const t of sides){
      b.block('wood',walnut,t*4.25,7.005,outer?.883:.311,rafter+.341,.296,.3,-t*slope)
      b.block('brass',bronze,t*4.25,7.018,outer?1.042:.468,rafter+.297,.049,.035,-t*slope)
      b.block('wood',walnut,t*5.236,4.67,.226,5.655,.238,.224)
      for(const x of [2.56,4.9,7.384]){
        const span=6.52-x*5/8.5
        b.block('wood',walnut,x*t,2.8+span/2,.24,.218,span,.196)
        b.block('wood',oak,x*t,4.679,.315,.355,.452,.157)
      }
      b.block('wood',oak,t*3.741,5.832,.233,3.126,.143,.175,t*.815)
      b.block('wood',oak,t*6.112,3.78,.23,2.917,.118,.162,-t*.644)
    }
  }
}

// Suspended brass corona with an open centre so the ceiling and rose
// remain visible through it. One light per wheel, irrespective of detail.
function corona(b,lights){
  b.tower('forged',iron,0,5.486,0,.091,1.622,.091)
  b.tower('brass',bronze,0,4.717,0,.258,.218,.258)
  b.spire('brass',bronze,0,4.932,0,.256,.407,.256)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    const x=Math.cos(a),z=-Math.sin(a)
    if(i%2===0)b.block('forged',iron,x*.523,4.08,z*.523,1.684,.054,.054,-.897,0,a)
    const u=Math.cos(a+Math.PI/8)*.966,v=-Math.sin(a+Math.PI/8)*.966
    b.block('forged',iron,u,3.446,v,.093,.166,.832,0,0,a+Math.PI/8)
    b.block('brass',bronze,u,3.489,v,.148,.059,.856,0,0,a+Math.PI/8)
    b.tower('brass',gilt,x*1.044,3.565,z*1.044,.245,.089,.245)
    if(!b.near)continue
    b.spire('brass',bronze,x*1.044,3.329,z*1.044,.179,.406,.179,Math.PI)
    b.tower('linen',0xffe4ae,x*1.044,3.701,z*1.044,.139,.276,.139)
    b.fire('flame',0xffaf43,x*1.044,3.826,z*1.044,1.131,1.166+.124*Math.sin(i*3),1.131)
    for(const t of sides)b.panel('aura',0xffffff,x*1.044,3.917,z*1.044,.949,.954,1,0,0,t>0?0:Math.PI)
  }
  lights.push(b.point(0,3.738,0))
}

function truss(b,z,lights,lit){
  b.origin(center,0,z)
  b.block('wood',walnut,0,7.177,0,6.899,.312,.422)
  b.block('wood',oak,0,8.196,0,.345,2.151,.345)
  for(const s of sides){
    b.block('wood',walnut,s*7.492,3.618,0,.492,2.232,.464)
    b.block('wood',oak,s*7.492,2.721,0,.696,.268,.732)
    b.block('brass',bronze,s*7.492,2.886,0,.578,.076,.599)
    b.block('wood',walnut,s*3.817,6.997,0,8.919,.401,.417,-s*slope)
    b.block('wood',oak,s*1.444,8.11,0,2.791,.203,.227,s*.616)
    // Three tangents trace the curved knee rising out of the capital.
    for(const [x,h,w,a] of [[6.919,3.861,2.541,1.105],[5.481,5.67,2.291,.713],[3.43,6.801,2.648,.332]]){
      b.block('wood',oak,s*x,h,0,w,.29,.359,-s*a)
      if(b.near)for(const t of sides)b.block('brass',bronze,s*x,h,t*.183,w,.037,.02,-s*a)
    }
    b.block('wood',walnut,s*5.289,5.969,0,.249,.907,.314)
    b.block('wood',walnut,s*6.491,4.946,0,.238,1.297,.314)
  }
  // Hang over the seats. Leave the view of the rose clear from the door.
  if(lit)for(const s of sides){
    b.origin(center+4.844*s,0,z)
    corona(b,lights)
  }
}

function nave(b){
  b.origin(center,0,mid)
  b.block('wood',walnut,0,9.584,0,.379,.259,34.031)
  for(const s of sides){
    b.block('shake',0xb75237,s*4.25,7.111,0,rafter+.116,.212,33.567,-s*slope)
    b.block('boards',0x996444,s*4.25,6.93,0,rafter+.137,.152,33.588,-s*slope)
    b.block('wood',walnut,s*8.52,4.559,0,.247,.339,33.738)
    b.block('plaster',0xe1bd91,s*7.82,3.775,0,.36,2.566,31.82)
    b.block('wood',walnut,s*7.585,4.673,0,.396,.331,31.975)
    b.block('wood',walnut,s*7.715,2.583,0,.782,.292,31.986)
    b.block('brass',bronze,s*7.441,2.756,0,.227,.071,31.934)
    for(const x of [1.341,3.871,6.401]){
      b.block('wood',oak,s*x,9.252-x*5/8.5,0,.164,.248,31.667,-s*slope)
    }
    for(const z of [-9,-.5,6,11.5]){
      b.block('wood',walnut,s*7.58,3.642,z,.315,1.746,3.417)
      b.block('vitrail',0xffedbb,s*7.4,3.647,z,.087,1.499,3.214)
      for(const t of sides)b.block('wood',oak,s*7.338,3.648,z+t*.52,.159,1.572,.11)
      b.block('wood',oak,s*7.366,2.864,z,.344,.157,3.594)
      if(z>-4){
        b.block('wood',walnut,s*8.035,3.642,z,.141,1.746,3.417)
        b.block('vitrail',0xffedbb,s*8.099,3.647,z,.097,1.499,3.214)
        for(const t of sides)b.block('wood',oak,s*8.145,3.648,z+t*.52,.156,1.572,.11)
      }
    }
    // The short return wings at either side of the lectern.
    b.block('plaster',0xe4bf97,s*10,2.597,-10,4.099,.209,12.122)
    b.block('shake',0xb75237,s*10,3.584,-10,5.297,.229,12.881,-s*.432)
    b.block('wood',walnut,s*12.352,2.595,-10,.227,.247,12.881)
    b.block('wood',walnut,s*10,2.617,-10,3.991,.243,.263)
    for(const z of [-16,-4]){
      const mirror=z===-4
      const cheek=cheeks[(s>0)===mirror?0:1]
      b.primitive(cheek)('boards',oak,s*10,2.593,z,4.422,2.02,1,0,0,mirror?0:Math.PI)
      b.block('wood',oak,s*10,3.536,z+(z===-4?.39:-.39),5.468,.245,.22,-s*.432)
    }
  }
}

// Trace the stepped edge of the existing shape 27 carpet. The ground
// remains visible through the embroidery and between each lozenge.
function embroidery(b){
  const crimson=0x882033,flax=0xe6b564
  b.origin(center,0,2886.5)
  const strip=(color,y,x,z,w,d)=>b.panel('linen',color,x,y,z,w,d,1,0,-half)
  for(const s of sides){
    for(const [x,z,d] of [[3,13.5,19],[5,3.5,1],[9,0,6],[5,-3.5,1],[3,-4.5,1]]){
      strip(crimson,.013,(x-.252)*s,z,.491,d)
      strip(bronze,.015,(x-.113)*s,z,.113,d)
      strip(flax,.017,(x-.449)*s,z,.034,d)
      if(b.near)for(let i=.25;i<d;i+=.5){
        b.panel('linen',flax,(x-.299)*s,.018,z-d*.5+i,.139,.139,1,0,-half,half*.5)
      }
    }
    for(const t of sides)for(const [x,z,w] of [[7,3,4],[4,4,2]]){
      strip(bronze,.016,(x-.113)*s,(z-.113)*t,w,.113)
      strip(flax,.018,(x-.449)*s,(z-.449)*t,w,.034)
    }
  }
  for(const z of [-5,23]){
    strip(bronze,.016,0,z-Math.sign(z)*.113,5.813,.113)
    strip(flax,.018,0,z-Math.sign(z)*.449,5.113,.034)
  }
  // The medallion below the lectern echoes the rose on the north wall.
  const circle=b.primitive(disc)
  for(const [d,y,c] of [[3.11,.013,bronze],[2.889,.015,crimson],[2.337,.017,flax],[2.226,.019,0x611022]])
    circle('linen',c,0,y,3.265,d,d,1,0,-half)
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12
    b.panel('linen',flax,1.306*Math.sin(a),.018,3.265+1.306*Math.cos(a),.16,.16,1,0,-half,a+half*.5)
  }
  b.triangle('linen',flax,0,.021,2.833,1.67,1.446,1,0,-half,Math.PI)
  b.triangle('linen',0xeee0c9,0,.023,2.914,1.381,1.196,1,0,-half,Math.PI)
}

export function retreatHall(b,tile,lights,chimneys,roof,partitions){
  // Keep the dormitories under the local hipped tiles, dormers and chimneys.
  const [{finish}]=roofPlans([tile])
  for(const x of [1763,1795])townRoof(b,{x,y:2895,z:5,nx:4,ny:5,finish},roof,false,chimneys,partitions)
  nave(b)
  embroidery(b)
  for(const s of sides)gable(b,s)
  for(const z of [2883.5,2889.5,2892.5,2898.5,2904.5,2909.5])
    truss(b,z,lights,z===2892.5||z===2904.5)
}
