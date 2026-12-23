import * as T from 'three';

// These are built stone sections, not the caves that replace their
// source objects. Keep the actual masonry and its precise picking bounds.
const masonry=new Set([253,254,255,266,273,303,308,344,346,347,348,350,351,
  356,357,358,359,362,365,366,374,425,828]);
export const buriedWall=o=>o.solid&&o.name==='wall'&&o.h===5&&!o.door&&masonry.has(o.shape);

// Dust and stone fragments only belong on solid earth or rock. Leave
// water, the ethereal void, bridges, paving and fields entirely alone.
function stoneAt(state){
  const {x,y,radius:r,cells}=state;
  const lookup=cells?null:new Map(state.terrain?.map(t=>[t.x+t.y*4096,t.water?-1:t.shape]));
  return (i,j)=>{
    const s=cells?cells[i-x+r+(j-y+r)*(r*2+1)]:lookup.get(i+j*4096);
    return s===149||s===16||s===23||s===5||s>=49&&s<=63;
  };
}

// One thin pass shared by shallow seepage across the earth and mineral
// streaks on built walls. Lighting comes from the existing surface below.
// Fade it out before reaching the opaque portion of the dungeon fog.
let weathering;
function mineralWash(noise){
  return weathering??=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    polygonOffsetUnits:-1,side:T.DoubleSide,forceSinglePass:true,uniforms:{strata:{value:noise}},
    vertexShader:`
      varying vec3 site;
      varying vec2 mask;
      void main(){
        site=position;
        mask=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 site;
      varying vec2 mask;
      uniform sampler2D strata;
      void main(){
        vec3 ray=cameraPosition-site;
        float range=length(ray);
        vec2 field=site.xz;
        float h=site.y;
        vec2 u=mask.y>.5?vec2(field.x+field.y,h*.37):field;
        float band=texture2D(strata,u*.116).b;
        float drip=texture2D(strata,u*vec2(.392,.212)+.061*band).b;
        float dust=texture2D(strata,u*1.3).b;
        float f=.53*band+.34*drip+.13*dust;
        vec3 stain=vec3(.002,.004,.003);
        float alpha;
        if(mask.y>.5){
          float run=smoothstep(.43,.67,f+.05*drip);
          float wick=1.-smoothstep(.3,1.5,h+.37*drip-.29*dust);
          float salt=1.-smoothstep(.03,.16,abs(.58-f)*3.+.082*dust);
          float damp=max(wick,smoothstep(.69,2.36,h)*.87);
          alpha=damp*(.085+.54*run);
          stain+=vec3(.014,.015,.011)*salt*run;
        }else{
          float edge=mask.x;
          float seep=smoothstep(.53,.63,f+.035*edge);
          float film=smoothstep(.61,.675,f+.019*edge);
          float grazing=pow(1.-clamp(ray.y/max(.1,range),0.,1.),3.);
          float mica=smoothstep(.57,.74,dust+.15*drip);
          stain+=vec3(.028,.042,.054)*film*(.04+grazing)*(.15+.79*mica);
          alpha=(.29*edge+.41*seep+.13*film)*(-mask.y);
        }
        gl_FragColor=vec4(stain,alpha*(1.-smoothstep(12.,21.,range)));
        #include <colorspace_fragment>
      }
    `});
}

export function caveMargins({state,compact,built,walls,covered,occupied,point,quad,deposit,
  key,normals,field,seed,height,vault,terrainNoise}){
  const ground=stoneAt(state);
  const near=(x,z,r)=>Math.max(Math.abs(x-state.x),Math.abs(z-state.y))<=r;
  const pos=[],uv=[],indices=[];
  function wash(x,z,dx,dz){
    const k=pos.length/3;
    pos.push(x,.26,z,x+dx,.26,z+dz,x+dx,2.33,z+dz,x,2.33,z);
    uv.push(0,1,0,1,0,1,0,1);
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  const blocked=tile=>walls.has(tile)||built.has(tile);
  const base=(tile,block)=>{
    const x=tile%4096,z=Math.floor(tile/4096);
    if(!near(x,z,36)||vault(x,z))return;
    for(const [dx,dz] of normals){
      const k=key(x+dx,z+dz);
      if(walls.has(k)||built.has(k))continue;
      const mx=x+.5*dx,mz=z+.5*dz;
      const dry=ground(x+dx,z+dz)&&covered.has(k);
      if(block){
        // Exposed rock bears on the stone cap. Continuous sampling at
        // shared endpoints avoids a row of identical scallops.
        const steps=compact?1:2;
        for(let i=0;i<=steps;i++){
          const u=mx-dz*(i/steps-.5),v=mz+dx*(i/steps-.5);
          const grain=seed(2*u,2*v)(),seam=field(u,v);
          const root=2.38-.05*seam-.09*grain;
          const width=Math.min(.37,.21+.11*seam+.27*grain);
          const side=i===0?-1:i===steps?1:0;
          const offset=(dx*4096-dz)*side;
          // Mitre at a projecting buttress and tuck into a return wall.
          // Both strips use the same endpoint and sample the same strata.
          const bend=!side?0:built.has(k+offset)?-side:built.has(tile+offset)?0:side;
          const top=height(u,v)+.94;
          for(let j=0;j<=4;j++){
            const d=j===0?-.137:j===1?.027:j===2?.11+width*.24:j===3?width:.19+width;
            const y=j===0?root:j===1?root+.063:j===2?2.63+.11*seam:j===3?2.95+.16*grain:top;
            point(u+(dx-dz*bend)*d,y,v+(dz+dx*bend)*d,(u+v)*.41,y*.38+.26*d,
              (.77+.23*grain)*(j===0?.28:j===1?.47:j===2?.83:.73),.07*seam);
            if(i&&j)quad(5);
          }
        }
        if(dry&&near(x,z,22)&&(dx?block.d:block.w)>1)
          wash(mx-.101*dx-.5*dz,mz-.101*dz+.5*dx,dz,-dx);
      }
      if(!dry||occupied.has(k)||!near(x,z,compact?16:23))continue;
      const rng=seed(x*11+dx,z*11+dz),seam=field(mx*.67,mz*.67);
      const size=Math.max(.023,Math.min(.34,.114+.096*seam+.057*(rng()-.5)));
      // A shallow, broken bank sinks into both the floor and the wall.
      // Thin the apron where a single tile must serve as a walkway.
      const narrow=walls.has(key(x+dx*2,z+dz*2))||built.has(key(x+dx*2,z+dz*2));
      const reach=(narrow?.57:1)*(block?.17:.32);
      const steps=compact?1:2;
      for(let i=0;i<=steps;i++){
        const u=mx-dz*(i/steps-.5),v=mz+dx*(i/steps-.5);
        const a=seed(u*2,v*2)(),wave=field(u*.67,v*.67);
        const h=Math.max(.028,Math.min(.34,.116+.09*wave+.087*(a-.5)));
        const r=reach+.37*h+.14*a;
        for(let j=0;j<=2;j++){
          const d=j===0?-.131:j===1?r*.53:r;
          const y=j===0?h*1.18:j===1?h*.52:-.021;
          point(u+dx*d,y,v+dz*d,(u+dx*d)*.42,(v+dz*d)*.42+y*.31,
            (j===0?.29:j===1?.79:.49)*(.86+.26*a),wave*.05);
          if(i&&j)quad(3);
        }
      }
      if(size<.069&&rng()>.23)continue;
      const count=compact?1:1+Math.floor(size*10+rng()*2);
      for(let i=0;i<count;i++){
        const d=(i?.24+.48*rng():.12+.17*rng())*(narrow?.6:1);
        const r=(i?.038+.085*rng():.13+size*.67)*(narrow?.71:1);
        const s=(rng()-.5)*.71;
        deposit(mx+dx*d-dz*s,-.052*r,mz+dz*d+dx*s,r,r*(.37+.52*rng()),rng);
      }
    }
  };
  for(const [tile,o] of built)base(tile,o);
  for(const tile of walls)base(tile,null);
  // A shared corner carries a single moisture value, including around
  // pillars. Ease the film away before reaching a trap, pool or item.
  const floor=new Set(),corners=new Map();
  function vertex(tile){
    if(corners.has(tile))return corners.get(tile);
    const k=pos.length/3;
    corners.set(tile,k);
    const adjacent=[tile,tile+1,tile+4096,tile+4097];
    pos.push(tile%4096+.5,.003,Math.floor(tile/4096)+.5);
    uv.push(+adjacent.some(blocked),adjacent.every(t=>floor.has(t)||blocked(t))?-1:0);
    return k;
  }
  for(const tile of covered){
    const x=tile%4096,z=Math.floor(tile/4096);
    if(!near(x,z,21)||!ground(x,z)||occupied.has(tile)||vault(x,z))continue;
    floor.add(tile);
  }
  for(const tile of floor){
    const a=vertex(tile-4097),b=vertex(tile-1),c=vertex(tile),d=vertex(tile-4096);
    indices.push(a,b,c,a,c,d);
  }
  if(!pos.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  const result=new T.Mesh(g,mineralWash(terrainNoise));
  result.renderOrder=-2;
  result.name='Mineral seepage';
  return result;
}
