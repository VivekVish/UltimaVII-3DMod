import {CatmullRomCurve3,TubeGeometry,Vector3} from './lib/three.module.min.js'
import {sentinel} from './arch-courage.js'
import {museumSculpture} from './arch-museum-sculpture.js'
import {shrineFigure} from './arch-terfin-shrine.js'

const half=Math.PI/2,sides=[-1,1],stone='terfinStone'
const light=0xcdc7bc,grey=0x898481,black=0x49454a,gold=0xb48c51

function wings(b,f){
  const gilded=f===8,feather=gilded?gold:grey,edge=gilded?0xe1b957:light
  for(const s of sides){
    b.ball(stone,feather,s*.358,1.788,-.14,.213,.974,.199,-s*.216,-.28)
    for(let i=0;i<7;i++){
      const t=i/6
      b.ball(stone,i%2?edge:feather,s*(.319+t*.136),1.47+t*.41,-.257,
        .099,.951-t*.174,.157,-s*(.119+t*.11),-.298)
    }
  }
}

function knight(b,f,large){
  sentinel(b)
  if(f===0||f===8||f===9||f===11)wings(b,f)
  if(f===13||f===17)return
  const side=f===2||f===5?-1:1
  const x=side*.328
  b.cylinder('brass',gold,x,1.141,.222,.066,.348,.066)
  b.ball(stone,light,x,1.347,.222,.114,.123,.115)
  b.beam('brass',gold,x,.965,.222,.328,.061,.084)
  b.foliage(stone,light,x,.638,.222,.113,.88,.066)
  if(!large)return
  const u=-side*.44
  b.cylinder(stone,black,u,1.137,.348,.934,.134,.934,0,half)
  b.ring('brass',gold,u,1.137,.423,1.012,1.012,.353)
  b.ball(stone,grey,u,1.137,.439,.806,.806,.128)
  b.ball('brass',gold,u,1.137,.507,.174,.174,.102)
  for(let i=0;i<8;i++){
    const a=i*half/2
    b.foliage(stone,light,u+.22*Math.cos(a),1.137+.22*Math.sin(a),.492,.321,.076,.064,a)
  }
}

const tail=new TubeGeometry(new CatmullRomCurve3([[0,.49,-1.13],[.604,.264,-1.37],[1.023,.238,-.627],
  [1.241,.248,.889],[1.445,.609,1.163],[1.318,.792,.995]].map(p=>new Vector3(...p))),26,.073,8,false)

// The two seated beasts flank a passage. Turn the whole carving including
// the curled tail and the lowered paws towards the opening.
function beast(b){
  b.ball(stone,grey,0,.715,-.293,1.086,1.011,1.976,0,-.156)
  b.ball(stone,grey,0,1.093,.368,.983,1.297,.871,0,.377)
  b.ball(stone,light,0,1.546,.694,.786,.686,.849,0,.216)
  b.ball(stone,grey,0,1.411,1.098,.587,.326,.523,0,.214)
  b.rock(stone,black,0,1.491,1.318,.297,.166,.119)
  b.primitive(tail)(stone,grey,0,0,0,1,1,1)
  for(const s of sides){
    b.ball(stone,grey,s*.442,.601,-.678,.577,.807,1.048,0,.551)
    b.ball(stone,light,s*.499,.311,-.384,.307,.207,1.007)
    b.ball(stone,light,s*.349,.722,.582,.334,1.124,.382,0,-.167)
    b.ball(stone,grey,s*.362,.287,.828,.355,.228,.535)
    b.rock(stone,grey,s*.292,1.685,.953,.266,.125,.283,s*.36)
    b.ball('brass',gold,s*.226,1.601,1.018,.089,.066,.052)
    b.cone(stone,light,s*.423,1.826,.572,.238,.686,.248,-s*.862,-.693)
    for(let i=0;i<4;i++){
      b.rock(stone,light,s*(.233+.083*i),.247,1.027,.094,.157,.198)
      b.rock(stone,grey,s*.399,1.497-i*.132,.594-i*.086,.239,.421,.276,s*.381,.322)
      b.cone(stone,light,s*.187,1.326,1.225-.072*i,.064,.149,.069,Math.PI)
    }
  }
}

// Center the knight over the plaque on Skara Brae's two-tile pedestal.
// The original one-tile sprite occupies the southeast corner.
export function memorialKnight(o){
  if(o.shape===854&&o.frame===3&&o.x===279&&o.y===1669&&o.z===2)
    return {x:o.x-.5,y:o.z*.5,z:o.y-.5}
}

export function statuary(b,o){
  const f=o.frame&31
  if(o.shape===854){
    const yaw=[2,5,7,15,17].includes(f)?-half:f===3?Math.PI:0
    const knightPose=memorialKnight(o)
    if(knightPose)b.origin(knightPose.x,knightPose.y,knightPose.z)
    else b.origin(o.x,o.z*.5,o.y,yaw)
    if(f>=4&&f<=7||f>=12&&f<=16&&f!==13||f>=18) museumSculpture(b,f===6||f===7||f===12||f===16)
    else knight(b,f,false)
  }else if(o.shape===486){
    if(f===0)shrineFigure(b,2,true)
    else{
      b.shade(0,0,0,6.433,5.726)
      b.beam('stone',black,0,.074,0,5.79,.148,4.648)
      b.beam(stone,grey,0,.161,0,5.616,.078,4.471)
      b.origin(...b.point(0,.2,0),f===3?half:f===4?-half:f===1?.411:-.411)
      if(f===1||f===2)knight(b,f,true)
      else if(f===3||f===4)beast(b)
      // Frame 5 uses the unicorn's rig, frozen above this plinth on the main thread.
    }
  }else return false
  return true
}
