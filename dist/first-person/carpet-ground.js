import * as T from 'three';
import {hullCenter} from './voyage.js';
import {clearGround} from './carpet-route.js';

// The anchor is the southeast tile, not the pilot's seat. The map comes
// from the same rotated rectangle the landing script sees, north first.
// Keep the overlay in world space even when the player looks around.
export function carpetGround(scene,reducedMotion){
  let mesh,last;
  const cells=new Float32Array(72);
  const size=new T.Vector2();
  const uniforms={cells:{value:cells},size:{value:size},clock:{value:0},safe:{value:0}};
  return (ship,time)=>{
    if(!ship?.carpet||ship.w*ship.d!==72||ship.ground?.length!==72){
      if(mesh)mesh.visible=false;
      return;
    }
    if(!mesh){
      const material=new T.ShaderMaterial({
        // A wall or tree can occupy the entire blocked tile. Show its
        // cross through the canopy while the pilot is checking clearance.
        transparent:true,depthWrite:false,depthTest:false,uniforms,
        vertexShader:`
          varying vec2 p;
          uniform vec2 size;
          void main(){
            p=vec2(position.x,-position.y)*size;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader:`
          uniform vec4 cells[18];
          uniform vec2 size;
          uniform float clock,safe;
          varying vec2 p;
          float band(float d,float width,float aa){
            return 1.-smoothstep(width-aa,width+aa,abs(d));
          }
          void main(){
            vec2 halfSize=.5*size,edge=halfSize-abs(p);
            vec2 uv=p+halfSize;
            ivec2 cell=ivec2(clamp(floor(uv),vec2(0.),size-1.));
            int i=cell.y*int(size.x)+cell.x;
            float kind=cells[i/4][i%4];
            vec2 d=abs(fract(uv)-.5);
            float aa=max(.008,.65*fwidth(p.x));
            float outer=min(edge.x,edge.y);
            float corner=max(edge.x,edge.y);
            float braid=band(outer-.055,.036,aa)+band(outer-.18,.015,aa);
            float knot=band(abs(edge.x-.29)+abs(edge.y-.29)-.245,.034,aa);
            float ticks=band(outer-.22,.12,aa)*band(.5-max(d.x,d.y),.017,aa);
            float frame=clamp(braid*(.7+.3*step(corner,1.))+knot+ticks*.65,0.,1.);
            float pulse=.86+.12*cos(clock*2.-length(p));
            vec3 gold=vec3(1.,.73,.31);
            vec3 hue=mix(vec3(1.,.24,.06),vec3(.09,.86,.67),safe);
            float crossMark=band(d.x-d.y,.055,aa)*(1.-smoothstep(.19,.28,max(d.x,d.y)));
            float swell=band(fract(uv.y)-.5-.08*sin(12.*(fract(uv.x)-.5)),.042,aa)*(1.-smoothstep(.2,.31,d.x));
            float bad=step(.5,kind);
            float mark=bad*(kind<1.5?swell:crossMark);
            float diamond=abs(p.x)+abs(p.y);
            float seal=safe*(band(diamond-.63,.036,aa)+band(diamond-.43,.021,aa)+band(diamond,.16,aa));
            vec3 tint=mix(hue,kind>2.5?vec3(.78,.39,1.):vec3(1.,.14,.024),bad);
            vec3 color=mix(tint*.27,tint,clamp(frame+mark,0.,1.));
            color=mix(color,gold,clamp(knot+seal+.72*band(outer-.18,.015,aa),0.,1.));
            float alpha=.085+bad*.32+frame*pulse+seal+mark+.14*exp(-5.*outer);
            gl_FragColor=vec4(color,clamp(alpha,0.,1.));
            #include <colorspace_fragment>
          }`
      });
      mesh=new T.Mesh(new T.PlaneGeometry(),material);
      mesh.rotation.x=-Math.PI/2;
      mesh.renderOrder=100;
      scene.add(mesh);
    }
    if(last!==ship.ground){
      last=ship.ground;
      for(let i=0;i<72;i++)cells[i]=Number(last[i]);
    }
    const center=hullCenter(ship);
    mesh.visible=true;
    mesh.position.set(center.x,.1,center.z);
    mesh.scale.set(ship.w,ship.d,1);
    size.set(ship.w,ship.d);
    uniforms.safe.value=Number(clearGround(ship));
    uniforms.clock.value=reducedMotion.matches?0:time;
  };
}
