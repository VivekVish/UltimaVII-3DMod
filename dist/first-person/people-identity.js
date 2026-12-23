// A portrait can occur on many NPCs. Key the differences to the enduring
// NPC number, never the runtime handle, outfit, time, or place. Bespoke
// portraits and the two fitted headdresses keep their original proportions
// even if the character changes clothes.
const reserved=new Set([150,191,236])

function features(id,child){
  // Independent cycles keep characters with adjacent numbers distinct.
  const trait=rate=>Math.cos(id*rate)
  const jaw=trait(1.723),cheek=trait(2.399),breadth=trait(3.65)
  const eyes=trait(5.376),brow=trait(4.17),bridge=trait(.57),chin=trait(7.787)
  const nose=trait(2.88),mouth=trait(.918)
  return [
    // Breadth, jaw angles and chin.
    [0,-.27,1.69,1.77,.098*breadth,0,0,0],
    [.72,-1.03,.693,.963,child?.037*jaw:.115*jaw,0,.031*jaw,0],
    [0,-1.54,.96,.452,child?.043:.171*jaw,child?.162:-.094*chin,child?-.065:.061*jaw,0],
    // Cheekbones and the softer pads below them.
    [.68,-.47,.64,.8,.057*cheek,0,.05*cheek,0],
    [.615,-.78,.592,.65,child?.109:.035*breadth,0,child?.14:.052*mouth,0],
    // Eye spacing, aperture and brow ridge.
    [.496,0,.478,.408,child?.068:.076*eyes,0,child?.046:-.029*brow,child?.398:.13*chin],
    [.475,.328,.469,.303,.037*eyes,child?.029:.055*brow,child?-.049:.037*brow,0],
    // Nose bridge, tip, then lip width and fullness.
    [0,-.25,.355,.485,child?-.118:.126*nose,0,child?-.078:.05*bridge,0],
    [0,-.537,.461,.367,child?-.245:.234*nose,child?.11:-.048*bridge,child?-.12:.064*bridge,0],
    [0,-1,.732,.342,child?-.069:.134*mouth,0,child?.035:.04*mouth,child?.1:.165*trait(1.19)],
    // Broader forehead relative to the jaw in children.
    ...(child?[[0,.29,1.68,1.18,.166,0,.024,0]]:[])
  ]
}

// Apply to the fitted copy of the portrait, before cutting the lip seam.
export function identity(g,name,spec,style,id,obj){
  if(!Number.isInteger(id)||id<=0||reserved.has(id)||obj?.name==='Ellen'||style.fixed||style.veil||style.seer||
    style.alagner||style.shamino||style.zorn||style.danag||style.sintag||
    style.batlin||style.erethian||style.chuckles||style.penumbra||style.sultan)return
  sculptFace(g,spec,features(id,style.type==='child'),name==='elder'?.82:1)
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
