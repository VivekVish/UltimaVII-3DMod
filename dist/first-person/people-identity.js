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

// Face 4 has a broad, level chin below the angled jaw, high cheekbones
// and a strong brow. Keep the eyes and the speech seam on the fitted scan.
const dupreFeatures=[
  // Tuck the scan's swept forelock under the fringe.
  [.76,1.02,.69,.46,-.063,0,-.105,0],
  [.76,-1.29,.68,.78,.123,-.043,.037,0],
  [.32,-1.61,.65,.52,.162,-.061,.075,0],
  [.78,-.37,.54,.5,.046,0,.064,0],
  [.76,-.81,.44,.41,-.032,0,-.048,0],
  [.47,.245,.555,.292,0,-.034,.091,0],
  [.51,0,.46,.235,-.024,0,-.039,-.072],
  [0,-.22,.35,.6,.105,0,.095,0],
  [0,-.55,.394,.342,.058,-.016,.021,0],
  [0,-1,.73,.347,-.122,-.016,-.012,-.11]
]

function features(id,name,style){
  if(style.dupre)return dupreFeatures
  // Give the large planes a common structure. A longer midface tends to
  // be narrower, and a full cheek softens the hollow below the bone.
  // Keep the chin, jaw angle and nose profile independent of one another.
  const trait=rate=>Math.cos(id*rate)
  const length=trait(1.361),breadth=.77*trait(3.65)-.23*length
  const jaw=trait(1.723),chin=trait(7.787),point=trait(2.124)
  const bone=trait(2.399),pads=trait(1.19),height=trait(3.031)
  const eyes=trait(5.376),brow=trait(4.17),arch=trait(1.643)
  const bridge=trait(.57),tip=trait(2.704),nose=trait(2.88)
  const mouth=trait(.918),fullness=trait(1.093)
  // Keep the individual cheekbones. Let the soft tissue below them
  // follow the build, particularly on the fuller and leaner faces.
  const mass=style.physique?.fullness??0,soft=mass*(.4+.6*Math.abs(mass))
  // The bald scan ends at the jaw. Its last row stretches to the
  // collar, so keep the added volume above that row.
  const short=name==='bald'
  // The outfit fit already widens or slims the entire jaw.
  // Avoid compounding the extremes on especially broad or narrow builds.
  const taper=.106*jaw-.35*((style.jaw??1)-1)-.24*((style.width??1)-1)-.019*(breadth+pads)
  const fitted=style.glasses||style.patch||style.blindfold||style.mouse
  const relief=fitted?.4:1
  const elder=name==='elder'
  return [
    [0,-.27,1.76,1.89,.109*breadth,0,0,0],
    [0,-1.27,2.14,1.16,0,-.094*length,0,0],
    [.75,-1.16,.79,1.02,taper+.095*soft,0,.04*jaw+.029*soft,0],
    // Round the underside of the jaw into the neck below the speech cut.
    ...(!elder&&name!=='beard'&&soft>0?[
      [.52,short?-1.38:-1.73,1.13,short?.32:.57,.16*soft,-.028*soft,(short?.05:.135)*soft,0]
    ]:[]),
    [0,-1.55,.94,.52,.157*point,-.068*chin,.069*trait(1.883),0,.019*trait(.844)],
    // Shape the lower outline of the beard, including the long silver tip.
    ...(elder?[[0,-2.93,1.84,1.8,.26*trait(.877),.233*trait(2.52),.084*jaw,0]]:
      name==='beard'?[[0,-2.19,1.73,1.07,.18*point,style.trim?0:.158*trait(2.52),.057*jaw,0]]:[]),
    [.72,-.405+.091*height,.645,.62,.055*bone,0,.068*bone,0],
    [.65,-.737,.68+.13*Math.abs(soft),.72,.024*pads+.088*soft,0,.074*pads-.014*bone+.09*soft,0],
    // Eye spacing and depth, then the inner brow and outer arch.
    [.496,0,.526,.368,.089*eyes,0,-.036*brow,.128*trait(.738)],
    [.395,.298,.436,.307,.028*eyes,.047*brow,.056*brow*relief,0],
    [.685,.294,.355,.291,0,.032*arch+.013*brow,.029*arch*relief,0],
    // A high bridge need not end in a long or a wide nose. A slight
    // off-centre tip breaks the mirror symmetry without moving the lips.
    [0,-.206,.373,.565,.136*trait(1.221),0,.073*bridge*relief,0],
    [0,-.54,.414,.373,.146*nose,.048*tip,.081*trait(2.031)*relief,0,.022*trait(1.537)],
    [.217,-.591,.217,.265,.111*nose,.011*tip,.018*nose,0],
    [0,-1,.792,.334,.168*mouth,0,.043*fullness,.217*fullness]
  ]
}

// Apply to the fitted copy of the portrait, before cutting the lip seam.
export function identity(g,name,spec,style,id,obj){
  if(style.type==='child'&&id!==0&&obj?.name!=='Ellen')return sculptFace(g,spec,childFeatures(style,id))
  if(!Number.isInteger(id)||id<=0||reserved.has(id)||obj?.name==='Ellen'||style.fixed||style.veil||style.seer||
    style.alagner||style.shamino||style.zorn||style.danag||style.sintag||
    style.batlin||style.erethian||style.chuckles||style.penumbra||style.sultan)return
  return sculptFace(g,spec,features(id,name,style),name==='elder'?.82:1,true)
}

// In units of the portrait's eye-to-mouth distance, with eyes at y=0.
// Each field is [centre X, centre Y, radius X, radius Y, width factor,
// elevation, depth, vertical stretch factor, optional lateral shift].
// X is mirrored except for that final offset. The eye and
// mouth fields stretch vertically about their centres to preserve the rig.
export function sculptFace(g,spec,fields,strength=1,fitMouth=false){
  const {position:p,normal:n}=g.attributes,unit=spec.eye-spec.lips
  function deform(x,y,z,i){
    const u=x/unit,v=(y-spec.eye)/unit,a=Math.abs(u)
    if(z<=.043)return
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
      const lateral=u*f[4]+(f[8]??0),vertical=f[5]+(v-f[1])*f[7]
      dx+=w*lateral;dy+=w*vertical;dz+=w*f[6]
      xx+=wx*lateral+w*f[4]*gain;xy+=wy*lateral
      yx+=wx*vertical;yy+=wy*vertical+w*f[7]*gain
      zx+=wx*f[6];zy+=wy*f[6]
    }
    if(i===undefined)return [x+unit*gain*dx,y+unit*gain*dy]
    if(!dx&&!dy&&!dz)return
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
    if(!length)return
    const inv=1/length
    n.setXYZ(i,X*inv,Y*inv,Z*inv)
  }
  for(let i=0;i<p.count;i++)deform(p.getX(i),p.getY(i),p.getZ(i),i)
  if(!fitMouth||!spec.width)return
  // Carry the speech cut with the painted lips. Both landmarks lie in
  // front of the depth falloff. The centre and corners can move by
  // different amounts as the jaw narrows or the midface lengthens.
  const [,lips]=deform(0,spec.lips,1)
  const [width,edge]=deform(spec.width,spec.lips+(spec.corner??0),1)
  return {lips,width,corner:edge-lips}
}
