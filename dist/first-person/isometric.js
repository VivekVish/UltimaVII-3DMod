import {PerspectiveCamera,MathUtils} from 'three';

// Effects, shadows and the save preview all keep references to this camera
// and its matrices. Switch the projection in place, including for a single
// cinematic frame, without moving the player's aim to the overhead lens.
export class WorldCamera extends PerspectiveCamera {
  updateProjectionMatrix(halfHeight=this.halfHeight??0){
    this.halfHeight=halfHeight;
    this.isOrthographicCamera=halfHeight>0;
    this.isPerspectiveCamera=!this.isOrthographicCamera;
    if(!halfHeight)return super.updateProjectionMatrix();
    const width=halfHeight*this.aspect;
    this.projectionMatrix.makeOrthographic(-width,width,halfHeight,-halfHeight,this.near,this.far);
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  }
}

// Look northwest from equal distances along X, Y and Z. All three unit
// axes project to the same length. The screen centre follows the torso.
const yaw=-Math.PI/4,pitch=-Math.asin(1/Math.sqrt(3));
const up=Math.cos(pitch),slope=-Math.sin(pitch);
const halfHeight=6.5;

export function isometricView(camera){
  // Keep the pointer in view-plane world units. Resizing or zooming
  // around the Avatar then leaves the same object under the arrow tip.
  let x=0,y=0,scale=halfHeight;
  const reticle={x:50,y:50,angle:null,pace:0};
  function constrain(){
    const width=scale*camera.aspect;
    x=MathUtils.clamp(x,-.98*width,.98*width);
    y=MathUtils.clamp(y,-.96*scale,.96*scale);
    reticle.x=50+50*x/width;
    reticle.y=50-50*y/scale;
    // Point away from the projected feet. Only the ground distance
    // needs the foreshortening undone. Zoom never changes the gait.
    const rise=y+up,distance=Math.hypot(x,rise/slope);
    reticle.angle=Math.abs(x)<.42&&Math.abs(y)<up+.18?null:Math.atan2(x,rise);
    reticle.pace=distance<3?-1:distance<5?0:1;
  }
  function point(bearing,range,height){
    x=range*Math.sin(bearing-yaw);
    y=range*Math.cos(bearing-yaw)*slope+(height-1)*up;
    constrain();
  }
  return {
    yaw,pitch,reticle,point,
    get scale(){return scale;},
    reset(bearing,size){
      scale=Number.isFinite(size)?MathUtils.clamp(size,4,9):halfHeight;
      point(bearing,3,1);
    },
    zoom(step){
      scale=MathUtils.clamp(scale*Math.pow(1.12,step),4,9);
      constrain();
    },
    move(dx,dy){
      x+=dx*scale;
      y-=dy*scale;
      constrain();
    },
    bearing(previous){
      return Math.hypot(x,y)<.1?previous:yaw+Math.atan2(x,y/slope);
    },
    // The centre of the screen is a metre above the feet. Steer along
    // the ground, independent of any person or item the arrow passes.
    walkBearing(){
      if(reticle.angle==null)return null;
      return yaw+Math.atan2(x,(y+up)/slope);
    },
    pose(foot){
      const back=9;
      camera.position.set(foot.x+back,foot.y+1+back,foot.z+back);
      constrain();
    },
    ray(ray){
      ray.origin.set(x,y,0).applyMatrix4(camera.matrixWorld);
    }
  };
}
