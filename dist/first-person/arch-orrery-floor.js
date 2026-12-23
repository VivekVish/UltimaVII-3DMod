import * as T from './lib/three.module.min.js'

// Unroll a third of the annulus into a narrow strip. Four pairs of
// opposing rays occupy one repeat. This keeps the narrow gold fillets
// crisp without paying for a second large, mostly empty dial texture.
function inlay(g){
  let seed=755
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function rect(x,y,w,h,c){
    g.fillStyle=c
    g.fillRect(x,y,w,h)
  }
  function facet(c,...p){
    g.beginPath()
    for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
    g.closePath()
    g.fillStyle=c
    g.fill()
    g.strokeStyle='#2b241e'
    g.lineWidth=1.8
    g.stroke()
  }
  rect(0,0,2048,256,'#302d2a')
  const tile=['#396263','#30575d','#42716d','#30555a','#284b54','#326366']
  for(let i=0;i<8;i++){
    g.save()
    g.translate(256*i+128,0)
    for(let j=0;j<4;j++){
      const x=64*j-128
      rect(x+1,10,62,228,tile[Math.floor(random()*tile.length)])
      rect(x+1,11,62,2,'#86a39a')
      rect(x+1,11,2,229,'#637878')
    }
    for(const s of [-1,1]){
      g.save()
      g.scale(s,1)
      facet('#b39a73',5,233,128,32,128,233)
      facet('#e3cb99',12,233,124,59,124,233)
      facet('#654437',45,232,128,151,128,232)
      facet('#a06f44',54,232,126,162,126,232)
      facet('#233239',82,232,128,176,128,232)
      const tip=i%2?77:24
      facet('#44312a',0,tip,53,174,0,233)
      facet(s>0?'#8d542f':'#f2cf85',0,tip+10,46,173,0,223)
      facet(s<0?'#865330':'#dbad5c',0,224,46,174,0,154)
      g.restore()
    }
    if(i%2){
      g.beginPath()
      g.arc(0,48,19,0,Math.PI*2)
      g.fillStyle='#dbaf6b'
      g.fill()
      g.beginPath()
      g.arc(0,48,15,0,Math.PI*2)
      g.fillStyle='#283340'
      g.fill()
      facet('#ffe6ac',0,31,4,44,16,48,4,52,0,65,-4,52,-16,48,-4,44)
    }
    g.restore()
  }
  for(const y of [3,234]){
    rect(0,y,2048,7,'#a47240')
    rect(0,y+1,2048,3,'#ecc383')
  }
  // Fine mineral striations, mottling, then contact shade under the lip.
  for(let i=0;i<510;i++){
    let x=random()*2048,y=random()*256
    g.beginPath()
    g.moveTo(x,y)
    for(let j=0;j<23;j++){
      x+=random()*6
      y-=random()*9-2.3
      g.lineTo(x,y)
    }
    g.strokeStyle=i%3?'#1019281b':'#fff0cc21'
    g.lineWidth=random()*3
    g.stroke()
  }
  for(let i=0;i<21000;i++){
    const d=random()*4
    rect(random()*2048,random()*256,d,d,i%2?'#08121d35':'#fff7cf25')
  }
  const edge=g.createLinearGradient(0,0,0,256)
  edge.addColorStop(0,'#1919248c')
  edge.addColorStop(.07,'#19192400')
  edge.addColorStop(.7,'#18111a00')
  edge.addColorStop(1,'#151120d9')
  rect(0,0,2048,256,edge)
}

let material
export function meridianPaving(x,z,canvasMap){
  if(!material){
    const map=canvasMap(2048,256,inlay)
    if(map)map.wrapS=T.RepeatWrapping
    material=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.041,roughness:.64,metalness:.15})
  }
  // Each long point lines up with a jade stud on the native instrument.
  const count=192,geometry=new T.RingGeometry(10.49,13.23,count)
  const uv=geometry.attributes.uv
  for(let i=0;i<=count;i++){
    const u=3*i/count+1/16
    uv.setXY(i,u,0)
    uv.setXY(i+count+1,u,1)
  }
  const paving=new T.Mesh(geometry,material)
  paving.name='Orrery • meridian paving'
  paving.position.set(x,.024,z)
  paving.rotation.x=-Math.PI/2
  paving.receiveShadow=true
  return paving
}
