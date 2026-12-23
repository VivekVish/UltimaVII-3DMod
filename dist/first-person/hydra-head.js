// Dimensions are in thousandths of a tile. Use the original pivots
// and reach for all three heads. The rings run from nape to muzzle,
// with the surface seam on the underside of the palate.
const {PI,sign,sin,cos,abs,max}=Math
const sides=[-1,1]
const green=0x2a673b,leaf=0x649743,reed=0x83a84c,malachite=0x398044,pine=0x163c27
const amber=0xff891b,blue=0x61bcff,soot=0x12141a,horn=0x928753
const gum=0x62262c,red=0xa6393f,mouth=0x300f1a,ivory=0xf0dbac

function snout(r,x,y,depth,c,rows,n=28){
  const rounded=t=>sign(t)*abs(t)**.79
  r.sheet(c,n,rows.length-1,(u,v)=>{
    const [d,w,low,high,shade=1]=rows[Math.round((rows.length-1)*v)]
    const a=u*PI*2-PI*.5,sc=rounded(sin(a))
    return [x+w*rounded(cos(a)),y+low+(high-low)*(.5+.5*sc),depth(d),
      shade*(.75+.29*sc)]
  })
}

// A cupped slit set into the sloping tip. The recessed floor stays
// darker than the upper rim when viewed from below or in torchlight.
function nostril(r,k,x,y,depth){
  const ring=(u,v)=>{
    const a=u*2*PI,s=sin(a),c=cos(a)
    const rad=1-.74*v
    const height=21*Math.sin(v*PI*.91)
    return [x+k*(73+(35*c-8*s)*rad+height*.25),
      y-1+(10*c+13*s)*rad+height*.75,
      depth(424+(-8*c-15*s)*rad+height*.51),.84+.29*s+.09*c]
  }
  r.sheet(leaf,18,6,ring,k<0)
  r.sheet(soot,18,2,(u,v)=>{
    const p=ring(u,.58)
    return [p[0]*(1-v)+(x+k*77)*v,p[1]*(1-v)+(y+9)*v,p[2]*(1-v)+depth(436)*v,.47]
  },k<0)
}

// The two side portraits carry high combs. Shanda has a flatter,
// outward-facing brow, and no comb. Small differences in the worn
// scutes and the longer teeth break the symmetry between brothers.
export function hydraHead(r,neck,s,x,y,z){
  const skull=r.bone(neck,x,y,z)
  skull.name=['Shandu','Shanda','Shando'][s+1]
  const depth=d=>z+d+.32*max(0,d-135)
  const oval=(c,a,b,d,w,h,l,n)=>r.oval(c,x+a,y+b,depth(d),w,h,l*(d>145?1.24:1),n)
  const path=(c,rows,...rest)=>r.path(c,rows.map(([a,b,d,...t])=>[x+a,y+b,depth(d),...t]),...rest)
  const crest=s?0:13
  // Small soft-tissue movements use two displacements on the existing
  // skin. The eyes, bony bridge and jaw keep their original pivots.
  const tissue=[]
  let mark
  function muscle(blink,snarl){
    tissue.push({start:mark,end:r.count,blink,snarl})
    mark=r.count
  }
  snout(r,x,y,depth,green,[
    [-191,3,20,24],[-165,102,-61,112],[-119,176,-87,164],[-58,202,-108,192],
    [8,217,-119,205],[65,222,-125,201],[129,213,-118,184],[167,191,-107,153],
    [211,174,-97,121],[254,146,-87,101],[284,121,-80,82],[329,113,-73,54],
    [364,119,-75,37],[393,126,-81,25],[414,121,-86,19],[434,102,-88,8],
    [449,76,-89,-8],[459,47,-89,-27],[465,19,-89,-49],[468,2,-86,-77]
  ])
  // The short fan of plates along the bridge ends at the beaked tip.
  for(let i=0;i<6;i++){
    const d=185+i*43,a=152-i*31+i*i*.64
    const w=68-i*6
    path(i%2?malachite:green,[[-w,a-27,d+13,6],[0,a-4,d,18],[w,a-27,d+13,6]],8)
  }
  path(malachite,[[0,162,97,32],[0,126,200,27],[0,73,285,20],[0,32,372,17],
    [0,8,419,15],[0,-25,456,11],[0,-72,468,6]],10)
  oval(mouth,0,-103,272,146,34,176,16)
  if(s)for(let i=0;i<6;i++){
    const h=151+49*sin(.85+i*.68),d=162-i*63,k=s*(7+i)
    path(i%2?green:malachite,[[0,h-81,d+6,44],[0,h+9,d,37],[k,h+61,d-13,21],
      [k*1.58,h+97+11*sin(s*3.4+i*5),d-51,9],[k,h+104,d-79,1]],10,.82)
  }
  for(const k of sides){
    oval(pine,k*137,62,232,79,57,58,18)
    // Brow, temple and a narrow brow horn with a dark, worn point.
    path(green,[[k*29,86,286,22],[k*83,99,267,45],[k*146,121,225,58],
      [k*204,151,141,44],[k*231,150,75,21],[k*240,139,-37,2]],12)
    const tip=(s?229:197)+s*k*13
    path(leaf,[[k*27,83,304,8],[k*81,89,293,23],[k*139,112,261,34],
      [k*184,130,202,35],[k*227,148,146,26],[k*257,169-crest,92,18],[k*275,tip-25,47,7]],12)
    path(horn,[[k*219,150,142,23],[k*253,167-crest,105,18],
      [k*277,tip-37,53,12],[k*286,tip-11,20,6],[k*289,tip,-22,1]],10)
    // Deep lids surround a convex cornea. Tuck the outer corner back
    // into a thin flange so the eye still reads from the side.
    mark=r.count
    path(pine,[[k*78,52,287,10],[k*107,79,295,13],[k*149,90,290,16],
      [k*181,94,275,16],[k*202,81,252,16],[k*218,63,179,26]],10)
    muscle(-.024,-.007)
    path(malachite,[[k*80,37,276,7],[k*114,29,291,11],[k*147,27,288,13],
      [k*183,40,271,14],[k*201,55,247,13],[k*215,57,181,19]],10)
    muscle(.021,.006)
    path(leaf,[[k*71,24,305,3],[k*133,12,286,7],[k*197,26,240,7],[k*217,30,157,3]],7)
    // Flared jaw hinge with a feathered fringe of backward scutes.
    path(green,[[k*92,-31,391,11],[k*112,-43,331,30],[k*149,-46,248,38],
      [k*187,-35,187,45],[k*215,-6,83,42],[k*216,17,2,18]],12)
    for(let i=0;i<4;i++){
      const h=67-i*49,a=181-i*6,z=154-28*i
      path(i===2?malachite:green,[[k*(a-32),h-22,z+46,19],[k*(a+25),h-11,z-4,34],
        [k*(a+49),h+4,z-89,32],[k*(a+81),h+19-i*9,z-182,13],[k*(a+89),h+40-i*12,z-224,1]],10,.81)
      path(i===2?reed:leaf,[[k*(a+26),h-7,z,6],[k*(a+57),h+18,z-86,9],
        [k*(a+86),h+25-i*8,z-172,3]],7)
    }
    // An ear cleft and the two folds beneath each eye.
    path(pine,[[k*205,87,184,4],[k*220,75,161,12],[k*230,39,148,6]],9)
    path(leaf,[[k*130,-14,362,7],[k*161,-22,295,13],[k*206,-6,187,10],[k*232,11,124,3]],9)
    path(malachite,[[k*84,-17,370,21],[k*91,-6,393,20],[k*76,-13,414,13],
      [k*58,-27,437,9],[k*28,-57,460,2]],10)
    nostril(r,k,x,y,depth)
    path(gum,[[0,-88,444,12],[k*67,-89,434,13],[k*117,-84,375,15],
      [k*129,-81,317,15],[k*161,-88,221,17]],10)
    mark=r.count
    path(malachite,[[0,-72,458,17],[k*61,-71,443,18],[k*107,-65,402,19],
      [k*121,-62,356,20],[k*136,-63,291,20],[k*171,-69,218,21],[k*184,-82,142,9]],11)
    muscle(0,.014)
    for(let j=0;j<7;j++){
      const a=k*[23,60,109,118,126,134,145][j],d=[445,437,413,374,335,291,245][j]
      const fang=j===2,t=fang?17:10.4,h=(fang?87:42)+8*sin(3*j+4*k+s)
      path(ivory,[[a,-78,d,t,.5],[a,-93,d+5,t*.98,.87],[a+k*2,-83-h*.49,d+6,t*.7],
        [a-k*2,-83-h*.83,d+1,t*.36],[a-k*4,-83-h,d-9,1]],9)
    }
  }
  const gaze=r.bone(skull,x,y+61,depth(244)),irises=[]
  gaze.name=skull.name+' eyes'
  for(const k of sides){
    const start=r.count
    oval(s?amber:blue,k*142,61,274,52,35,33,22)
    irises.push({start,end:r.count,x:x+k*142,y:y+61})
  }
  const jaw=r.bone(skull,x,y-104,z+70)
  jaw.name=skull.name+' jaw'
  snout(r,x,y,depth,green,[
    [-14,4,-137,-131],[39,143,-196,-83],[91,174,-208,-64],[158,171,-216,-78],
    [231,151,-223,-96],[308,128,-212,-105],[352,121,-205,-107],[389,105,-189,-105],
    [418,79,-174,-103],[433,36,-151,-108],[437,2,-126,-119]
  ],24)
  snout(r,x,y,depth,0x858647,[[73,39,-194,-153],[149,131,-222,-153],[249,117,-232,-157],
    [338,95,-216,-163],[399,48,-187,-149],[411,4,-174,-171]],16)
  snout(r,x,y,depth,gum,[[84,81,-154,-124],[164,122,-157,-83],[268,120,-141,-87],
    [341,105,-131,-88],[383,89,-132,-93],[411,39,-129,-92],[419,3,-112,-104]],16)
  for(const k of sides){
    path(gum,[[0,-113,411,12],[k*67,-109,389,13],[k*103,-112,348,14],
      [k*117,-115,267,17],[k*131,-112,184,15]],9)
    path(green,[[0,-127,422,14],[k*64,-125,409,16],[k*111,-125,349,17],
      [k*152,-107,236,24],[k*171,-98,164,31],[k*185,-94,36,11]],11)
    for(let i=0;i<5;i++){
      const a=k*(i===0?40:78+i*10),d=i===0?397:398-44*i
      path(ivory,[[a,-122,d,11,.73],[a,-99,d+3,10],[a-k*2,-79,d+1,6],[a-k*6,-67+i%2*15,d-6,1]],7)
    }
  }
  // Stretch a continuous back of the throat between both moving jaws.
  const lining=r.count
  for(const reverse of [false,true])r.sheet(mouth,12,4,(u,v)=>{
    const a=(2*u-1)*PI*.52
    return [x+(122+27*v)*sin(a),y-156+116*v,depth(249-119*cos(a)-18*sin(PI*v)),.44+.59*abs(sin(a))]
  },reverse)
  const fork=r.bone(jaw,x,y-108,depth(228))
  fork.name=skull.name+' tongue'
  path(red,[[0,-93,203,49],[0,-93,294,47],[0,-85,384,36],[0,-91,466,27],[0,-93,515,18]],10,.58)
  for(const k of sides)path(red,[[k*4,-92,493,17],[k*24,-89,549,13],[k*59,-74,597,8],[k*77,-68,665,1]],8)
  return {skull,gaze,jaw,fork,irises,lining,tissue}
}
