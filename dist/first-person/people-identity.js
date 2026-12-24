// A portrait can occur on many NPCs. Key the differences to the enduring
// NPC number, never the runtime handle, outfit, time, or place. Bespoke
// portraits and the two fitted headdresses keep their original proportions
// even if the character changes clothes.
const reserved=new Set([150,191,236])

// Relative to a child's face, adjust the chin, cheeks, eye spacing,
// brows, nose width, nose projection and lip width independently.
const childTraits={
  2:  [ .02, .02, .025, .025,-.08, .02, .02],       // Spark
  54: [-.036,.012,-.011,.052,-.045, .067,-.012],    // Coop
  171:[ .017,.026,.013,.014, .099,-.017,.069],      // Garritt
  178:[ .021,.019,.034,-.025, .035,-.029,.057],     // Tobias
  213:[ .02, .025,.008, .046,-.06,-.034,.06],       // Catherine
  31: [ .022,.025,.028,.05,  .05,-.038,-.03],       // Kristy
  32: [ .034,.035,-.02,.02, .058,-.026,-.062],      // Max
  33: [ .017,.022,.051,.02,-.07,-.05, .011]         // Nicholas
}
// Shape the underlying hair mass as well as the fine strands so the
// silhouette survives beyond the distance at which strands are culled.
const hairline={
  locks:   [[.73,1.36,.96,.81,.104,-.108,.05,0]],
  tousled: [[0,1.36,1.26,.85,0,-.129,.078,0],[.91,1.34,.68,1.04,.102,-.102,.06,0]],
  fringe:  [[0,1.41,1.34,.88,0,-.14,.019,0],[0,2.4,1.6,1.07,0,-.15,0,0]],
  crop:    [[0,1.75,1.65,1.28,-.069,-.12,-.124,0]]
}
function childFeatures(style,id){
  const [chin,pads,spacing,brow,nose,tip,mouth]=childTraits[id]||childTraits[style.small?32:2]
  const small=style.small
  return [
    [0,.29,1.68,1.18,small?.156:.127,0,.024,0],
    [.72,-1.03,.693,.963,pads-.045,0,.014,0],
    [0,-1.54,.96,.52,-.046+chin,.118+chin,-.056,0],
    [.68,-.47,.64,.8,.045+pads,0,.029+pads*.6,0],
    [.615,-.78,.592,.65,.067+pads,0,.085+pads*.6,0],
    [.496,0,.478,.408,.037+spacing,0,.026,small||style.face==='cropped' ? .42 : .27],
    [.475,.328,.469,.303,spacing*.4,brow,-.041,0],
    [0,-.25,.355,.485,-.114+nose*.55,0,-.062+tip*.6,0],
    [0,-.537,.461,.367,-.217+nose,.092-tip*.36,-.116+tip,0],
    // Keep the centre of the lips on the existing speech seam.
    [0,-1,.78,.38,-.042+mouth,0,-.086,.037],
    ...(hairline[style.cut]||[])
  ]
}

function features(id){
  // Independent cycles keep characters with adjacent numbers distinct.
  const trait=rate=>Math.cos(id*rate)
  const jaw=trait(1.723),cheek=trait(2.399),breadth=trait(3.65)
  const eyes=trait(5.376),brow=trait(4.17),bridge=trait(.57),chin=trait(7.787)
  const nose=trait(2.88),mouth=trait(.918)
  return [
    // Breadth, jaw angles and chin.
    [0,-.27,1.69,1.77,.098*breadth,0,0,0],
    [.72,-1.03,.693,.963,.115*jaw,0,.031*jaw,0],
    [0,-1.54,.96,.452,.171*jaw,-.094*chin,.061*jaw,0],
    // Cheekbones and the softer pads below them.
    [.68,-.47,.64,.8,.057*cheek,0,.05*cheek,0],
    [.615,-.78,.592,.65,.035*breadth,0,.052*mouth,0],
    // Eye spacing, aperture and brow ridge.
    [.496,0,.478,.408,.076*eyes,0,-.029*brow,.13*chin],
    [.475,.328,.469,.303,.037*eyes,.055*brow,.037*brow,0],
    // Nose bridge, tip, then lip width and fullness.
    [0,-.25,.355,.485,.126*nose,0,.05*bridge,0],
    [0,-.537,.461,.367,.234*nose,-.048*bridge,.064*bridge,0],
    [0,-1,.732,.342,.134*mouth,0,.04*mouth,.165*trait(1.19)]
  ]
}

// Apply to the fitted copy of the portrait, before cutting the lip seam.
export function identity(g,name,spec,style,id,obj){
  if(style.type==='child'&&id!==0&&obj?.name!=='Ellen')return sculptFace(g,spec,childFeatures(style,id))
  if(!Number.isInteger(id)||id<=0||reserved.has(id)||obj?.name==='Ellen'||style.fixed||style.veil||style.seer||
    style.alagner||style.shamino||style.zorn||style.danag||style.sintag||
    style.batlin||style.erethian||style.chuckles||style.penumbra||style.sultan)return
  sculptFace(g,spec,features(id),name==='elder'?.82:1)
}

// In units of the portrait's eye-to-mouth distance, with eyes at y=0.
// Each field is [centre X, centre Y, radius X, radius Y, width factor,
// elevation, depth, vertical stretch factor]. X is mirrored. The eye and
// mouth fields stretch vertically about their centres to preserve the rig.
export function sculptFace(g,spec,fields,strength=1){
  const {position:p,normal:n}=g.attributes,unit=spec.eye-spec.lips
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const u=x/unit,v=(y-spec.eye)/unit,a=Math.abs(u)
    if(z<=.043)continue
    // Leave the neck, hair and rear skull anchored. The same smooth
    // warp acts on every UV seam copy. It never touches the colour map.
    const s=Math.min(1,(z-.043)/.321),gain=strength*s*s*(3-2*s)
    const gradient=strength*6*s*(1-s)*unit/.321
    let dx=0,dy=0,dz=0,xx=1,xy=0,yx=0,yy=1,zx=0,zy=0
    for(let j=0;j<fields.length;j++){
      const f=fields[j],du=(a-f[0])/f[2],dv=(v-f[1])/f[3]
      const t=1-du*du-dv*dv
      if(t<=0)continue
      const w=t*t,wx=-4*t*du*Math.sign(u)/f[2]*gain,wy=-4*t*dv/f[3]*gain
      const lateral=u*f[4],vertical=f[5]+(v-f[1])*f[7]
      dx+=w*lateral;dy+=w*vertical;dz+=w*f[6]
      xx+=wx*lateral+w*f[4]*gain;xy+=wy*lateral
      yx+=wx*vertical;yy+=wy*vertical+w*f[7]*gain
      zx+=wx*f[6];zy+=wy*f[6]
    }
    if(!dx&&!dy&&!dz)continue
    p.setXYZ(i,x+unit*gain*dx,y+unit*gain*dy,z+unit*gain*dz)
    // The cofactor of the local deformation maps the authored normal
    // into the new surface. Rebuilding normals from split UV islands
    // would leave a hard seam through the forehead and nose.
    const xz=dx*gradient,yz=dy*gradient,zz=1+dz*gradient
    const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i)
    const X=(yy*zz-yz*zy)*nx+(yz*zx-yx*zz)*ny+(yx*zy-yy*zx)*nz
    const Y=(xz*zy-xy*zz)*nx+(xx*zz-xz*zx)*ny+(xy*zx-xx*zy)*nz
    const Z=(xy*yz-xz*yy)*nx+(xz*yx-xx*yz)*ny+(xx*yy-xy*yx)*nz
    const length=Math.sqrt(X*X+Y*Y+Z*Z)
    if(!length)continue
    const inv=1/length
    n.setXYZ(i,X*inv,Y*inv,Z*inv)
  }
}
