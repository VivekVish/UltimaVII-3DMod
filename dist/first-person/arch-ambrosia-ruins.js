import {Shape,ExtrudeGeometry,LatheGeometry,Vector2,Vector3,Euler,BufferGeometry,Float32BufferAttribute} from './lib/three.module.min.js'

// Kissme describes the lost isle before the stonefall. Fragments of a
// glazed, winged flower survive in the arch and the fallen garden stone.
// The lintel is an east-offset sprite. Its actual opening is 2806–2809.
const {sin,cos,PI}=Math,half=PI/2,sides=[-1,1]
const lime=0xd5c6aa,ash=0xa9a693,shale=0x696b62
const jade=0x347875,lagoon=0x235356,glass=0x7bbaba,bronze=0x937044,gilt=0xd8b56b
const stone=[lime,0xae9981,0xc6b8a1,ash,0xabac9c,0x918b7d,0xe1ccad]
const fern=[0x6b823a,0x537332,0x708b4d,0x394d25,0x778848]
const flower=[0xa891d7,0xe3c6e6,0xb585a6,0x696ca9]
const at=(a,i)=>a[(i%a.length+a.length)%a.length]

// Slightly bruised corners along the outer edge of each stone. Each
// wedge is a solid so the same arch can be seen from the cave as well.
function cut(points,bevel=.015){
  const shape=new Shape(points.map(([x,y])=>new Vector2(x,y)))
  return new ExtrudeGeometry(shape,{depth:1,bevelEnabled:true,bevelSegments:1,
    bevelThickness:.024,bevelSize:bevel}).translate(0,0,-.5)
}
let arch,wing
const drum=new LatheGeometry([new Vector2(0,-.5),new Vector2(.5,-.486),new Vector2(.5,.486),new Vector2(0,.5)],8)
function stones(){
  const wedge=(i,inner,outer,bevel)=>{
    const a=(i-.467)*PI/15,b=(i+.467)*PI/15
    const point=(t,d)=>[sin(t)*(1.997+d),2.226+(1.007+1.18*d)*cos(t)]
    return cut([point(a,inner),point(b,inner),point(b,outer-.079),point(b-.026,outer),
      point(a+.033,outer),point(a,outer-.064)],bevel)
  }
  return Array.from({length:15},(_,j)=>{
    const i=j-7
    return [wedge(i,i?0:-.062,i?.972+.072*sin(j*4.67):1.124,.014),
      wedge(i,.266,.645,.003),wedge(i,.666,.708,.001),wedge(i,.116,.223,.006)]
  })
}

function blossom(b,x,y,z,r){
  b.tower('plaster',shale,x,y,z,1.236*r,.115,1.236*r,0,half)
  b.tower('polished',lagoon,x,y,z+.06,1.087*r,.045,1.087*r,0,half)
  b.ring('brass',bronze,x,y,z+.074,1.17*r,1.17*r,.232)
  for(let i=0;i<8;i++){
    const a=i*PI/4
    b.foliage('brass',gilt,x+.248*r*sin(a),y+.248*r*cos(a),z+.101,r*.17,r*.476,.074,-a)
    b.foliage('polished',i%2?jade:glass,x+.249*r*sin(a),y+.249*r*cos(a),z+.132,r*.096,r*.303,.055,-a)
  }
  b.tower('brass',gilt,x,y,z+.169,.264*r,.102,.264*r,0,half)
  b.foliage('polished',glass,x,y,z+.211,.219*r,.219*r,.112)
}

function doorway(b){
  arch??=stones()
  wing??=cut([[0,0],[.167,.356],[.599,.606],[1.18,.717],[1.006,.358],[.82,.192],[.469,.018]],.009)
  for(const [j,[rock,glaze,rim,lip]] of arch.entries()){
    const i=j-7,t=i*PI/15,d=i?.933+.13*cos(j*12.97):1.28
    b.primitive(rock)('plaster',at(stone,i),0,0,0,1,1,d)
    const z=d*.52
    b.primitive(lip)('plaster',i===4?shale:ash,0,0,z,1,1,.106)
    if(![-5,3,4].includes(i)){
      b.primitive(glaze)('plaster',i%3?lagoon:jade,0,0,z,1,1,.037)
      b.primitive(rim)('brass',bronze,0,0,z+.011,1,1,.055)
      const x=2.45*sin(t),y=2.226+1.546*cos(t)
      if(Math.abs(i)>1){
        b.block('brass',bronze,x,y,z+.032,.198,.198,.045,.785-t)
        b.foliage('polished',i%2?glass:jade,x,y,z+.052,.226,.227,.105,-t)
      }
    }
  }
  for(const s of sides){
    const x=s*2.476
    b.shade(x,0,0,1.78,1.839)
    b.box('masonry',ash,x,1.11,-.42,1.039,2.314,1.454)
    for(let i=0;i<4;i++){
      b.box('plaster',stone[i+1],x,.375+i*.513,.235,1.015,.5,.534)
      for(const sign of sides){
        b.tower('plaster',stone[i],x+sign*.372,.375+i*.513,.477,.241,.503,.244)
      }
    }
    b.box('plaster',lagoon,x,1.23,.512,.478,1.803,.043)
    for(const t of sides)b.block('brass',bronze,x+t*.177,1.227,.547,.019,1.836,.024)
    for(let i=0;i<5;i++){
      b.block('brass',bronze,x,.539+i*.343,.552,.174,.174,.033,.785)
      b.foliage('polished',i%2?jade:glass,x,.539+i*.343,.568,.157,.157,.11)
    }
    for(const [height,w,h,tint] of [[.113,1.247,.251,shale],[.272,1.162,.122,lime],
        [.389,1.105,.105,ash],[2.016,1.179,.131,lime],[2.136,1.227,.119,shale],[2.24,1.286,.109,lime]]){
      b.box('plaster',tint,x,height,0,w,h,1.309)
    }
    // Reliefs on the keystone and broken upper rim.
    b.primitive(wing)('plaster',ash,s*.278,4.116,.254,1.44,1.656,.52,0,0,s===1?0:PI)
    b.primitive(wing)('plaster',jade,s*.435,4.263,.525,1.191,1.209,.098,0,0,s===1?0:PI)
    b.primitive(wing)('brass',bronze,s*.611,4.37,.594,.817,.764,.057,0,0,s===1?0:PI)
    for(let i=0;i<4;i++)b.foliage('brass',gilt,s*(.668+.192*i),4.628+.127*i,.634,.102,.232,.071,-s*.949)
  }
  blossom(b,0,4.117,.677,1.31)
}

// Truncated columns outside the four walking lanes. Missing courses
// and displaced capstones break up the silhouette at the water's edge.
function column(b,h,k){
  b.shade(0,0,0,2.36,2.617)
  b.box('stone',shale,0,.208,0,1.858,.48,1.82)
  b.box('plaster',ash,0,.489,0,1.713,.143,1.72)
  for(const [y,w,tint,r] of [[.65,1.805,shale,.204],[.8,1.696,lime,.141],[.916,1.474,jade,.1]]){
    b.cylinder('plaster',tint,0,y,0,w,r,w)
  }
  const step=(h-.96)/5
  for(let n=0;n<5;n++){
    const y=.953+step*(n+.5),dx=n===4?k*.074:0
    b.cylinder('plaster',at(stone,n+k),dx,y,0,1.34,step-.008,1.34,.011*sin(n*4))
    if(n===1||n===3)b.cylinder('forged',bronze,0,y-step/2,0,1.512,.074,1.512)
  }
  if(b.near)for(let j=-2;j<=2;j++){
    const a=j*PI/6
    b.primitive(drum)('plaster',lime,.643*sin(a),.5*(h+.96),.643*cos(a),.155,h-.947,.155)
  }
  if(k===1){
    b.cylinder('plaster',lime,.057,h-.018,0,1.657,.223,1.657)
    b.box('plaster',jade,.071,h+.164,0,1.661,.184,1.592)
    b.box('plaster',ash,.085,h+.316,0,1.838,.133,1.734,0,.053,.067)
    blossom(b,.052,h-.12,.804,.665)
  }
  for(let n=0;n<6;n++){
    const a=2.39*n
    b.rock('plaster',at(stone,k+n),.45*sin(a),h+(k===1?.366:0),.371*cos(a),
      .8,.398+.49*cos(a)**2,.712,a*.23,.13,a)
  }
}

// Folded, double-sided leaves around a climbing stem. The pale violet
// flowers only bloom near the top of the longer trailing branches.
let leaf
function blade(){
  const point=[0,-1,.122, -.382,-.447,.196, 0,-.361,0, .382,-.447,.196, 0,0,.047]
  const shape=new BufferGeometry()
  shape.setAttribute('position',new Float32BufferAttribute([...point,...point],3))
  shape.setAttribute('uv',new Float32BufferAttribute(Array.from({length:10},(_,i)=>[.5+point[i%5*3],1+point[i%5*3+1]]).flat(),2))
  const front=[0,2,1,0,3,2,1,2,4,2,3,4]
  shape.setIndex([...front,...front.reverse().map(i=>i+5)])
  shape.computeVertexNormals()
  return shape
}
function vine(b,x,y,z,n,k){
  const draw=b.primitive(leaf??=blade())
  for(let i=0;i<n;i++){
    const a=i+k,h=y-i*.156,u=x+.071*sin(a*.73),v=z+.04*cos(a)
    if(b.near)b.block('plaster',0x49422a,u,h-.06,v,.024,.184,.024,.31*cos(a*.73))
    for(const s of sides){
      const l=(.315+.094*sin(2*a+s))*(1-.438*i/n)
      draw('plaster',at(fern,a+s),u,h,v+.014,l,l,l,s*(.754+.33*cos(a*5)),.257*sin(a),s*.28)
    }
    if(a%5===0&&b.near){
      for(let j=0;j<5;j++){
        const t=1.257*j
        b.foliage('plaster',at(flower,a+j),u+.057*sin(t),h+.063*cos(t),v+.098,.082,.144,.087,-t)
      }
      b.foliage('brass',0xf2cc7a,u,h,v+.121,.079,.074,.067)
    }
  }
}
function garden(b,k){
  const draw=b.primitive(leaf??=blade())
  for(let n=0;n<14;n++){
    const a=k+n*2.4,l=.44+.343*cos(a*3.253)**2
    draw('plaster',at(fern,k+n),.218*sin(a),.009,.159*cos(a),.37*l,l,l,0,2.28+.362*sin(a),a)
  }
  for(let i=0;i<4;i++){
    const a=k*4+i*2.4,h=.367+.271*sin(a+1)**2,x=.422*sin(a),z=.435*cos(a)
    b.block('plaster',0x75854a,x,h*.5,z,.014,h,.019)
    for(let j=0;j<(b.near?6:2);j++){
      const t=j*2.4
      b.foliage('plaster',at(flower,i+j+k),x+.044*sin(t),h+.047*j,z+.044*cos(t),.097,.144,.096,.697,0,t)
    }
  }
}

function paving(b){
  b.origin(2807.5,0,191.89)
  for(let j=0;j<=10;j++){
    const x0=j%2?.223:-.204
    for(let i=-2;i<=2;i++){
      const k=j*5+i
      if(j>6&&cos(k*13.13)<(j-8.09)*.356)continue
      const x=i*.925+x0,z=j*.885-2.051
      b.block('plaster',at(stone,k),x,-.064+.005*sin(k*20),z,.907,.175,.859,0,0,.019*sin(k))
      if(Math.abs(i)===1&&j<9){
        b.block('plaster',k%2?jade:lagoon,x,.033,z,.334,.023,.334,0,0,.785)
        b.block('brass',bronze,x,.047,z,.141,.011,.141,0,0,.785)
      }
    }
  }
}

// As the carved wall runs into the upper mountain it breaks up into
// tilted courses, capped with loose slabs and flowering creepers.
function wallEnd(b,k,h){
  b.block('masonry',shale,0,.088,0,3.39,.294,1.1)
  for(let j=0;j<h;j++){
    const t=k*4+j
    b.block('masonry',at(stone,t),0,.378+.728*j,-.61,3.286,.72,1.311)
    for(const s of sides){
      const wide=(j+k)%2===(s===1?1:0)
      const w=wide?2.058:1.146
      b.block('plaster',at(stone,t+s),s*(1.626-w*.5),.382+.728*j,.104+.058*cos(t+s),w,.715,.511,.006*cos(t))
    }
  }
  for(let j=0;j<4;j++){
    const x=j-.996,t=k*3.93+j
    b.rock('plaster',at(stone,k+j),x*.746,h*.712,.115,1.148,.479+.481*sin(t)**2,1.091,t*.23,.056,t)
    vine(b,x*.762,h*.752,.552,3+(k+j*3)%7,k+j)
  }
  if(h>3){
    b.block('plaster',lagoon,0,h*.725-.184,.378,3.274,.356,.113)
    b.block('plaster',lime,0,h*.725-.388,.408,3.381,.099,.147)
    for(let j=-4;j<=4;j++){
      b.foliage('brass',bronze,.325*j,h*.725-.184,.451,.227,.242,.098)
    }
  }
}

function westGarden(b){
  for(const [x,z,h] of [[2786.96,200.49,5],[2786.974,205.66,6],[2786.922,209.051,4]]){
    b.origin(x,0,z,half)
    wallEnd(b,5,h)
  }
  for(const [x,z,h,t] of [[2786.93,203.14,6.118,1],[2786.89,207.59,2.841,-1],
      [2790.705,198.812,3.249,-1],[2790.77,195.033,5.93,1]]){
    b.origin(x,0,z,z<198?.018:z>200?half:.61)
    column(b,h,t)
    if(t===1)for(let i=-2;i<=2;i++)vine(b,i*.328,h+.453,.851,6+(i+3)%4*4,4+i)
  }
  b.origin(2790.715,0,196.667,half)
  wallEnd(b,7,5)
  b.origin(2793.515,0,195.08)
  wallEnd(b,3,4)
  for(let i=0;i<8;i++){
    b.origin(2787.643+.22*cos(i),0,200.67+1.353*i,half)
    garden(b,12+i)
  }
  for(let i=0;i<4;i++){
    b.origin(2791.886+.801*i,0,199.74-i*1.207)
    garden(b,7+i)
  }
}

// The half-buried rock on the landing has a three by two tile hit
// box. The remaining bronze inlay follows its tilted upper surface.
function fragment(b){
  b.origin(2796,0,203.5,-.143)
  b.block('plaster',ash,0,.323,0,2.478,.789,1.51,.095,.186)
  b.block('plaster',lime,0,.464,0,2.41,.617,1.538,.095,.186)
  b.block('plaster',lagoon,0,.54,.718,2.341,.271,.182,.095,.186)
  for(let i=-4;i<=4;i++){
    const x=i*.237
    b.foliage('brass',bronze,x,.521+x*.092,.837,.199,.186,.062,.095)
  }
  for(let i=-2;i<=2;i++){
    b.origin(2796+.444*i,.01,204.287+.124*cos(i))
    garden(b,i+13)
  }
}

let cap,stipe
function toadstools(b,o){
  const short=o.shape===671
  cap??=new LatheGeometry([[0,.508],[.135,.581],[.388,.562],[.421,.602],[.384,.774],[.251,.923],[.041,1.012],[0,1.012]].map(([r,y])=>new Vector2(r,y)),12)
  stipe??=new LatheGeometry([[.152,-.026],[.136,.132],[.067,.401],[.109,.558],[.113,.698]].map(([r,y])=>new Vector2(r,y)),8)
  const capColor=[0xaa532b,0x9d4444,0x794957,0x884853,0xb9613d]
  const k=o.x*11+o.y*13+o.frame
  b.shade(0,0,0,short?1.436:1.811,1.333)
  for(let i=0;i<(short?4:2);i++){
    const a=k+i*2.4,x=.446*sin(a),z=.389*cos(a),h=(short?.489:1.079)*(1-i*.143+.049*sin(a))
    b.primitive(stipe)('plaster',0xe2c49f,x,0,z,h,h,h)
    b.primitive(cap)('plaster',at(capColor,k+i),x,h*.008,z,h,h,h,.069*cos(a),.091*sin(a),a)
    if(!b.near||short)continue
    // Seat the speckles on the tilted top facet of the cap.
    const tilt=new Euler(.091*sin(a),a,.069*cos(a),'YXZ'),p=new Vector3()
    for(let j=0;j<12;j++){
      const t=5*PI*j/6,r=.068+.016*j,size=.054+.026*cos(13*t)
      p.set(r*sin(t),1.012-(r-.041)*.089/.21,r*cos(t)).applyEuler(tilt).multiplyScalar(h)
      b.foliage('plaster',lime,x+p.x,h*.008+p.y,z+p.z,size,.047,size)
    }
  }
}

export function ambrosiaGarden(b,o){
  if(o.z||o.y<188||o.y>224||o.x<2784||o.x>2823||o.actor||o.movable)return false
  if(o.shape===341&&o.x===2797&&o.y===204)fragment(b)
  else if(o.shape===671||o.shape===993||o.shape===960)toadstools(b,o)
  else return false
  return true
}

export function ambrosiaPass(b,o){
  if(o.actor||o.x!==2810||o.y!==190||o.z!==0||o.shape!==198)return
  paving(b)
  b.origin(2807.5,0,195.29)
  doorway(b)
  for(const s of sides){
    const tall=s===-1
    b.origin(2807.5+s*3.809,0,195.011,s*.061)
    column(b,tall?5.014:2.875,tall?1:-1)
    for(let i=0;i<5;i++)vine(b,s*(i-2)*.348,tall?5.481:3.041,.847,i%2?11:5+i*3,3+i+s)
    b.origin(2807.5+s*2.453,0,195.31)
    for(let i=0;i<3;i++)vine(b,s*(.46-.311*i),2.316,.701,3+i*2,8+s+i)
    b.origin(2807.5+s*2.811,0,191.961,PI)
    for(let j=0;j<5;j++)b.box('plaster',stone[j],0,.254+j*.51,.31,1.559,.5,.811)
    b.block('plaster',jade,0,1.361,.722,.771,1.817,.049)
    blossom(b,0,1.497,.748,.879)
    b.origin(2807.5+s*6.842,0,194.898,-s*.103)
    column(b,tall?1.982:4.025,tall?-1:1)
    b.origin(2807.5+s*5.35,0,194.979)
    const top=tall?5:3
    for(let i=0;i<top;i++){
      b.box('masonry',at(stone,i),0,.319+.602*i,0,2.213,.588,1.307,.01*cos(i))
    }
    for(let i=0;i<4;i++){
      const t=3.22*i+s,x=.478*(i-1.5)
      b.rock('plaster',stone[i+1],x,.601*top,.194,.839,.865+.447*sin(t),1.081,t,.084,t)
      vine(b,x,.624*top,.709,2+(i*3+2+s)%7,i+3+s)
    }
    for(let i=0;i<5;i++){
      b.origin(2807.5+s*(2.512+1.133*i),0,195.985+.334*sin(i*2))
      garden(b,i+s+3)
    }
  }
  b.origin(2807.5,0,195.33)
  for(let i=0;i<8;i++)vine(b,-2.738+.311*i,3.18+.177*i,.595,2+(i*5)%7,i+13)
  b.origin(2795.842,0,194.936,-.134)
  column(b,4.735,1)
  for(let i=0;i<5;i++)vine(b,(i-2)*.319,5.167,.854,7+i%2*9,i+9)
  for(let i=0;i<6;i++){
    b.origin(2794+i*1.312,0,195.786+.468*cos(i))
    garden(b,i+1)
  }
  westGarden(b)
}
