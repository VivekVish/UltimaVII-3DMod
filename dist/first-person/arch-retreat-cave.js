// The passage is cut through shape 931. Its outer four lanes line up
// with the inner four. Keep the footings in the two rock jambs.
const sides=[-1,1],iron=0x403739,brass=0xb0834e,oak=0x805036,tar=0x50372b
const slabs=[0x82796a,0x776b61,0x877d71,0x716a61,0x655f58,0x797266,0x867563]

function lamp(b,lights,x){
  b.box('forged',iron,x,1.48,.29,.241,.56,.097)
  b.block('forged',iron,x,1.804,.43,.062,.069,.38)
  b.ring('brass',brass,x,1.766,.564,.149,.149,.132)
  b.spire('forged',iron,x,1.662,.564,.384,.189,.384)
  b.fire('flame',0xffbb58,x,1.172,.564,1.62,2.16,1.62)
  for(const h of [1.165,1.555]){
    b.tower('forged',iron,x,h,.564,.348,.078,.348)
    b.tower('brass',brass,x,h,.564,.354,.023,.354)
  }
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    b.block('forged',iron,x+.137*Math.cos(a),1.364,.564+.137*Math.sin(a),.022,.39,.023)
  }
  b.spire('brass',brass,x,1.072,.564,.238,.116,.238,Math.PI)
  b.panel('aura',0xffc579,x,1.38,.719,1.26,1.24)
  lights.push(b.point(x,1.394,.881))
}

function shore(b,lights,outer){
  for(const s of sides){
    const x=2.102*s
    b.shade(x,.053,0,1.42,1.22)
    b.box('stone',slabs[3],x,.217,0,.594,.494,.675)
    b.box('wood',oak,x,1.508,0,.412,2.212,.442)
    b.box('wood',tar,1.716*s,2.363,0,.234,1.226,.281,s*.884)
    for(const h of [.504,.767,2.022,2.503]){
      b.box('forged',iron,x,h,0,.46,.099,.471)
      for(const t of sides)b.foliage('brass',brass,x+t*.129,h,.241,.065,.065,.054)
    }
    if(outer)lamp(b,lights,x)
  }
  b.box('wood',tar,0,2.69,0,5.281,.361,.52)
  b.box('wood',oak,0,2.911,0,5.589,.106,.629)
  for(const s of sides){
    for(const x of [1.344,2.104,2.433]){
      b.block('forged',iron,x*s,2.689,0,.114,.397,.558)
      b.tower('brass',brass,x*s,2.695,.288,.082,.058,.082,0,Math.PI/2)
    }
    b.block('brass',brass,s*.933,2.695,.268,.792,.022,.026)
    for(let i=0;i<3;i++)b.block('brass',brass,s*(.635+.229*i),2.695,.279,.092,.092,.032,Math.PI/4)
  }
  // Repeat the hall's silver pendant over the lintel.
  b.tower('forged',iron,0,2.708,.27,.886,.146,.886,0,Math.PI/2)
  b.tower('boards',0x852f27,0,2.708,.342,.74,.038,.74,0,Math.PI/2)
  b.ring('brass',brass,0,2.708,.357,.842,.842,.195)
  b.triangle('forged',0xe4ded2,0,2.889,.371,.581,.492,1,Math.PI)
  b.triangle('boards',0x632c27,0,2.821,.377,.343,.291,1,Math.PI)
}

export function retreatPass(b,o,lights){
  if(o.actor||o.x!==1785||o.y!==2862||o.z!==0||o.shape!==198)return
  b.origin(1783.5,0,2867.51)
  // Staggered flags bridge the abrupt terrain change at the shadow line.
  for(let row=0;row<10;row++){
    const cuts=row%2?[-2.37,-1.04,.331,1.353,2.37]:[-2.37,-1.634,-.49,.813,2.37]
    for(let j=0;j<4;j++){
      const i=row*4+j
      if((row===0||row===9)&&(j===0||j===3)||i===1)continue
      const x=(cuts[j]+cuts[j+1])/2,z=1.565-row*.727
      b.box('stone',slabs[i%7],x,-.019+.006*Math.sin(i*7),z,cuts[j+1]-cuts[j]-.013,.112,.719,0,0,.007*Math.cos(i))
    }
  }
  shore(b,lights,true)
  b.origin(1783.5,0,2863.51,Math.PI)
  shore(b,lights,false)
}
