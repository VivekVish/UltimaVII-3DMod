import {Vector3} from 'three';

// Sailing and flying move the same player to a different part of the
// engine snapshot. A remote vision may have neither representation.
export const playerActor=state=>state?.hero??state?.ship?.captain;

export function matchesAvatar(avatar,actor){
  if(!actor||actor.id!==avatar.id||actor.shape!==avatar.shape)return false;
  const {portrait,atelier}=avatar.model.userData;
  return (!portrait||portrait===(actor.portrait??'classic'))&&
    (!atelier||atelier===(actor.female?'female':'male'));
}

const deckOrigin=new Vector3(),noGround=()=>null;
export function poseCaptain(avatar,state,frame,time,dt){
  // Pose relative to the deck. Feeding the ship's world velocity to the
  // gait solver makes a seated captain walk whenever the hull moves.
  const {model}=avatar,{x,y,z}=model.position,yaw=model.rotation.y;
  const {ship,outfit,outfitFrames,hour}=state;
  const hero=frame===ship.captain.frame?ship.captain:{...ship.captain,frame};
  avatar.pose({hero,outfit,outfitFrames,hour},deckOrigin,Math.PI-yaw,time,dt,noGround,0);
  model.position.set(x,y,z);
  model.rotation.y=yaw;
}
