// The portable chart is a small engraving, usable even in the architecture
// worker where neither DOM textures nor the game file system are available.
// Its coastlines are drawn by hand against the local atlas, at 3 tiles/unit.
import {BufferGeometry,Color,Float32BufferAttribute,ShapeUtils,Vector2} from './lib/three.module.min.js'

const {PI,sin,cos}=Math
const half=PI/2,ivory=0xf4d9a0,ink=0x392a23,scarlet=0xa63120
const gilt=0xffd37e,brass=0xcd873d,bronze=0x885027,ebony=0x281d1a
const coasts=[
  [27,109,47,67,71,59,103,97,162,90,148,53,109,74,149,33,135,14,174,26,184,64,
    215,24,213,73,237,100,247,71,234,26,283,48,300,77,241,163,302,114,337,140,
    350,83,316,88,313,55,391,54,421,97,397,134,430,177,404,218,447,232,448,289,
    475,249,464,225,509,202,499,174,472,188,446,157,463,81,521,47,578,64,631,151,
    639,193,664,138,681,146,702,110,727,138,714,203,738,224,745,186,778,161,828,170,
    792,227,753,227,769,262,850,232,840,298,858,326,838,381,798,371,766,411,
    746,396,725,431,647,391,696,329,677,312,611,382,634,414,572,404,550,296,
    523,352,534,407,567,443,522,485,467,474,489,411,456,398,511,370,471,375,
    424,476,339,459,308,483,322,514,278,540,307,582,386,569,340,643,378,674,
    359,698,384,782,350,825,374,885,299,805,304,899,273,872,248,743,211,675,
    215,578,187,602,166,678,144,574,179,524,92,446,149,438,90,385,117,360,
    28,283,50,248,130,285,39,223,61,184,146,263,127,187,49,169],
  [911,128,893,98,924,54,966,62,990,98,966,136,950,94,931,87],
  [887,249,923,299,924,335,949,389,931,434,926,372,907,388,882,437,864,354],
  [872,495,900,450,938,484,973,467,990,548,956,570,979,610,938,651,884,600],
  [640,523,666,463,704,482,738,448,772,489,825,514,803,557,742,531,700,574,657,555],
  [496,586,568,570,614,611,599,649,568,637,553,690,574,704,520,716,469,681,448,697,459,636],
  [656,729,712,656,750,613,748,707,731,689,771,781,750,819,713,769,715,727,688,777],
  [850,865,910,745,927,827,974,782,962,714,995,793,969,886,992,920,955,976,888,987,
     838,940,874,900,939,931,944,873],
  [655,941,706,893,743,858,801,900,815,981,766,987,730,972,698,997],
  [423,949,478,889,506,899,552,921,549,951,496,933,519,983,478,974],
  [11,839,44,888,120,798,105,875,72,886,132,899,162,964,109,928,77,990,36,953],
  [120,856,158,806,198,830,151,881],[146,781,167,750,188,787,156,799],
  [169,902,198,873,201,911,170,922],[591,851,618,823,646,853,612,868],
  [371,889,406,858,393,905],[579,947,617,917,628,946,592,980]
]

// Folds are continuous through both the hem and the ink. Clip each painted
// triangle at the actual hinges before lifting its vertices onto the linen.
const chartCache=[]
function chart(detail){
  const creases=detail?[[-122,60],[-82,24],[6,16],[252,30],[493,13],[519,7],[556,16],[789,37],[1020,13],[1096,15],[1134,58]]:
    [[-122,24],[1134,24]]
  const positions=[],colors=[],indices=[],tint=new Color()
  const point=(x,y,z)=>[(x-512)*.00081,y*.00081,(z-512)*.00072]
  function face(vertices,color){
    const start=positions.length/3
    tint.set(color)
    for(const v of vertices){positions.push(...v);colors.push(tint.r,tint.g,tint.b)}
    for(let i=2;i<vertices.length;i++)indices.push(start,start+i-1,start+i)
  }
  const clip=(poly,x,side)=>{
    const out=[]
    let a=poly.at(-1)
    for(const b of poly){
      if((a[0]-x)*(b[0]-x)<0)out.push([x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])])
      if((b[0]-x)*side>=0)out.push(b)
      a=b
    }
    return out
  }
  function paint(c,y,points){
    const min=Math.min(...points.map(p=>p[0])),max=Math.max(...points.map(p=>p[0]))
    for(let i=1;i<creases.length;i++){
      const [l,lo]=creases[i-1],[r,hi]=creases[i]
      if(r<=min||l>=max)continue
      let polygon=points
      if(min<l)polygon=clip(polygon,l,1)
      if(max>r)polygon=clip(polygon,r,-1)
      if(polygon.length>2)face(polygon.map(([x,z])=>point(x,lo+(x-l)*(hi-lo)/(r-l)+.48*y,z)),c)
    }
  }
  function patch(c,y,points){
    const loop=[]
    for(let i=0;i<points.length;i+=2)loop.push(new Vector2(points[i],points[i+1]))
    for(const triangle of ShapeUtils.triangulateShape(loop,[]))
      paint(c,y,triangle.reverse().map(i=>loop[i].toArray()))
  }
  function line(c,y,x,z,u,v,w){
    const ratio=w*.5/Math.hypot(u-x,v-z),dx=(v-z)*ratio,dz=(x-u)*ratio
    paint(c,y,[[x+dx,z+dz],[x-dx,z-dz],[u-dx,v-dz],[u+dx,v+dz]])
  }
  function stroke(c,y,w,path){
    for(let i=2;i<path.length;i+=2)line(c,y,path[i-2],path[i-1],path[i],path[i+1],w)
  }
  function rect(c,y,x,z,w,d){
    paint(c,y,[[x,z],[x,z+d],[x+w,z+d],[x+w,z]])
  }
  const north=-79,south=1103
  // The edge of the cloth has a turned hem and a second, darker lining.
  for(let i=1;i<creases.length;i++){
    const [l,lo]=creases[i-1],[r,hi]=creases[i]
    for(const z of [north,south]){
      const edge=[point(l,lo,z),point(l,lo-12,z),point(r,hi-12,z),point(r,hi,z)]
      face(z===south?edge:edge.reverse(),0xa27042)
    }
    face([point(l,lo-12,north),point(r,hi-12,north),point(r,hi-12,south),point(l,lo-12,south)],0xbd8f57)
  }
  for(const [x,y] of [creases[0],creases.at(-1)]){
    const edge=[point(x,y,north),point(x,y,south),point(x,y-12,south),point(x,y-12,north)]
    face(x>0?edge:edge.reverse(),0xc49058)
  }
  rect(0xdec185,0,-122,north,1256,south-north)
  rect(ink,1,-49,-45,1122,1114)
  rect(0xecbd66,2,-42,-38,1108,1100)
  rect(0x73342b,3,-34,-30,1092,1084)
  rect(0x487c80,4,-25,-21,1074,1066)
  if(detail){
    for(let n=0;n<29;n++){
      for(const z of [-60,1084])line(0x916034,1,n*38-27,z,n*38-4,z,5)
      for(const x of [-65,1089])line(0x916034,1,x,n*38-27,x,n*38-4,5)
    }
    for(let n=1;n<8;n++){
      line(0x648d85,5,0,128*n,1024,128*n,1.65)
      line(0x648d85,5,128*n,0,128*n,1024,1.65)
    }
    for(let i=0;i<8;i++){
      const t=PI*i/4
      line(0x79967e,5.5,920,202,920+sin(t)*116,202+cos(t)*116,2)
    }
  }
  const shore=detail?coasts:[
    [24,83,232,61,285,152,393,50,454,340,482,81,680,165,799,305,464,465,284,431,359,865,255,715,199,489],
    [861,465,960,278,986,533,955,618],[447,616,597,592,559,692,454,712],
    [617,962,750,883,808,975],[87,953,163,846,184,945]
  ]
  for(const path of shore){
    const closed=path.concat(path.slice(0,2))
    if(detail)stroke(0x7cb2a0,6,19,closed)
    patch(0xcfba7d,7,path)
    if(detail){
      stroke(0xf6d395,8,12,closed)
      stroke(ink,9,5,closed)
    }
  }
  if(detail){
    for(const path of [[165,277,141,341,184,364],[198,74,182,109,159,180,163,232],
      [486,345,505,276,587,182,563,131],[290,450,255,460,273,559,240,617]]){
      stroke(0xe6ce8f,10,10,path)
      stroke(0x275e65,11,5,path)
    }
    for(const [x,z] of [[130,100],[58,116],[203,164],[323,135],[341,178],[191,242],
      [235,205],[426,298],[573,213],[585,339],[612,299],[156,446],[333,805],[724,749]]){
      for(let i=0;i<5;i++){
        const u=x+(i%3)*17,v=z+(i%2)*17
        patch(0x426645,10,[u-12,v+6,u,v-25,u+12,v+6])
      }
    }
    for(const [x,z] of [[181,334],[229,303],[275,319],[321,280],[376,333],[507,99],
      [554,94],[524,191],[657,277],[205,529],[257,703],[898,943],[505,621]]){
      patch(0x644839,10,[x-37,z+12,x,z-48,x+42,z+12])
      patch(0xe8ba7b,11,[x-29,z+10,x,z-41,x-6,z+4])
      patch(ivory,12,[x-14,z-31,x,z-51,x+21,z-26,x+4,z-30,x-2,z-20])
    }
    for(const [x,z] of [[131,118],[302,459],[314,389],[522,435],[565,169],[706,384],
      [908,545],[715,740],[538,627],[296,579],[342,729],[100,528],[122,846],[488,920],[717,947]]){
      rect(ink,13,x-10,z-10,20,20)
      rect(ivory,14,x-5,z-5,10,10)
      rect(ink,13,x-6,z-36,4,27)
      patch(scarlet,15,[x-2,z-36,x+25,z-31,x-2,z-20])
    }
    // Windswept canvas, a swallowtail and a few strokes of wake.
    for(const [x,z] of [[82,692],[595,545]]){
      patch(ink,12,[x-48,z-9,x+50,z-11,x+28,z+11,x-26,z+11])
      rect(ink,12,x-7,z-90,4,83)
      patch(scarlet,13,[x-5,z-90,x+33,z-87,x+18,z-81,x+30,z-74,x-5,z-78])
      patch(ivory,12,[x-1,z-73,x+33,z-46,x+43,z-17,x-1,z-18])
      patch(0xe7cc8e,12,[x-11,z-66,x-15,z-17,x-49,z-19])
      for(const side of [-1,1])line(0xa2b9a3,10,x+side*22,z+19,x+side*72,z+17,4)
    }
  }
  // Eight-point rose and a red north needle over the eastern waters.
  const radial=(angle,r)=>[920+sin(angle)*r*.65,202-cos(angle)*r*.65]
  const circle=(c,y,r)=>patch(c,y,Array.from({length:24},(_,i)=>radial(i*PI/12,r)).flat())
  if(detail){
    circle(ink,16,78);circle(0xf1cd83,17,73);circle(ink,18,62);circle(0xead8a5,19,58)
    for(let i=0;i<8;i++){
      const a=i*PI*.25,r=i%2?67:102
      const start=radial(a,0),tip=radial(a,r)
      patch(i?ink:scarlet,21,[...start,...radial(a-.35,36),...tip])
      patch(i?brass:0xe86634,21,[...start,...radial(a+.35,36),...tip])
    }
    circle(scarlet,22,14)
  }
  const result=new BufferGeometry()
  result.setIndex(indices)
  result.setAttribute('position',new Float32BufferAttribute(positions,3))
  result.setAttribute('color',new Float32BufferAttribute(colors,3))
  result.computeVertexNormals()
  result.userData.bakedPaint=true
  return result
}

export function clothMap(b){
  const level=Number(b.near)
  b.primitive(chartCache[level]??=chart(level))('iron',0xffffff,0,.007,0,1,1,1)
  for(const side of [-1,1]){
    const x=side*.507-.004
    b.cylinder('iron',0xe2bf82,x,.05,0,.092,.852,.092,0,half)
    if(!b.near)continue
    for(const end of [-1,1]){
      b.cylinder('iron',0x906637,x,.05,end*.427,.086,.003,.086,0,half)
      b.cylinder('iron',ivory,x,.05,end*.43,.064,.005,.064,0,half)
      b.cylinder('iron',ink,x,.05,end*.433,.046,.003,.046,0,half)
      b.cylinder('iron',0x873529,x,.05,end*.354,.097,.056,.097,0,half)
      b.cylinder('brass',gilt,x,.05,end*.354,.099,.011,.099,0,half)
      b.cylinder('brass',brass,x,.098,end*.354,.026,.012,.026)
    }
  }
  b.shade(0,-.021,0,1.65,1.27)
}

// The raised rims, graduated inset and brass frame share an arc centre.
// Use real front, back and inner surfaces so it also reads from underneath.
const pivot=-.258
function arc(inner,outer,start,end,segments){
  const p=[],index=[]
  for(let i=0;i<=segments;i++){
    const a=start+(end-start)*i/segments
    for(const [r,y] of [[inner,-.5],[outer,-.5],[outer,.5],[inner,.5]])
      p.push(sin(a)*r,y,pivot+cos(a)*r)
    if(i===segments)continue
    for(let k=0;k<4;k++){
      const a=4*i+k,b=4*i+(k+1)%4
      index.push(a,b,a+4,b,b+4,a+4)
    }
  }
  const last=segments*4
  index.push(0,3,2,0,2,1,last,last+1,last+2,last,last+2,last+3)
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(p,3))
  g.setIndex(index.reverse())
  const result=g.toNonIndexed()
  result.computeVertexNormals()
  result.setAttribute('uv',new Float32BufferAttribute(new Float32Array(result.attributes.position.count*2),2))
  return result
}
const span=PI/6
const frame=arc(.474,.558,-span-.046,span+.046,36)
const distant=arc(.474,.558,-span-.046,span+.046,8)
const scale=arc(.493,.543,-span-.029,span+.029,36)
const brace=arc(.246,.272,-span,span,20)
const indexFoot=arc(.444,.569,.13,.28,8)
const vernier=arc(.491,.542,.143,.267,6)
export function sextant(b){
  const {near}=b,arm=near?b.beam:b.block,cylinder=near?b.cylinder:b.tower
  const at=(angle,r)=>[sin(angle)*r,pivot+cos(angle)*r]
  const rod=(angle,from,to,y,width,height,color)=>{
    const [x,z]=at(angle,(from+to)*.5)
    arm('brass',color,x,y,z,width,height,to-from,0,0,angle)
  }
  const rim=(shape,color,y,h)=>b.primitive(shape)('brass',color,0,y,0,1,h,1)
  // Short feet and a turned walnut grip below the open frame.
  if(near)for(const [x,z] of [[0,pivot],at(-.484,.515),at(.484,.515)]){
    cylinder('brass',bronze,x,.035,z,.035,.07,.035)
    cylinder('brass',gilt,x,.01,z,.048,.009,.048)
  }
  arm('wood',0x65321e,0,.037,-.034,.068,.065,.327)
  if(near)for(const z of [-.175,.108]){
    cylinder('brass',brass,0,.04,z,.077,.03,.077,0,half)
    cylinder('brass',gilt,0,.04,z+.012,.079,.005,.079,0,half)
  }
  for(const a of [-span,0,span])rod(a,0,.53,.082,a?.033:.026,.032,a?brass:bronze)
  if(!near){
    rim(distant,gilt,.082,.032)
    rod(.205,.02,.548,.127,.039,.029,gilt)
    cylinder('brass',brass,0,.112,pivot,.097,.094,.097)
    arm('brass',brass,.186,.135,.077,.042,.086,.038)
    cylinder('iron',ebony,.243,.191,.077,.069,.287,.069,half)
    cylinder('brass',brass,.098,.191,.077,.086,.044,.086,half)
    b.shade(.022,-.021,.027,.95,.938)
    return
  }
  rim(frame,brass,.082,.032)
  rim(brace,brass,.081,.019)
  rim(scale,0xffe5ad,.099,.006)
  // Fine ticks around the ivory arc and screws in the frame.
  for(let i=-30;i<=30;i++){
    const a=i*span/30,l=i%5===0?.038:.019
    const [x,z]=at(a,.496+l/2)
    b.panel('iron',i%10===0?scarlet:ink,x,.103,z,i%5?.0024:.0047,l,1,0,-half,a)
  }
  for(const a of [-span,0,span])for(const r of [.258,.475]){
    const [x,z]=at(a,r)
    cylinder('brass',gilt,x,.1,z,.022,.009,.022)
    b.block('iron',bronze,x,.105,z,.018,.002,.004,0,0,-a-.4)
  }
  // Index bar, sliding vernier and its knurled adjuster.
  rod(.205,.02,.48,.127,.039,.029,gilt)
  rim(indexFoot,bronze,.119,.025)
  rim(vernier,gilt,.132,.004)
  cylinder('brass',brass,0,.112,pivot,.097,.094,.097)
  cylinder('brass',gilt,0,.166,pivot,.076,.018,.076)
  cylinder('iron',ebony,0,.188,pivot,.044,.03,.044)
  rod(.205,.06,.443,.142,.017,.003,bronze)
  for(let i=-3;i<=3;i++){
    const a=.205+i*.016
    const [x,z]=at(a,.518)
    b.block('iron',i?ink:scarlet,x,.135,z,.003,.002,i?.023:.044,0,0,a)
  }
  const [knobX,knobZ]=at(.205,.579)
  cylinder('brass',brass,knobX,.108,knobZ,.037,.104,.037,half,0,.205)
  for(let i=0;i<7;i++){
    const t=(i-3)*.012
    cylinder('brass',i%2?brass:gilt,knobX+t*cos(.205),.108,knobZ-t*sin(.205),.044,.006,.044,half,0,.205)
  }
  // The two standing mirrors and the small cluster of coloured filters.
  const mirror=(x,z,yaw,color)=>{
    arm('brass',brass,x,.178,z,.092,.125,.019,0,0,yaw)
    for(const side of [-1,1]){
      b.block('polished',color,x+side*.011*sin(yaw),.18,z+side*.011*cos(yaw),.073,.093,.004,0,0,yaw)
    }
  }
  mirror(.002,pivot-.042,.72,0x71a4be)
  mirror(-.162,.025,-.84,0x7ea59c)
  b.block('brass',bronze,-.165,.101,.081,.096,.019,.029)
  for(let i=0;i<3;i++){
    const x=-.189+i*.029,z=.077+i*.003
    cylinder('brass',brass,x,.188,z,.098,.016,.098,half)
    cylinder('polished',[0x317770,0xad4b2a,0x224560][i],x,.188,z,.081,.018,.081,half)
    b.block('brass',bronze,x,.13,z,.018,.06,.025)
  }
  // Sight tube with a flared eyecup, bright collars and a recessed lens.
  arm('brass',brass,.186,.135,.077,.042,.086,.038)
  const tube=(x,length,diameter,color,finish='brass')=>
    cylinder(finish,color,x,.191,.077,diameter,length,diameter,half)
  tube(.243,.287,.069,ebony,'iron')
  tube(.098,.044,.086,brass)
  tube(.385,.038,.078,brass)
  for(const x of [.074,.121,.164,.206,.326,.362,.405])tube(x,.008,x===.074?.094:.08,gilt)
  tube(.067,.006,.072,0x112435,'polished')
  tube(.062,.004,.059,0x386980,'polished')
  tube(.411,.007,.057,ink,'iron')
  tube(.416,.004,.039,0x307b85,'polished')
  b.shade(.022,-.021,.027,.95,.938)
}
