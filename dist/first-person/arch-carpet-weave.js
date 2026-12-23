// One sheet for the 12 x 6 flying carpet and its folded cushions. Work
// in hundredths of a map tile so details line up across the 840 pieces.
const {PI,cos,sin}=Math
const ink='#0c1833',lake='#154466',lapis='#133368',jade='#36848a',mint='#7bb3a0'
const wine='#662136',rust='#ad4337',ochre='#b16a31',honey='#e8ac59',flax='#ffe1a1'

function damask(g) {
  function stroke(colour,line){
    g.strokeStyle=colour
    g.lineWidth=line
    g.stroke()
  }
  function fill(colour,outline,line=1){
    g.fillStyle=colour
    g.fill()
    if(outline)stroke(outline,line)
  }
  function star(x,y,r,points,ratio,colour,edge,line,angle=0){
    g.beginPath()
    for(let i=0;i<2*points;i++){
      const a=PI*i/points+angle,t=i%2?r*ratio:r
      g.lineTo(x+t*cos(a),y+t*sin(a))
    }
    g.closePath()
    fill(colour,edge,line)
  }
  function pearl(x,y,r,colour=flax){
    g.beginPath()
    g.arc(x,y,r,0,2*PI)
    fill(colour)
  }
  function flower(x,y,r,colour){
    star(x,y,r,8,.6,ink,honey,1.4)
    star(x,y,r*.8,8,.6,colour,flax,1)
    star(x,y,r*.44,4,.47,ochre,honey,1)
    pearl(x,y,r*.16)
  }
  // The same two-colour leaf curves around medallions and along the border.
  function leaf(x,y,a,length,colour){
    g.save()
    g.translate(x,y)
    g.rotate(a)
    g.scale(length/30,length/30)
    g.beginPath()
    g.moveTo(0,0)
    g.bezierCurveTo(4,-12,17,-10,30,-3)
    g.bezierCurveTo(18,-2,13,12,0,0)
    fill(colour,honey,1.3)
    g.beginPath()
    g.moveTo(0,0)
    g.quadraticCurveTo(7,-5,19,-3)
    stroke(flax,1.3)
    g.restore()
  }
  g.fillStyle=lapis
  g.fillRect(0,0,1200,600)
  g.lineJoin='round'
  g.lineCap='round'
  g.save()
  g.beginPath()
  g.rect(70,70,1060,460)
  g.clip()
  // A small repeating ogival lattice recedes behind the large motifs.
  for(let y=50;y<=550;y+=50)for(let x=50;x<=1150;x+=100){
    const u=x+(y%100?0:50)
    for(const side of [-1,1]){
      g.beginPath()
      g.moveTo(u,y)
      g.bezierCurveTo(u+side*8,y-32,u+side*41,y-18,u+side*50,y-50)
      stroke('#34718c',2.2)
      leaf(u+side*19,y-21,side>0?-.99:-2.05,19,lake)
    }
    flower(u,y,12,(x+y)%200?jade:rust)
    star(u+50,y,13,8,.49,lake,'#366691',1)
    pearl(u+50,y,3,ochre)
  }
  // Rotate the curls by reflection into each corner of the field.
  for(const sx of [-1,1])for(const sy of [-1,1]){
    g.save()
    g.translate(600-sx*530,300-sy*230)
    g.scale(sx,sy)
    star(0,0,176,12,.76,ink,honey,3)
    star(0,0,161,12,.76,wine,flax,1.4)
    star(0,0,129,12,.76,ink,ochre,2)
    for(let i=0;i<3;i++){
      flower(136,0,13,lake)
      g.rotate(PI/12)
      leaf(69,0,-.08,42,jade)
      g.rotate(PI/12)
    }
    g.rotate(-PI/2)
    flower(0,0,87,rust)
    g.restore()
  }
  g.restore()
  for(const [inset,width,dye] of [[33,66,ink],[3,5,honey],[8,2,flax],[13,5,wine],[17,2,honey],
    [37,35,wine],[37,29,'#842739'],[56,3,honey],[61,2,flax],[68,5,lake],[72,2,honey]]){
    g.strokeStyle=dye
    g.lineWidth=width
    g.strokeRect(inset,inset,1200-inset*2,600-inset*2)
  }
  for(let k=0;k<4;k++){
    const length=k%2?600:1200
    g.save()
    g.translate(k===0||k===3?0:1200,k<2?0:600)
    g.rotate(k*PI/2)
    const count=k%2?8:18,step=(length-74)/count
    for(let j=0;j<count;j++){
      const x=37+step*j
      for(const side of [-1,1]){
        g.beginPath()
        g.moveTo(x,37)
        g.bezierCurveTo(x+step*.37,37+side*19,x+step*.63,37+side*19,x+step,37)
        stroke(honey,1.7)
      }
      leaf(x+step*.27,37,.1,step*.45,jade)
      pearl(x+step*.5,13,1.8)
      pearl(x+step*.5,67,1.6,honey)
      flower(x,37,j?18:25,j%2?lake:rust)
    }
    g.restore()
  }
  // Concentric star-shaped pendants, split palmettes and a compass rose.
  // The smaller two are also the patterns on the eight seat backs.
  function medallion(x,y,r,centre) {
    g.save()
    g.translate(x,y)
    g.scale(r/200,r/200)
    const accent=centre?rust:jade
    star(0,0,206,8,.71,ink,honey,4)
    star(0,0,199,8,.71,accent,flax,1.8)
    star(0,0,185,8,.71,wine,honey,2)
    star(0,0,169,8,.71,ink,ochre,2)
    for(let i=0;i<8;i++){
      g.rotate(PI/4)
      for(const side of [-1,1]){
        g.save()
        g.scale(1,side)
        g.beginPath()
        g.moveTo(165,0)
        g.bezierCurveTo(163,23,111,45,113,20)
        g.bezierCurveTo(114,7,132,12,125,21)
        stroke(honey,2.6)
        leaf(143,24,2.75,30,i%2?rust:jade)
        pearl(125,20,3)
        g.restore()
      }
      flower(148,0,17,jade)
      pearl(175,0,3.4)
      g.rotate(PI/8)
      flower(113,0,18,rust)
      g.rotate(-PI/8)
    }
    star(0,0,127,8,.68,accent,flax,3)
    star(0,0,113,8,.68,ink,honey,2)
    star(0,0,105,8,.48,honey,flax,2)
    star(0,0,88,8,.46,rust,wine,2)
    flower(0,0,58,jade)
    g.restore()
  }
  for(const x of [304,896])medallion(x,300,116,false)
  medallion(600,300,204,true)
}

// Repeated twill with tiny irregularities in the over-and-under yarns. A
// small shared tile keeps generation independent of the large sheet size.
export function weaveCarpet(sheet) {
  const g=sheet.getContext('2d')
  g.save()
  g.scale(sheet.width/1200,sheet.height/600)
  damask(g)
  g.restore()
  const tile=document.createElement('canvas')
  tile.width=tile.height=128
  const yarn=tile.getContext('2d'),fibres=yarn.createImageData(128,128)
  const relief=new Uint8Array(128*128)
  let seed=840
  const noise=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
  for(let y=0;y<128;y++){
    const dye=(noise()-.5)*.14
    for(let x=0;x<128;x++){
      const i=y*128+x,warp=((x>>1)+(y>>1))%4<2
      const thread=(warp?x:y)%2
      const grain=noise()-.5
      relief[i]=(thread?171:82)+grain*84
      const shift=grain*.31+dye+(thread?.085:-.11)
      fibres.data.set(shift>0?[255,217,152,shift*245]:[11,8,21,-shift*252],i*4)
    }
  }
  yarn.putImageData(fibres,0,0)
  g.fillStyle=g.createPattern(tile,'repeat')
  g.fillRect(0,0,sheet.width,sheet.height)
  return relief
}
