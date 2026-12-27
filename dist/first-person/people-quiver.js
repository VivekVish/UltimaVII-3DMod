import * as T from 'three';
import {mergeGeometries} from './lib/utils/BufferGeometryUtils.js';
import {heldItem,quiverArt} from './arms-art.js';

const arrows=new Set([554,556,558,560,568,722]);
const bolts=new Set([417,723]);
export function quiverAmmo(shape){
  return shape===581||arrows.has(shape)||bolts.has(shape);
}

// Use the actual fletching from the quiver slot. Stack counts and
// carried spares stay with the native inventory.
function stitchedCase(shape,archer){
  const short=bolts.has(shape),height=short?.345:.447;
  const item=shape===581?heldItem(shape):quiverArt(shape,false);
  item.name='Quiver';
  item.userData.shape=shape;
  item.castShadow=item.receiveShadow=true;
  if(shape===581)return item;
  if(archer){
    // Only the exposed ends go above the archer's existing case.
    const g=item.geometry.rotateX(-Math.PI/2);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,Math.max(-.032,p.getY(i)+(short?.136:.183)));
    item.geometry=mergeGeometries([g,...[-1,1].map(k=>g.clone().rotateZ(-k*.082).translate(k*.017,-.01,.007))]);
    return item;
  }
  const shaft=item.geometry.rotateX(-Math.PI/2).translate(0,short?.463:.584,0);
  const pieces=[shaft];
  const hide=0x804728,trim=0xcda26a,edge=0x43291d;
  function add(g,tint){
    const c=new T.Color(tint),n=g.attributes.position.count;
    const color=new Float32Array(3*n),surface=new Float32Array(3*n);
    for(let i=0;i<n;i++){
      const l=.91+.09*Math.cos(g.attributes.position.getX(i)*93);
      color.set([c.r*l,c.g*l,c.b*l],3*i);
      surface.set(tint===trim?[.43,.31,0]:[.81,0,0],3*i);
    }
    g.setAttribute('color',new T.BufferAttribute(color,3));
    g.setAttribute('surface',new T.BufferAttribute(surface,3));
    pieces.push(g.deleteAttribute('uv'));
  }
  function band(c,y,h,w,r=w){
    add(new T.CylinderGeometry(w,r,h,16).translate(0,y,0),c);
  }
  band(hide,height/2,height,.041,.031);
  band(edge,.022,.045,.035,.032);
  band(trim,.043,.005,.036);
  band(edge,height-.019,.045,.046,.045);
  for(const y of [height-.036,height-.008])band(trim,y,.005,.0465);
  band(0x241713,height+.004,.002,.04);
  for(const y of [.118,height-.104]){
    const r=.035+.01*y/height;
    band(edge,y,.028,r);
    band(hide,y,.017,r+.001);
    add(new T.BoxGeometry(.035,.022,.07).translate(0,y,.061),edge);
    add(new T.SphereGeometry(.006,8,5).translate(0,y,-r),trim);
  }
  // The stitched seam faces the camera when following the party.
  for(let y=.058;y<height-.049;y+=.015){
    add(new T.BoxGeometry(.002,.008,.002).rotateZ(-.39).translate(.009,y,-.03-.01*y/height),trim);
  }
  item.geometry=mergeGeometries(pieces);
  return item;
}

// The archers already have a stitched quiver on their source garment.
// Others strap it across the back or alongside a worn pack.
export function readiedQuiver(trunk,body='scout'){
  let item;
  function dispose(){
    if(!item)return;
    item.removeFromParent();item.geometry.dispose();item.material.dispose();
    item=null;
  }
  function fit(outfit,bard=false){
    const shape=outfit?.[11];
    if(!quiverAmmo(shape))return dispose();
    if(item?.userData.shape!==shape){
      dispose();
      item=stitchedCase(shape,body==='archer');
      trunk.add(item);
    }
    const bag=outfit[1]===802,pack=outfit[1]===801||bag;
    const warrior=body==='warrior',scout=body==='scout';
    const rise=bolts.has(shape)?.111:0;
    if(shape===581){
      // The musket ammunition is a bound packet tucked into the belt.
      item.rotation.set(0,-.86,-.15);
      item.position.set(-.175,.058,.125);
    }else if(body==='archer'){
      item.rotation.set(0,0,.36);
      item.position.set(-.134,.679,bard?-.208:-.158);
    }else if(pack){
      item.rotation.set(.095,0,bag?.26:.158);
      const x=bag?.132:scout?.198:.174;
      item.position.set(-x,.146+rise*.58,warrior?-.44:scout?-.36:-.324);
    }else{
      item.rotation.set(warrior?.15:.096,0,.567);
      item.position.set(.092-rise*.55,.125+rise,warrior?-.346:scout?-.319:body==='woman'?-.21:-.249);
    }
    item.position.sub(trunk.pivot);
  }
  return {fit,dispose};
}
