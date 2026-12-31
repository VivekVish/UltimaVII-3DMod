// Ornament follows the footprint and orientation of the live Exult modules.
// All detail is batched by material with the surrounding structure.
const signs = [-1,1]
const half = Math.PI/2, eighth = Math.PI/8
const brass = 0xdbad61, iron = 0x594748, oak = 0x986746, dark = 0x61452e
const ashlar = 0xbfb49e, slate = 0x77838f

export function hangingSign(b) {
  const {box, ring, cylinder, ball} = b
  // The original sign projects three squares from the stable's front wall.
  box('wood',oak,-.77,1.68,0,3.71,.155,.17)
  box('wood',dark,-1.93,1.28,0,1.46,.14,.13,.64)
  box('forged',iron,-.77,1.788,0,3.83,.053,.204)
  for (const pos of [-1.72,-.56,.56,1.03]) {
    box('forged',iron,pos,1.69,0,.087,.23,.21)
    for (const face of signs) ball('brass',brass,pos,1.69,face*.105,.045,.045,.045)
  }
  ball('brass',brass,1.19,1.68,0,.175,.175,.175)
  for (const x of signs) {
    for (let i=0;i<5;i++) ring('forged',iron,x*.56,1.61-i*.078,0,.085,.124,.11,0,0,i%2*half)
  }
  box('wood',dark,0,.81,0,1.63,1.06,.136)
  for (const face of signs) {
    box('boards',0x628c82,0,.81,face*.081,1.49,.931,.044)
    for (const side of signs) {
      box('brass',brass,0,.81+side*.445,face*.109,1.48,.021,.023)
      box('brass',brass,side*.717,.81,face*.109,.02,.87,.021)
      for (const corner of signs) {
        box('forged',iron,side*.681,.81+.388*corner,face*.124,.118,.119,.027,Math.PI/4)
        ball('brass',brass,side*.681,.81+.388*corner,face*.149,.039,.039,.032)
      }
      // Small stylised sprigs flank the cast brass horseshoe.
      box('brass',brass,side*.53,.8,face*.132,.021,.57,.022,-side*.31)
      for (let i=0;i<6;i++) {
        const sy = .629+i*.066
        b.foliage('brass',brass,side*(.46+i*.019+(i%2===0?.03:-.03)),sy,face*.131,.055,.134,.027,side*(i%2===0?-.83:.39))
      }
      box('brass',brass,side*.25,1.09,face*.134,.19,.069,.061)
    }
    for (let i=0;i<22;i++) {
      const a = (i-10.5)*.212
      const x = .319*Math.sin(a), y = .826-.312*Math.cos(a)
      box('brass',brass,x,y,face*.14,.077,.095,.072,a)
      if (i%3===0) cylinder('forged',iron,x,y,face*.179,.029,.012,.029,0,half)
    }
  }
}

export function gatehouse(b) {
  const {box,tower,spire,cylinder,ball} = b
  gateMasonry(box)
  // Raised sentry rooms rest on the existing parapet edges. Leave a clear
  // route across the battlements at lift 5 and through the original gateway.
  for (const s of signs) {
    const x = s*3.55
    tower('masonry',0x989993,x,3.65,0,3.68,2.13,3.68,0,0,eighth)
    for (const y of [2.62,4.46,4.68]) tower('plaster',ashlar,x,y,0,3.96,.164,3.96,0,0,eighth)
    spire('shake',slate,x,6.47,0,4.48,3.7,4.48,0,0,eighth)
    for (let i=0;i<8;i++) {
      const a = i*Math.PI/4, dx=Math.sin(a), dz=Math.cos(a)
      box('wood',dark,x+1.78*dx,3.56,1.78*dz,.48,1.06,.14,0,0,a)
      box('glass',0xdab16a,x+1.87*dx,3.56,1.87*dz,.271,.89,.032,0,0,a)
      box('wood',dark,x+1.89*dx,3.56,1.89*dz,.33,.055,.043,0,0,a)
      for (const y of [3,4.12]) box('plaster',ashlar,x+1.78*dx,y,1.78*dz,.66,.14,.41,0,0,a)
      box('wood',dark,x+1.75*dx,2.38,1.75*dz,.28,.47,.49,0,.42,a)
      box('forged',iron,x+1.02*dx,6.44,1.02*dz,.059,.066,4.28,0,1.056,a)
    }
    cylinder('forged',iron,x,8.36,0,.079,.83,.079)
    ball('brass',brass,x,8.47,0,.27,.27,.27)
    b.cone('brass',brass,x,8.84,0,.125,.46,.125)
    for (const side of signs) {
      box('masonry',0x99948b,x,1.42,side*1.66,2.87,2.23,1.22)
      box('plaster',ashlar,x,2.47,side*1.83,3.15,.22,1.32)
      box('forged',iron,x,2,side*2.3,1.94,.076,.09)
      b.banner('cloth',0xffffff,x,.52,side*2.38,1.21,2.92,.17,0,0,side>0?0:Math.PI)
      for (const v of signs) {
        ball('brass',brass,x+v*.98,2,side*2.3,.127,.127,.127)
        box('forged',iron,x+v*.71,1.97,side*2.2,.078,.071,.45)
      }
    }
  }
  for (const side of signs) {
    box('wood',dark,0,2.48,side*1.49,4.21,.3,.41)
    for (let i=-3;i<=3;i++) {
      box('wood',oak,i*.57,1.99,side*1.52,.179,1.05,.18)
      box('wood',dark,i*.57,2.3,side*1.82,.097,.14,.83,-.19)
    }
    box('shake',slate,0,2.97,side*.91,4.7,.16,2.04,0,.44,side>0?0:Math.PI)
  }
}

// The masonry reaches down from the overhead map tile. Keep the outer
// piers clear of the next walkable tile and use these stones for picking.
export function gateMasonry(box,openDeck=false) {
  for (const side of signs) {
    const z = side*2.04
    // On an open wall walk the adjoining fortress blocks already support
    // the arch. The extra tall piers belong to the sentry rooms only.
    if(!openDeck)for(const s of signs) {
      const x = s*3.55
      box('masonry',0x979593,x,.3,side*1.75,2.76,4.52,.71)
      for (const v of signs) {
        for(let j=0;j<10;j++) {
          box('plaster',j%2===0?0xa79b86:ashlar,x+v*1.24,-1.78+j*.44,side*2.11,j%2?.49:.36,.434,.32)
        }
      }
    }
    // Radially laid voussoirs span the full opening.
    for (let i=-7;i<=7;i++) {
      const a = i*.19, large=i===0
      const x = 2.13*Math.sin(a), y = 1.05*Math.cos(a)-.92
      const width = .19*Math.hypot(2.13*Math.cos(a),1.05*Math.sin(a))
      box('plaster',large ? 0xdaccac : i%2 ? ashlar : 0xa49d8e,x,y,z,
        width+.022,large?.57:.43,large?.68:.48,-Math.atan(.493*Math.tan(a)))
    }
    for (const v of signs) {
      box('plaster',ashlar,2.025*v,-1.3,z,.34,1.44,.48)
      box('plaster',0xbaab90,2.025*v,-.72,z,.49,.15,.71)
    }
  }
}

export function ivy(b, x, y, z, height, seed) {
  // Layer thin runs of leaves along the wall, allowing the carved stone
  // behind them to show through. Placement remains stable across rebuilds.
  let v = seed|0
  function rand() { return ((v=Math.imul(1664525,v)+1013904223|0)>>>0)/4294967296 }
  for(let j=-2;j<=2;j++) {
    const len = height*(.46+rand()*.54)
    const n = Math.ceil(len*12)
    for(let i=0;i<n;i++) {
      const t = i/n
      const cx = x+j*.13+.057*Math.sin(t*8+j)
      const cy = y-t*len, cz = z+.034*rand()
      const color = [0x425829,0x7c8c42,0x697b31,0x3d5122,0x749145][Math.floor(rand()*5)]
      const leaf = (.165+rand()*.09)*(1-.38*t)
      b.foliage('iron',color,cx+(i%2===0?.034:-.034),cy,cz,.69*leaf,leaf,.037,rand()*1.4-.7,.54+rand()*.58,rand()-.5)
      if (i%2===0) b.block('iron',0x596633,cx,cy,cz-.009,.009,.183,.009,.16*Math.cos(i))
    }
  }
}

export function gable(b) {
  const {box,cylinder,ring,ball} = b
  for (const t of signs) {
    box('wood',dark,4.36,1.29,t*2.55,.22,.22,3.52,0,t*.62)
    box('wood',oak,4.29,.87,t*1.39,.19,1.72,.15)
    box('wood',oak,4.29,.59,t*2.21,.22,1.13,.13)
    box('wood',dark,4.47,1.78,t*2.2,.17,.17,5.87,0,t*.631)
    box('wood',0x936c49,4.55,1.91,t*2.2,.075,.06,5.93,0,t*.631)
    box('wood',dark,4.31,.81,t*1.95,.16,.12,1.31,0,-t*.54)
    for(let j=0;j<=8;j++) {
      const z = t*(.18+j*.487), y = 3.52-Math.abs(z)*.73
      box('wood',0x9f7348,4.21,y-.31,z,.46,.147,.149,0,t*.63)
      ball('brass',brass,4.63,y-.13,z,.049,.043,.045)
    }
    box('forged',iron,4.52,3.39,t*.39,.172,.148,1.77,0,t*.632)
    ring('brass',brass,4.56,3.95,-t*.45,.297,.297,.178,0,0,half)
  }
  box('wood',dark,4.32,.14,0,.31,.23,8.81)
  // Pulley, rim, axle, rope and weather cap on the hayloft crane.
  cylinder('wood',oak,4.91,2.08,0,.33,.21,.33,0,half)
  for (const x of [4.81,5.01]) {
    ring('forged',iron,x,2.08,0,.46,.46,.346,0,0,half)
    box('forged',iron,x,2.25,0,.077,.39,.054)
  }
  cylinder('brass',brass,4.91,2.08,0,.074,.38,.074,0,half)
  cylinder('plaster',0xb79561,4.91,1.39,-.167,.032,1.47,.032)
  ring('forged',iron,4.91,.61,-.167,.19,.22,.15,0,0,half)
}

// Tack hangs from the end posts and the dirty straw stays inside the stalls.
// The murder scene, clue and approach remain clear of decorative objects.
export function stall(b, side, z) {
  let bits = 137 + Math.floor(z*121 + side*379)
  const rnd = () => ((bits = Math.imul(1664525,bits)+1013904223|0)>>>0)/4294967296
  const {block,ring,cylinder} = b, x = side*7.5
  cylinder('forged',iron,x,-.76,z+.19,.045,.31,.045,0,half)
  ring('brass',brass,x,-.83,z+.29,.14,.17,.19)
  if (z>0) {
    const hemp = side*z>0 ? 0xae9065 : 0x88674a
    for(let i=0;i<5;i++) {
      ring('wood',hemp,x+(rnd()-.5)*.08,-1.14,z+.23+.029*i,.36,.814,.181,.02*(2-i))
    }
    block('wood',dark,x,-.88,z+.28,.294,.098,.215)
    b.ball('brass',brass,x,-.88,z+.387,.045,.045,.046)
  }
  // Short splinters with a tapered end and small changes of hue.
  const colors = [0xe2ba6b,0x775834,0xa47830,0xc68d46]
  for (let i=0;i<117;i++) {
    const dx = x+side*(rnd()*5.42-.25), dz=z-2.2+rnd()*4.3
    b.foliage('iron',colors[i%4],dx,-2.483+rnd()*.021,dz,
      .038+rnd()*.433,.008,.01+rnd()*.02,(rnd()-.5)*.175,0,rnd()*Math.PI)
  }
}

// The long east front of Trinsic's Fellowship hall has a meeting room
// between two lower wings. The circular light, cupola and flues
// stay entirely above its original tile-roof line.
export function meetingHall(b) {
  const {block, cylinder, ring, tower, spire} = b
  b.origin(1039.5,2.5,2215.5)
  // Timber tracery divides the round window over the main doors.
  cylinder('wood',dark,.14,2.52,0,3.64,.24,3.64,half)
  cylinder('glass',0xffdb9d,.28,2.52,0,3.18,.06,3.18,half)
  ring('wood',oak,.33,2.52,0,3.67,3.67,1.02,0,0,half)
  ring('brass',brass,.36,2.52,0,1.08,1.08,.43,0,0,half)
  for(let i=0;i<6;i++) block('wood',dark,.338,2.52,0,.057,.076,3.21,0,i*Math.PI/6)
  block('wood',dark,.236,.57,0,.24,.224,15.7)
  for(const side of signs) {
    block('wood',dark,.42,3.08,side*4.18,.17,.25,10.64,0,.605*side)
    block('wood',oak,.51,3.12,side*4.18,.095,.07,10.67,0,.605*side)
    for (const offset of [2.19,3.94,5.74]) {
      const height=5.44-.69*offset
      block('wood',dark,.167,.49+height/2,side*offset,.183,height,.182)
    }
    block('wood',oak,.194,1.54,side*3.09,.15,.143,2.54,0,-side*.83)
    // High stacks at the outer ends of the two residential wings.
    const z = side*13.28
    block('masonry',ashlar,-2.84,3.7,z,1.29,3.64,1.41)
    for (const level of [4.89,5.52]) block('plaster',ashlar,-2.84,level,z,1.43,.18,1.64)
    for (const t of signs) cylinder('stone',0x936041,-2.84,5.88,z+t*.32,.46,.57,.46)
  }
  // Open lantern on the central ridge with octagonal columns and a finial.
  const cap = 0x647f84
  tower('stone',ashlar,-3.44,5.72,0,3.31,1.98,3.31,0,0,eighth)
  for (const y of [6.57,8.38]) tower('wood',dark,-3.44,y,0,3.51,.22,3.51,0,0,eighth)
  for (let i=0;i<8;i++) {
    const angle = i*Math.PI/4+eighth
    const x = -3.44+Math.cos(angle)*1.47, z = Math.sin(angle)*1.47
    block('wood',oak,x,7.49,z,.184,1.86,.184,0,0,angle)
    block('wood',dark,x,8.19,z,.32,.24,.32,0,0,angle)
  }
  b.cone('brass',0xb58244,-3.44,7.74,0,1.2,1.34,1.2)
  tower('brass',brass,-3.44,7.09,0,1.31,.118,1.31)
  spire('shake',cap,-3.44,10.07,0,4.09,3.42,4.09,0,0,eighth)
  cylinder('forged',iron,-3.44,11.97,0,.079,.67,.079)
  b.ball('brass',brass,-3.44,12.02,0,.35,.35,.35)
  b.cone('brass',brass,-3.44,12.39,0,.168,.67,.168)
}
