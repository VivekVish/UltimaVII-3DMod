// The stage north of Trinsic has two touching five-tile flats. The left
// depicts a tree by the water and the right a house with a tiled roof.
export function paintScene(g,rand,side) {
  g.scale(1,2)
  g.translate(-512*side,0)
  const gradient=(top,bottom,colors)=>{
    const ramp=g.createLinearGradient(0,top,0,bottom)
    colors.forEach((color,i)=>ramp.addColorStop(i/(colors.length-1),color))
    return ramp
  }
  function oval(x,y,rx,ry,color,angle=0) {
    g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,angle,0,2*Math.PI);g.fill()
  }
  function shape(path,fill,stroke,width=1) {
    const outline=new Path2D(path)
    g.fillStyle=fill;g.fill(outline)
    if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(outline)}
  }
  function rect(x,y,w,h,color) {
    g.fillStyle=color;g.fillRect(x,y,w,h)
  }
  // The entire painted landscape shares a horizon across the centre seam.
  rect(0,0,1024,256,gradient(0,168,['#416383','#88babe','#ffe1a1','#f4ac69']))
  oval(447,111,31,31,'#ffdf8a')
  oval(447,111,26,26,'#fff2b7')
  for(let i=0;i<350;i++) {
    const x=rand()*1024,y=40+rand()*56+Math.sin(x*.03)*13
    oval(x,y,4+rand()*35,.6+rand()*2,'#ffe7bf35')
  }
  for(const [level,color] of [[139,'#99787a'],[154,'#546073'],[165,'#304856']]) {
    for(let x=0;x<1024;x++) {
      const y=level+Math.sin(x*.03+level)*9+Math.sin(x*.14)*1.7+Math.cos(x*.051)*4-rand()*2
      rect(x,y,1,177-y,color)
      if(level===165&&rand()<.4) {
        const t=3+rand()*11
        shape('M'+x+' '+(y-t)+'l-3 '+(t+2)+'h6Z',color)
      }
    }
  }
  rect(0,176,1024,80,gradient(176,246,['#b4c8af','#588889','#345362']))
  for(let i=0;i<950;i++) {
    const lit=i%3===0,x=lit?448+(rand()-.5)*81:rand()*1024
    rect(x,177+rand()*77,1+rand()*21,.35+rand(),lit?'#ffdc8a77':'#eae2b853')
  }
  for(let i=0;i<9;i++){
    const x=342+rand()*105,y=50+rand()*32
    shape('M'+x+' '+y+'q6 -1 7 3q2 -5 9 -5q-6 2 -9 8q-3 -4 -7 -6','#3f4845')
  }
  shape('M0 208Q115 182 327 225T737 194L1024 191V256H0Z','#575e36')
  // The cottage is painted scenery, including the window. There is no
  // new door here for the player to collide with or try to enter.
  rect(591,103,433,130,gradient(105,235,['#8a4c30','#ebc488','#cea370']))
  const timber='#543120'
  for(const x of [597,638,797,914,1006])rect(x,112,12,127,timber)
  for(const y of [115,210,229])rect(586,y,445,8,timber)
  shape('M809 185l103 -62v14l-103 62Z',timber)
  shape('M809 123l104 64v14l-104 -65Z',timber)
  rect(657,135,132,64,timber)
  for(const x of [663,726])for(const y of [141,169]) {
    rect(x,y,56,24,'#274350');rect(x+2,y+3,53,19,'#57746c')
    for(let i=0;i<6;i++)rect(x+i*10,y,2,24,'#b5b78d')
  }
  rect(644,199,158,5,'#86502f')
  shape('M537 110L770 -12H1024V113Z','#522433')
  for(let row=0;row<10;row++)for(let x=748-21*row;x<1050;x+=25) {
    const y=row*11
    shape('M'+x+' '+y+'h27l-6 10q-12 4 -26 0Z',rand()<.5?'#973f30':'#b95432','#632726',1)
    rect(x+2,y+3,12,1,'#f9b379')
  }
  shape('M523 121L770 -12H788L528 129Z','#68331f')
  rect(525,110,499,8,'#673024')
  // Split trunk and clusters of individually dabbed leaves.
  shape('M121 218Q178 179 166 118L49 53L178 96L132 7L189 73L221 18L208 92Q250 65 364 30Q304 68 219 115Q179 177 251 226L185 212Z',
    '#42291f','#35231a',2.4)
  shape('M210 209Q175 174 207 109L303 59Q212 119 214 128Q191 183 237 219Z','#a56832')
  shape('M145 207Q188 171 181 90Q196 172 160 198Z','#7d4c27')
  for(let j=0;j<46;j++) {
    const x=rand()*415,y=rand()*73-8
    oval(x,y,25+rand()*54,13+rand()*14,'#283b29')
    for(let i=0;i<150;i++) {
      const a=rand()*Math.PI*2,t=Math.sqrt(rand()),shade=Math.sin(a)*t
      const color=shade>.7?'#b7a850':shade>.28?'#778237':shade>-.08?'#485e2f':'#253c27'
      oval(x+t*Math.cos(a)*57,y+shade*25,1+rand()*6,1+rand()*2.1,color,a)
    }
  }
  for(let i=0;i<1700;i++) {
    const x=rand()*1024,y=227+30*rand()-Math.cos(x*.02)*7
    oval(x,y,1+rand()*2,2+rand()*6,rand()<.8?'#303d1e88':'#bb953e99',rand()-.5)
  }
  // Fine vertical fibres and a darkened edge under the curtain rail.
  for(let i=0;i<2048;i++) rect(i*.5,0,.35,256,rand()<.5?'#f5e7b411':'#1e191511')
  rect(0,0,1024,256,gradient(0,256,['#2d160a88','#6034100a','#73431900','#40200a60']))
}

export function stageFlat(b,side,w,h) {
  const outer=side?1:-1,timber=0x57351d,thread=0xe3ad49
  b.block('boards',timber,0,h*.5,-.04,w,h,.12)
  b.panel(side?'stageHouse':'stageTree',0xffffff,0,h*.5,.026,w,h)
  b.box('wood',timber,0,.055,.03,w,.11,.21)
  b.box('wood',timber,0,h-.09,.06,w,.18,.28)
  b.block('brass',thread,0,h-.137,.213,w,.024,.02)
  // Pleated velvet side curtains, gathered at a gold tie near the floor.
  for(let j=0;j<13;j++){
    const x=outer*(w/2-.22+(j-6)*.031),z=.219+Math.cos(j*1.18)*.067
    const shade=[0x5b101d,0x841728,0xa32e35,0x761123,0x4a0c17][j%5]
    const spread=outer*(j-6)*.045
    b.beam('iron',shade,x+spread*.48,h*.648,z,.111,h*.70,.135,-spread/(.70*h))
    b.beam('iron',shade,x+spread*.38,h*.156,z,.103,h*.315,.152,spread/(.42*h))
  }
  b.cylinder('brass',thread,outer*(w/2-.22),h*.302,.226,.595,.109,.379)
  // Swags share their ends at the centre of the stage.
  for(let i=0;i<34;i++){
    const t=(i+.5)/34,x=w*(t-.5),y=h-.254-.168*Math.sin(t*2*Math.PI)**2
    const z=.225+.024*Math.sin(i*3.14*.51)
    b.block('iron',i%3===0?0x8f2532:0x731120,x,(h-.08+y)*.5,z,w/32,h-.08-y,.099)
    b.block('brass',thread,x,y,z+.05,w/32,.03,.038,-.21*Math.sin(t*Math.PI*4))
  }
}
