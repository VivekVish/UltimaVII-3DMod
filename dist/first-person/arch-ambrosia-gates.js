// The hinges move and even change shape when unlocked. Anchor the
// jambs to the permanent stone piers next to the four-tile opening.
const sides=[-1,1],slate=0x535966,onyx=0x35343b,gold=0xb18349,iron=0x463e38
const blocks=[0x81796c,0x746d64,0x837a73,0x77766f,0x706960]

function brazier(b,lights,x){
  b.box('forged',iron,x,1.24,.675,.236,.468,.227)
  b.box('forged',iron,x,1.22,.872,.083,.091,.535)
  b.box('forged',iron,x,1.069,.899,.071,.076,.412,0,-.756)
  b.spire('forged',iron,x,1.305,1.063,.455,.244,.455,0,Math.PI)
  b.tower('brass',gold,x,1.409,1.063,.451,.071,.451)
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4
    b.spire('forged',iron,x+Math.cos(a)*.201,1.493,1.063+Math.sin(a)*.201,.071,.202,.071)
  }
  b.fire('flame',0xffbd68,x,1.421,1.063,2.31,3.028,2.31)
  b.panel('aura',0xffad50,x,1.656,1.146,1.62,1.86)
  lights.push(b.point(x,1.683,1.259))
}

function crown(b,south){
  // A falling star over the outer gate, three rays over the inner one.
  b.tower('forged',iron,0,2.815,.489,1.016,.214,1.016,0,Math.PI/2)
  b.tower('plaster',south?0x603325:0x224346,0,2.815,.601,.884,.061,.884,0,Math.PI/2)
  b.ring('brass',gold,0,2.815,.635,.975,.975,.231)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,r=south&&i%4===0?.235:.29
    b.foliage('brass',i%2?gold:0xe7c487,Math.sin(a)*r,2.815+Math.cos(a)*r,.641,
      .079,.752-2*r,.086,-a)
  }
  b.foliage('brass',0xf1cb89,0,2.815,.654,.351,.371,.178,Math.PI/4)
  b.foliage('forged',south?0x963727:0x2b8789,0,2.815,.709,.224,.224,.117,Math.PI/4)
}

// A worn version of the lintel star on the original pushable block.
// Each face uses its own local coordinates as the wall swings north.
export function carvedPanel(b,o){
  if(o.x!==2697||o.y!==293||o.z||o.actor||o.quality!==0)return
  const open=o.shape===828&&o.d===4&&o.w===1
  if(!open&&!(o.shape===845&&o.w===4&&o.d===1))return
  // The beam above the pivot remains seated in the fixed rock.
  b.origin(2695.5,0,293)
  b.box('stone',slate,0,2.681,0,4.893,.338,1.056)
  for(let i=-2;i<=2;i++){
    b.box('stone',blocks[i+2],i*.918,3.013,0,.909,.329,.973)
    b.rock('basalt',0x9d9790,i*.831,3.729+.117*Math.sin(i*7.3),0,1.867,1.527,1.611,.06*i,-.153,i*.31)
  }
  b.origin(open?2697:2695.5,0,open?291.5:293,open?-Math.PI/2:Math.PI)
  for(const s of sides){
    b.shade(s*1.875,.018,.522,.57,1.19)
    b.block('plaster',onyx,s*1.953,1.321,.398,.042,2.115,.015)
  }
  b.box('stone',0x635d56,0,1.356,.407,1.197,.821,.091)
  b.tower('plaster',0x443f3b,0,1.35,.463,.744,.066,.744,0,Math.PI/2)
  b.ring('stone',blocks[2],0,1.35,.48,.781,.781,.161)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    b.foliage('stone',blocks[i%5],.215*Math.sin(a),1.35+.215*Math.cos(a),.493,.079,.206,.057,-a)
  }
  b.block('plaster',0xb09771,0,1.35,.5,.161,.161,.05,Math.PI/4)
  b.block('plaster',0x574c45,0,1.35,.53,.084,.084,.023,Math.PI/4)
  for(const s of sides)for(const t of sides)
    b.block('plaster',blocks[3],.473*s,1.351+.21*t,.458,.071,.071,.029,Math.PI/4)
}

export function ambrosiaGate(b,lights,anchor){
  const south=anchor.y===319,x=south?2695.5:2726.5
  if(anchor.x!==(south?2698:2724)||(!south&&anchor.y!==254))return
  b.origin(x,0,anchor.y)
  for(const s of sides){
    const u=s*2.438
    b.shade(u,.038,0,1.87,1.97)
    b.box('stone',slate,u,.209,0,.93,.422,1.32)
    b.box('stone',onyx,u,1.585,0,.744,2.421,1.113)
    for(const h of [.432,2.322,2.613]){
      b.box('stone',blocks[0],u,h,0,.879,.157,1.289)
      b.block('brass',gold,u,h+.012,0,.883,.033,1.299)
    }
    b.box('stone',slate,u,2.841,0,1.054,.404,1.276)
    b.box('stone',blocks[1],u,3.074,0,1.247,.138,1.362)
    for(const v of sides)b.box('stone',slate,u+.241*v,1.347,0,.112,1.724,1.198)
    b.box('stone',blocks[3],s*3.62,2.583,0,1.44,.235,.952)
    b.rock('basalt',0x928d88,3.89*s,3.46,0,2.594,1.94,1.65,s*.16)
  }
  // Tie the top of the freestanding wall into the rock vault.
  for(let i=-2;i<=2;i++)b.rock('basalt',0x8e8a86,1.224*i,3.714+.128*Math.sin(9*i),
    -.058,2.254,1.851,1.504,.103*i,.129,i*.342)
  for(let i=-3;i<=3;i++)b.box('stone',blocks[(i+5)%5],.554*i,2.838,0,.548,.633,.873)
  b.box('stone',onyx,0,3.18,0,4.143,.155,1.081)
  b.block('brass',gold,0,2.538,0,4.118,.041,.968)
  for(const s of sides){
    b.origin(x,0,anchor.y,s<0?Math.PI:0)
    // Broken courses of flagstones share the existing walking plane.
    for(let i=0;i<3;i++)for(let j=0;j<4;j++){
      const edge=i!==0&&(j===0||j===3)
      if(i===2&&edge)continue
      b.box('stone',blocks[(i+2*j+2+s)%5],j-1.5,-.021,.411+.813*i,.983,edge?.088:.114,.801)
    }
    for(const t of sides){
      for(let i=0;i<5;i++){
        const u=t*(.689+.262*i)
        b.block('forged',iron,u,2.823,.457,.224,.224,.054,Math.PI/4)
        b.block('brass',gold,u,2.823,.491,.143,.143,.023,Math.PI/4)
        b.block('forged',onyx,u,2.823,.509,.089,.089,.017,Math.PI/4)
      }
      for(const h of [2.63,3.012])b.block('brass',gold,t*1.199,h,.464,1.476,.019,.029)
      if(s===-1)brazier(b,lights,t*2.438)
    }
    crown(b,south)
  }
}
