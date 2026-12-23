import {CircleGeometry,ExtrudeGeometry,Path,Shape,ShapeGeometry,Vector2} from './lib/three.module.min.js'

// Lapidary capitals on a fourteen-unit cap height. Subsequent outlines
// describe the islands of stone left standing in letters such as A and O.
const letters={
  A:['0,0 4,14 6,14 10,0 8,0 7,4 3,4 2,0','3.5,6 5,11 6.5,6'],
  B:['0,0 0,14 7,14 10,12 10,9 8,7 10,5 10,2 7,0','2,8 7,8 8,9 8,11 7,12 2,12','2,2 7,2 8,3 8,5 7,6 2,6'],
  C:['10,11 8,10 7,12 4,12 2,10 2,4 4,2 7,2 8,4 10,3 8,0 3,0 0,3 0,11 3,14 8,14'],
  D:['0,0 0,14 6,14 10,10 10,4 6,0','2,2 5,2 8,5 8,9 5,12 2,12'],
  E:['0,0 0,14 9,14 9,12 2,12 2,8 7,8 7,6 2,6 2,2 9,2 9,0'],
  F:['0,0 0,14 9,14 9,12 2,12 2,8 7,8 7,6 2,6 2,0'],
  G:['10,11 8,10 7,12 4,12 2,10 2,4 4,2 8,2 8,6 5,6 5,8 10,8 10,0 3,0 0,3 0,11 3,14 8,14'],
  H:['0,0 0,14 2,14 2,8 8,8 8,14 10,14 10,0 8,0 8,6 2,6 2,0'],
  I:['0,0 0,1.5 2,2 2,12 0,12.5 0,14 6,14 6,12.5 4,12 4,2 6,1.5 6,0'],
  J:['0,3 2,4 2.5,2.7 3.5,2 5,2 6,3 6,12 3,12.5 3,14 10,14 10,12.5 8,12 8,3 7,1 5.5,0 2.5,0 1,1'],
  K:['0,0 0,14 2,14 2,8 7.5,14 10,14 4,7 10,0 7.5,0 2,6 2,0'],
  L:['0,0 0,1 1,2 1,12 0,13 0,14 4,14 4,13 3,12 3,2 7,2 8,4 9,4 9,0'],
  M:['0,0 0,14 2,14 6,6 10,14 12,14 12,0 10,0 10,10 6,2 2,10 2,0'],
  N:['0,0 0,14 2,14 8,4 8,14 10,14 10,0 8,0 2,10 2,0'],
  O:['0,4 0,10 1,12 3,14 7,14 9,12 10,10 10,4 9,2 7,0 3,0 1,2','2,4.5 2.5,3 4,2 6,2 7.5,3 8,4.5 8,9.5 7.5,11 6,12 4,12 2.5,11 2,9.5'],
  P:['0,0 0,14 7,14 10,11 10,8 7,5 2,5 2,0','2,7 6,7 8,9 8,10 6,12 2,12'],
  Q:['0,3 0,11 3,14 7,14 10,11 10,3 9,2 11,-1 9,-1 8,0 3,0','2,4 4,2 6,2 5,5 7,5 8,4 8,10 6,12 4,12 2,10'],
  R:['0,0 0,14 7,14 10,11 10,8 7,5 10,0 7.5,0 4.5,5 2,5 2,0','2,7 6,7 8,9 8,10 6,12 2,12'],
  S:['0,4 1,4 2.5,2.5 4,2 6,2 7.5,2.5 8,3.5 7.5,5 6,6 2,7.5 0,9.5 0,11.5 1.5,13.5 3.5,14 6,14 9,13.5 9,10 8,10 7,11.5 5.5,12 3.5,12 2,11 2,10 3,9 8,7 10,5 10,2.5 8,0.5 6,0 3,0 0,1'],
  T:['0,14 10,14 10,12 6,12 6,0 4,0 4,12 0,12'],
  U:['0,14 3,14 3,13 2,12 2,4.5 2.5,3 4,2 6,2 7.5,3 8,4.5 8,12 7,13 7,14 10,14 10,4 9,2 7,0 3,0 1,2 0,4'],
  V:['0,14 2,14 5,4 8,14 10,14 6,0 4,0'],
  W:['0,14 2,14 4,4 6,11 8,11 10,4 12,14 14,14 11,0 9,0 7,7 5,0 3,0'],
  X:['0,0 4,7 0,14 2.5,14 5,9 7.5,14 10,14 6,7 10,0 7.5,0 5,5 2.5,0'],
  Y:['0,14 2.5,14 5,9 7.5,14 10,14 6,7 6,0 4,0 4,7'],
  Z:['0,0 0,2 7.5,12 0,12 0,14 10,14 10,12 2.5,2 10,2 10,0'],
  ':':['0,4 1.5,5.5 3,4 1.5,2.5','0,10 1.5,11.5 3,10 1.5,8.5']
}
const capitals=new Map(Object.entries(letters).map(([key,rings])=>{
  const contours=rings.map(r=>r.split(' ').map(point=>point.split(',').map(Number)))
  return [key,{contours,width:Math.max(...contours[0].map(p=>p[0]))}]
}))
const tablets=new Map()
function tablet(text){
  if(tablets.has(text))return tablets.get(text)
  const lines=text.toUpperCase().split('\n')
  if(lines.length>5||/[^ A-Z:]/.test(lines.join('')))return
  const face=new Shape([[-.584,.174],[.584,.174],[.584,.789],[-.584,.789]].map(([x,y])=>new Vector2(x,y)))
  const parts=[face]
  for(const [i,line] of lines.entries()){
    const space=i===0?3.3:2.6
    const width=char=>(capitals.get(char)?.width??5)+space
    const span=[...line].reduce((n,c)=>n+width(c),-space)
    const height=(i===0?.115:.085)+(5-lines.length)*.01
    const scale=Math.min(1.05/span,height/14)
    const y=.705-(5-lines.length)*.012-(i?(.145+(i-1)*(.101+(5-lines.length)*.022)):0)
    let x=-span*.5
    for(const char of line){
      const glyph=capitals.get(char)
      if(glyph)for(const [k,ring] of glyph.contours.entries()){
        const points=ring.map(([px,py])=>new Vector2((x+px)*scale,y+(py-7)*scale))
        if(k&&char!==':')parts.push(new Shape(points))
        else face.holes.push(new Path(points))
      }
      x+=width(char)
    }
  }
  // These openings are part of the face. The dark bed beneath them
  // shows through the stone and stays behind it even at grazing angles.
  const g=new ShapeGeometry(parts)
  tablets.set(text,g)
  return g
}

const stones=[]
function stone(frame){
  if(stones[frame])return stones[frame]
  const crown=new Shape().moveTo(-.694,.1).lineTo(-.694,.77)
  if(!frame)crown.bezierCurveTo(-.67,1.034,.67,1.034,.694,.77)
  if(frame===1)crown.lineTo(-.679,.867).lineTo(-.583,.867).lineTo(-.483,.913)
    .lineTo(-.356,.969).lineTo(.356,.969).lineTo(.483,.913).lineTo(.583,.867).lineTo(.679,.867).lineTo(.694,.77)
  if(frame===2)crown.lineTo(-.651,.828).lineTo(-.6,.816).lineTo(-.574,.859)
    .lineTo(-.435,.913).lineTo(-.418,.895).lineTo(-.331,.948).lineTo(.236,.969)
    .lineTo(.31,.928).lineTo(.411,.935).lineTo(.535,.86).lineTo(.635,.858).lineTo(.694,.77)
  crown.lineTo(.694,.1).closePath()
  return stones[frame]=new ExtrudeGeometry(crown,{depth:.236,bevelThickness:.026,
    bevelSize:.024,bevelSegments:2,curveSegments:16}).translate(0,0,-.118)
}

const shades=[0xa8a38e,0x989888,0xb8b29d,0x968e82,0xb2ad9c]
const moss=[0x6d7343,0x88875b,0x707546,0x96946c]
const lichen=new CircleGeometry(.5,10)
const p=lichen.attributes.position
p.setZ(0,.008)
for(let i=2;i<11;i+=2)p.setXYZ(i,p.getX(i)*.68,p.getY(i)*.68,0)
lichen.computeVertexNormals()
function weather(b,seed){
  let r=seed
  const random=()=>(r=(Math.imul(1664525,r)+1013904223)>>>0)/4294967296
  const patch=b.primitive(lichen)
  for(let i=0;i<4;i++){
    const x=(random()-.5)*1.50,z=.248+random()*.038
    for(let j=0;j<6;j++){
      const span=.019+random()*.052
      patch('terfinStone',moss[j%4],x+random()*.12-.06,.088,z+random()*.044-.022,
        span,span*.84,1+random(),random()*Math.PI,-Math.PI/2)
    }
  }
}

export function abbeyMemorial(b,o){
  if(!(o.x>=195&&o.x<=253&&o.y>=210&&o.y<=282)||![0,1,2].includes(o.frame))return false
  const seed=o.x*127+o.y*83
  const tint=shades[seed%shades.length]
  b.shade(0,0,0,1.97,.98)
  b.box('plaster',0x76785e,0,.045,0,1.754,.09,.674)
  b.box('plaster',0x898675,0,.114,0,1.60,.073,.458)
  b.primitive(stone(o.frame))('terfinStone',tint,0,0,0,1,1)
  if(!b.near)return true
  const panel=o.epitaph&&tablet(o.epitaph)
  if(panel){
    b.panel('terfinStone',0x34332b,0,.4815,.15,1.168,.615)
    b.primitive(panel)('terfinStone',0xd8d1bb,0,.0025,.151,1,1)
    b.primitive(panel)('terfinStone',tint,0,0,.153,1,1)
  }
  for(const s of [-1,1]){
    b.block('terfinStone',0x696856,s*.61,.482,.145,.04,.662,.012)
    b.block('terfinStone',0x696856,0,.482+s*.319,.145,1.19,.038,.012)
    b.beam('terfinStone',tint,s*.599,.482,.15,.033,.651,.034)
    b.beam('terfinStone',tint,0,.482+s*.319,.15,1.18,.026,.034)
    b.block('terfinStone',0x736e5b,s*.24,.867,.146,.26,.006,.006)
    b.block('terfinStone',0x736e5b,s*.097,.867,.146,.022,.022,.006,Math.PI/4)
  }
  b.block('terfinStone',0x555344,0,.867,.146,.068,.068,.006,Math.PI/4)
  b.block('terfinStone',tint,0,.867,.151,.047,.047,.006,Math.PI/4)
  weather(b,seed)
  return true
}
