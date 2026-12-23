// Freestanding instruments and the two parts of the craft in the field.
// Geometry uses only worker-safe construction primitives.
const half=Math.PI/2,tau=4*half,sides=[-1,1]
const bronze=0x906134,gold=0xe5b259,slate=0x575157,ivory=0xd7c6a2

function sundial(b,f){
  b.shade(0,0,0,1.5,1.5)
  b.tower('stone',slate,0,.066,0,.893,.132,.893)
  b.tower('terfinStone',ivory,0,.176,0,.746,.102,.746)
  b.cylinder('terfinStone',ivory,0,.619,0,.313,.829,.313)
  for(const y of [.247,.329,.947,1.027])
    b.cylinder('brass',bronze,0,y,0,y<.3||y>1?.534:.393,.068,y<.3||y>1?.534:.393)
  b.cylinder('brass',bronze,0,1.088,0,.919,.091,.919)
  b.cylinder('brass',gold,0,1.139,0,.863,.018,.863)
  for(let i=-6;i<=6;i++){
    const a=i*Math.PI/12
    b.block('iron',slate,.303*Math.sin(a),1.15,.303*Math.cos(a),.011,.007,i%3?.154:.234,0,0,a)
    if(!(i%3))b.ball('brass',ivory,.39*Math.sin(a),1.151,.39*Math.cos(a),.039,.014,.039)
  }
  b.block('brass',bronze,0,1.309,.173,.025,.435,.046,0,.76)
  b.block('brass',bronze,0,1.303,.321,.022,.313,.036)
  // The engine advances the shadow frame in game hours.
  const a=(f-12)*Math.PI/12
  if(f>=6&&f<=18)b.block('iron',0x56402e,.183*Math.sin(a),1.155,.183*Math.cos(a),.028,.006,.367,0,0,a)
}

function telescope(b){
  b.shade(0,0,0,4.49,2.79)
  for(const s of sides){
    b.beam('wood',0x784b31,-.23,.981,s*.417,.207,2.097,.192,-.23,-s*.376)
    b.beam('forged',slate,-.458,.108,s*.76,.259,.227,.243,-.23,-s*.376)
  }
  b.beam('wood',0x9a6038,.612,.956,0,.22,2.261,.265,.59)
  b.cylinder('brass',bronze,0,1.911,0,.742,.227,.742)
  b.cylinder('brass',gold,0,2.06,0,.503,.114,.503)
  for(const s of sides){
    b.block('forged',slate,0,2.235,s*.31,.273,.478,.117)
    b.cylinder('brass',gold,0,2.328,s*.391,.242,.188,.242,0,half)
  }
  // The large objective, draw tube and finder share one inclined axis.
  const tilt=.323,point=(p,y=0)=>[p*Math.cos(tilt)-y*Math.sin(tilt),2.328+p*Math.sin(tilt)+y*Math.cos(tilt)]
  function tube(p,r,len,tint,y=0,z=0,mat='brass'){
    b.cylinder(mat,tint,...point(p,y),z,r,len,r,tilt-half)
  }
  tube(-2.113,.237,1.104,slate)
  tube(-2.707,.334,.146,bronze)
  tube(.414,.514,4.474,0xb27a39)
  tube(2.485,.618,.544,bronze)
  tube(2.769,.533,.021,0x41748a,0,0,'polished')
  for(const p of [-1.802,-1.71,-.237,.218,2.176,2.69])tube(p,p>2.3?.648:.568,.064,gold)
  for(const p of [-1.48,-.73]){
    b.block('brass',gold,...point(p,.251),-.166,.089,.307,.062,tilt)
    tube(p,.182,.073,gold,.428,-.166)
  }
  tube(-1.154,.131,1.469,0x405849,.428,-.166)
  tube(-.411,.186,.067,gold,.428,-.166)
}

function field(b,f){
  const t=(1+f)/16
  b.block('caseGlass',0xeeb44a,0,t,0,2.98,2*t,2.98)
  for(const s of sides)for(const u of sides){
    b.block('flame',gold,s*1.478,t,u*1.478,.026,2*t,.026)
    b.block('flame',gold,0,t+s*(t-.021),u*1.478,2.98,.024,.03)
    b.block('flame',gold,u*1.478,t+s*(t-.021),0,.03,.024,2.98)
    b.panel('aura',gold,0,t,u*1.437,4.43,3.21,1,0,0,u>0?0:Math.PI)
  }
  for(let i=0;i<13;i++){
    const x=(i-6)*.223
    b.block('flame',i%3?0xce8637:0xffeca1,x,t,.13*Math.cos(i*3),.008,2*t,.013)
  }
}

function craft(b,o){
  // The two overlapping sprites have the same footprint. The lower one
  // is the shadow on the field, and the upper one carries the hull.
  if(o.frame&1){
    b.shade(0,0,0,9.43,8.99)
    for(const s of sides)b.shade(-.45,0,s*2.763,6.48,2.15)
    return
  }
  const enamel=0xa83827,alloy=0xa19986
  b.ball('brass',bronze,-.318,.441,0,6.116,.997,2.037)
  b.ball('brass',gold,.354,.526,0,4.783,.863,1.893)
  b.ball('polished',0x344854,.847,.871,0,2.036,.742,1.217)
  for(const s of sides){
    b.beam('forged',alloy,-1.217,.414,s*1.81,1.802,.16,3.11)
    b.beam('brass',enamel,-1.214,.506,s*1.81,.829,.083,2.867)
    b.ball('brass',bronze,-1.109,.435,s*2.971,4.613,.987,1.462)
    b.ball('brass',alloy,-1.693,.621,s*2.971,3.354,.746,1.392)
    b.block('brass',enamel,-.786,.792,s*2.979,2.716,.136,.272)
    b.cylinder('forged',slate,-3.114,.446,s*2.971,.943,.42,.943,half)
    b.cylinder('iron',0x241f23,-3.352,.446,s*2.971,.609,.072,.609,half)
    b.beam('brass',enamel,1.465,.511,s*.901,1.883,.176,.498,0,0,-s*.19)
    b.cylinder('iron',slate,2.861,.53,s*1.021,.134,1.72,.134,half)
    for(let i=0;i<5;i++)b.block('forged',slate,-1.82+i*.247,.527,s*1.71,.05,.081,1.244)
  }
}

export function instrument(b,o){
  switch(o.shape){
    case 284:sundial(b,o.frame&31);break
    case 744:telescope(b);break
    case 768:field(b,o.frame&15);break
    case 267:craft(b,o);break
    default:return false
  }
  return true
}
