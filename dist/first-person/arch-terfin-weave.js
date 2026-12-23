// Three intersecting circles and a pair of folded wings. The northern
// hall has blue, red and black hangings. Draxinusom uses the black weave.
export function terfinWeave(g,random,field,rug) {
  const gold='#c58d41',light='#ffdb86',bronze='#92552a',ink='#190f15'
  const line=(path,colour,width)=>{
    g.strokeStyle=colour
    g.lineWidth=width
    g.stroke(path)
  }
  const shape=(d,colour,edge,width=1)=>{
    const path=new Path2D(d)
    if(colour){g.fillStyle=colour;g.fill(path)}
    if(edge)line(path,edge,width)
  }
  const circle=(x,y,r,colour,width)=>{
    g.beginPath()
    g.arc(x,y,r,0,Math.PI*2)
    g.lineWidth=width
    g.strokeStyle=colour
    g.stroke()
  }
  g.fillStyle=field
  g.fillRect(0,0,512,512)
  g.translate(256,256)
  // A repeating palm border, doubled back at the four corners.
  for(let side=0;side<4;side++){
    for(const [offset,w,dye] of [[2,4,ink],[5,2,gold],[9,2,light],[34,3,gold],[38,1,light],[44,2,bronze]]){
      g.fillStyle=dye
      g.fillRect(offset-256,offset-256,512-offset*2,w)
    }
    for(let i=-7;i<=7;i++){
      g.save()
      g.translate(i*30,-234)
      shape('M-14 0L-3 -7L0 0L3 -7L14 0L3 7L0 0L-3 7Z',gold)
      shape('M0 -9L3 0L0 9L-3 0Z',light)
      g.restore()
    }
    g.save()
    g.translate(-234,-234)
    shape('M-11 0L-4 -4L0 -11L4 -4L11 0L4 4L0 11L-4 4Z',light)
    g.restore()
    g.rotate(Math.PI/2)
  }
  g.save()
  if(!rug)g.scale(1,2)
  // Radiating stitches, with a small gap to the plain inner guard.
  for(let i=0;i<72;i++){
    g.rotate(Math.PI/36)
    const len=i%6===0?1:i%2===0?.81:.61
    g.save()
    g.scale(1,rug?len*2:len)
    shape('M-3 61L0 100L3 61Z',i%6===0?gold:bronze)
    g.restore()
  }
  if(!rug)for(const s of [-1,1]){
    g.save()
    g.scale(s,1)
    shape('M49 27Q75 -39 206 -84L184 -43Q171 -58 152 -32Q135 -48 114 -14Q102 -26 49 27Z',ink,gold,2)
    shape('M52 22Q90 -41 199 -79Q105 -38 56 28Z',light)
    shape('M63 33Q119 -31 185 -54Q149 -36 146 -16Q127 -32 63 33Z',gold)
    shape('M78 35Q130 -14 183 -24L162 -4L180 7Q123 -2 78 35Z',bronze,gold,1.3)
    shape('M94 39Q150 6 191 19L166 26L175 44Q137 27 94 39Z',gold)
    shape('M117 52Q139 35 162 50L156 61L165 72Q154 64 117 52Z',bronze,light)
    shape('M49 29Q142 108 198 47M51 34Q123 105 171 83',null,gold,1.5)
    g.restore()
  }
  if(rug)g.scale(2.5,2.5)
  for(const [radius,colour,width] of [[66,ink,12],[68,gold,3],[64,light,1],[60,bronze,2]])
    circle(0,0,radius,colour,width)
  for(let i=0;i<3;i++){
    circle(0,-21,32,ink,10)
    circle(0,-21,32,gold,6)
    circle(0,-21,32,light,1.1)
    shape('M0 -60L6 -53L0 -46L-6 -53Z',gold,light)
    g.rotate(Math.PI*2/3)
  }
  shape('M0 -11L6 0L0 11L-6 0Z',light)
  g.restore()
  // Weft and warp have different spacing on a runner and a hanging.
  for(let i=0;i<768;i++){
    g.fillStyle=random()<.5?'#08051243':'#e2be9418'
    g.fillRect(-256+i/1.5,-256,.42,512)
    if(!rug&&i%2)continue
    g.fillStyle=random()<.5?'#120c1940':'#ffe3bf1a'
    g.fillRect(-256,-256+i/1.5,512,rug?.48:.87)
  }
}
