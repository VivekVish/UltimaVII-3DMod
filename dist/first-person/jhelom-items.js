import {CanvasTexture,CylinderGeometry,DoubleSide,ExtrudeGeometry,MeshStandardMaterial,PlaneGeometry,
  Shape,SRGBColorSpace} from './lib/three.module.min.js'

const gold=0xe0a540,light=0xffda82,bronze=0x965514,sides=[-1,1],half=Math.PI/2

// Shape 286 seen head-on. The original diagonal silver sword lies over
// a scarlet heart, inside gold and red borders on a purple field.
function embroidery(){
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=896
  const g=canvas.getContext('2d')
  const thread='#f8b641',pale='#ffe09a',shadow='#4b1123'
  function path(d,fill,edge,width){
    const p=new Path2D(d)
    if(fill){g.fillStyle=fill;g.fill(p)}
    if(edge){g.lineWidth=width;g.strokeStyle=edge;g.stroke(p)}
  }
  const field=g.createRadialGradient(480,395,120,512,448,610)
  field.addColorStop(0,'#95118c')
  field.addColorStop(1,'#360b46')
  g.fillStyle=field
  g.fillRect(0,0,1024,896)
  g.lineJoin='round'
  for(let y=52;y<864;y+=64)for(let x=64;x<992;x+=64){
    g.save()
    g.translate(x+(y%128===52?32:0),y)
    path('M0 -28L28 0L0 28L-28 0Z M0 -10L6 0L0 10L-6 0Z',null,'#ffe4b714',2)
    g.restore()
  }
  for(const [inset,width,color] of [[34,68,'#9e0a26'],[27,27,'#ce1530'],[68,26,shadow],
      [68,18,'#ca7520'],[62,4,pale],[74,3,thread],[6,5,thread],[86,3,thread]]){
    g.lineWidth=width
    g.strokeStyle=color
    g.strokeRect(inset,inset,1024-2*inset,896-2*inset)
  }
  g.setLineDash([9,5])
  g.strokeStyle=pale
  g.lineWidth=3
  g.strokeRect(17,17,990,862)
  g.strokeRect(42,42,940,812)
  g.setLineDash([])
  for(const x of [68,956])for(const y of [68,828]){
    g.save()
    g.translate(x,y)
    path('M0 -46L46 0L0 46L-46 0Z','#99341c',pale,5)
    path('M0 -26L8 -8L26 0L8 8L0 26L-8 8L-26 0L-8 -8Z',thread,pale,2)
    g.restore()
  }
  const red=g.createLinearGradient(308,194,665,704)
  red.addColorStop(0,'#ff6373')
  red.addColorStop(.25,'#f71f40')
  red.addColorStop(.7,'#db041b')
  red.addColorStop(1,'#7c071b')
  const heart='M512 266 C410 139 226 195 226 348 C226 492 398 575 512 724 C622 587 798 498 798 348 C798 195 614 139 512 266Z'
  path(heart,red,shadow,24)
  path(heart,null,thread,8)
  g.setLineDash([9,7])
  path(heart,null,pale,4)
  g.setLineDash([])
  path('M252 347Q273 167 474 253Q294 203 252 347Z','#ffabb1')
  g.save()
  g.translate(509,442)
  g.rotate(.816)
  const blade='M0 -447L55 -325L65 142H-65L-55 -325Z'
  path(blade,'#9dabc6',shadow,22)
  path('M0 -446L0 142H-52L-42 -325Z','#f7f6ec')
  path('M0 -411L16 -311L18 142H0Z','#505672')
  path(blade,null,'#fffdf0',7)
  path('M-28 130H28L20 319H-20Z','#56241c',shadow,15)
  for(let y=177;y<313;y+=21)path('M-21 '+y+'l42 -12',null,'#d18a38',7)
  const guard='M-166 94Q0 145 166 94L166 146Q0 201 -166 146Z'
  path(guard,'#b06123',shadow,17)
  path(guard,null,thread,8)
  path('M-158 105Q0 152 158 105',null,pale,6)
  for(const y of [142,332]){
    g.save()
    g.translate(0,y)
    path('M0 -40L40 0L0 40L-40 0Z','#c77b22',shadow,12)
    path('M0 -36L36 0L0 36L-36 0Z',null,thread,6)
    path('M0 -23L23 0L0 23L-23 0Z',pale)
    g.restore()
  }
  g.restore()
  // Alternating warp and weft stay in the UVs as the cloth folds.
  for(let y=1;y<896;y+=4){
    g.fillStyle='#24081332'
    g.fillRect(0,y,1024,1)
    g.fillStyle='#ffedbf26'
    for(let x=y%8;x<1024;x+=8)g.fillRect(x,y+1,4,2)
  }
  const map=new CanvasTexture(canvas)
  map.colorSpace=SRGBColorSpace
  map.anisotropy=4
  return map
}

let silk,cloth,token,tassel
export function honorSilk(){
  return silk??=new MeshStandardMaterial({side:DoubleSide,roughness:.83,
    map:typeof document==='undefined'?null:embroidery()})
}

function fold(x,t){
  return [x,2.035-t*(1.695+.042*(1-x*x)+.019*Math.sin(x*9)),
    .044+t*(.109*Math.sin(x*8+t)+.036*Math.sin(x*16-2*t))]
}
function drape(){
  const mesh=new PlaneGeometry(2,1,40,16)
  const p=mesh.attributes.position
  for(let i=0;i<p.count;i++)p.setXYZ(i,...fold(p.getX(i),.5-p.getY(i)))
  mesh.computeVertexNormals()
  return mesh
}

export function drawHonorFlag(b,placed){
  // A discreet stand supports the hanging cord when the player puts the
  // flag down. Only the portable textile and its rod appear in the pack.
  if(placed){
    b.shade(0,0,0,1.26,.85)
    b.cylinder('iron',0x332935,0,.044,-.17,.6,.088,.6)
    b.cylinder('brass',bronze,0,.097,-.17,.41,.03,.41)
    b.cylinder('iron',0x4c3832,0,1.25,-.17,.074,2.32,.074)
    b.cylinder('brass',bronze,0,2.408,-.076,.052,.29,.052,0,half)
  }
  b.primitive(cloth??=drape())('honorSilk',0xffffff,0,0,0,1,1,1)
  b.cylinder('wood',0x793517,0,2.045,0,.092,2.41,.092,half)
  b.cylinder('linen',0xa61427,0,2.045,0,.124,2,.124,half)
  b.ring('brass',light,0,2.405,0,.125,.125,.105)
  for(const s of sides){
    b.cylinder('brass',gold,s*1.045,2.045,0,.132,.062,.132,half)
    b.cylinder('brass',bronze,s*1.139,2.045,0,.139,.057,.139,half)
    b.ball('brass',gold,s*1.21,2.045,0,.151,.16,.16)
    b.cylinder('linen',gold,s*.55,2.22,0,.036,1.112,.036,s*1.26)
    if(!b.near)continue
    b.ring('brass',light,s*1.067,2.045,0,.145,.145,.084,0,0,half)
    b.cylinder('linen',light,s*.55,2.226,.011,.013,1.112,.013,s*1.26)
  }
  // Tie the fringe to the actual lower edge, including its shallow sag.
  const n=b.near?43:19
  const tuft=b.primitive(tassel??=new CylinderGeometry(.21,.49,1,6))
  for(let i=0;i<n;i++){
    const [x,y,z]=fold((2*i+1)/n-1,1),len=.176+.022*Math.cos(i*4.5)
    tuft('linen',i%2?gold:0xf6c655,x,y-len*.46,z,1.98/n,len,1.98/n)
    if(b.near)b.tower('brass',i%3?light:gold,x,y-.014,z,.043,.036,.043)
  }
  b.cylinder('linen',gold,-1.089,1.388,0,.032,1.324,.032)
  tuft('linen',gold,-1.089,.594,0,.135,.305,.135)
  b.ball('brass',light,-1.089,.735,0,.105,.124,.105)
}

// The two 921 sprites are single-colour squares with a bright corner.
// Clip the corners and bevel both faces so they catch the light even
// at inventory scale. They share the same die and carry no denomination.
function blank(){
  const outline=new Shape()
  outline.moveTo(-.38,-.45)
  for(const [x,y] of [[.38,-.45],[.45,-.38],[.45,.38],[.38,.45],
    [-.38,.45],[-.45,.38],[-.45,-.38]])outline.lineTo(x,y)
  outline.closePath()
  return new ExtrudeGeometry(outline,{depth:.9,bevelThickness:.05,bevelSize:.05,bevelSegments:1})
    .translate(0,0,.05).rotateX(-half)
}

export function drawBettingMarker(b,frame){
  const [edge,tint,glint]=frame?[0x740920,0xdb152e,0xff7575]:[0x171666,0x233ddc,0x899bff]
  const layer=b.primitive(token??=blank())
  b.shade(0,-.012,0,.213,.213)
  layer('polished',edge,0,0,0,.15,.025,.15)
  layer('polished',glint,0,.01,0,.151,.004,.151)
  layer('polished',tint,0,.022,0,.146,.008,.146)
  if(!b.near)return
  layer('polished',glint,0,.029,0,.128,.002,.128)
  layer('polished',tint,0,.03,0,.121,.003,.121)
  layer('polished',edge,0,.032,0,.075,.003,.075,0,0,half/2)
  layer('polished',glint,0,.034,0,.064,.003,.064,0,0,half/2)
  layer('polished',tint,0,.036,0,.056,.003,.056,0,0,half/2)
}
