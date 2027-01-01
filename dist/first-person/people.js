// Actors for Exult's Black Gate shape and NPC numbers. The procedural models
// below each use one indexed mesh with a shared vertex-color shader. Textured
// townsfolk use the fitted outfits in people-humans.js. Model coordinates
// below are in thousandths of a tile. The actor looks along +Z.
import * as THREE from 'three';
import {makeHuman} from './people-humans.js';
import {dressCast} from './cast-player.js';
import {outfitFor} from './people-wardrobe.js';
import {gait,balanceLeap} from './people-gait.js';
import {isProne} from './people-stance.js';
import {poseHuman,settleHuman,humanFalls} from './people-fallen.js';
import {createAlligator} from './people-alligator.js';
import {createSlime} from './people-slime.js';
import {createHeadless} from './people-headless.js';
import {createGolem} from './people-golem.js';
import {createEmp} from './people-emp.js';
import {createSpider} from './people-spider.js';
import {createWisp} from './people-wisp.js';
import {createGhost} from './people-ghost.js';
import {spiritAppearance} from './people-spirits.js';
import {spiritCostume,spiritPortrait} from './people-spirit-portraits.js';
import {mouthCurve} from './people-mouth.js';
import {createBee} from './people-bee.js';
import {createWolf} from './people-wolf.js';
import {createFowl} from './people-fowl.js';
import {createSheep} from './people-sheep.js';
import {createHooved} from './people-hooves.js';
import {createDepthsFoe,skull} from './people-depths.js';
import {mouthOpening} from './people-speech.js';
import {createGazer} from './people-gazer.js';
import {createGargoyle,isGargoyle} from './people-gargoyles.js';
import {createGuardian} from './people-guardian.js';
import {createEtherealMonster} from './people-ethereal.js';
import {createDragon} from './people-dragon.js';
import {createHydra} from './people-hydra.js';
import {createRodent} from './people-rat.js';
import {createGremlin} from './people-gremlin.js';
import {fitMonster} from './people-monsters.js';

const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .89 });
const sides = [-1, 1];
const { sin, cos, PI } = Math;
const gold = 0xeaba57, brass = 0xba7838, leather = 0x663927, boot = 0x3f2924;
const steel = 0x8799a8, iron = 0x41505e, linen = 0xe5d1ac, ink = 0x231c22;

// Closed profiles for clothes and anatomy, and swept paths for details such as
// the locks of a beard. Vary color across a profile to tuck shadows under folds.
function makeRig() {
  const positions = [], colors = [], triangles = [], joints = [], weights = [], bones = [];
  const rgb = new THREE.Color();
  let joint = 0;
  function bone(parent, x, y, z) {
    const b = new THREE.Bone();
    b.position.set(x, y, z).multiplyScalar(.001);
    if (parent) {
      b.position.sub(parent.userData.pivot);
      parent.add(b);
    }
    b.userData.pivot = new THREE.Vector3(x, y, z).multiplyScalar(.001);
    b.userData.index = bones.length;
    bones.push(b);
    bind(b);
    return b;
  }
  function bind(b) { joint = b.userData.index; }
  function point(x, y, z, light) {
    positions.push(x * .001, y * .001, z * .001);
    colors.push(rgb.r * light, rgb.g * light, rgb.b * light);
    joints.push(joint, 0, 0, 0);
    weights.push(1, 0, 0, 0);
  }
  function connect(start, rows, n) {
    const end = start + (rows - 1) * n;
    for (let i = start; i < end; ++i) {
      const j = i + 1 - ((i - start) % n === n - 1 ? n : 0);
      triangles.push(i, j, i + n, j, j + n, i + n);
    }
    for (let i = 1; i < n - 1; ++i) {
      triangles.push(start, start + i + 1, start + i, end, end + i, end + i + 1);
    }
  }
  // Rows from bottom to top [y, half width, half depth, z, x, light, front curvature].
  function profile(color, rows, n = 12, folds = 0, hem) {
    rgb.setHex(color);
    const start = positions.length / 3, parent = joint;
    for (const [y, w, d, z = 0, x = 0, light = 1, curve = 1] of rows) {
      joint = hem && y < 820 ? hem.userData.index : parent;
      for (let i = 0; i < n; i++) {
        const a = 2 * PI * i / n;
        const flute = folds * cos(a * 8);
        const front = cos(a) > 0 ? Math.pow(cos(a), curve) : cos(a);
        point(x + w * (1 + flute) * sin(a), y, z + d * (1 + flute) * front, light * (1 + flute * 3));
      }
    }
    joint = parent;
    connect(start, rows.length, n);
  }
  function oval(color, x, y, z, w, h, d, n = 10) {
    profile(color, [
      [y-h, .12*w, .12*d, z, x, .57], [y-h*.58, .82*w, .82*d, z, x, .85],
      [y, w, d, z, x], [y+h*.63, .78*w, .78*d, z, x, 1.08], [y+h, .12*w, .12*d, z, x]
    ], n);
  }
  // Knots [x, y, z, radius, light]. Transport the side vector along the path
  // to avoid seams and flips on sharply bending curves.
  function path(color, knots, n = 6, flat = 1) {
    rgb.setHex(color);
    const axis = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(0,0,1);
    const start = positions.length / 3;
    for (let k = 0; k < knots.length; ++k) {
      const a = knots[Math.max(k-1, 0)], b = knots[Math.min(k+1, knots.length-1)];
      axis.set(b[0]-a[0], b[1]-a[1], b[2]-a[2]).normalize();
      u.crossVectors(axis, v);
      if (u.lengthSq() < .001) u.crossVectors(axis, new THREE.Vector3(0,1,0));
      u.normalize();
      v.crossVectors(u, axis);
      const [x, y, z, radius, shade = 1] = knots[k];
      for (let i = 0; i < n; ++i) {
        const angle = 2 * PI * i / n;
        const du = radius * sin(angle), dv = radius * flat * cos(angle);
        point(x + du*u.x + dv*v.x, y + du*u.y + dv*v.y, z + du*u.z + dv*v.z,
          shade * (1 + .15 * cos(angle)));
      }
    }
    connect(start, knots.length, n);
  }
  // Open surfaces (e.g. the stretched web between a wing's fingers).
  // Sample both boundaries so adjacent panels can meet on a curved rib.
  function sheet(color,columns,rows,sample,reverse=false) {
    rgb.setHex(color);
    const start=positions.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
      const [x,y,z,shade=1]=sample(i/columns,j/rows);
      point(x,y,z,shade);
      if(!i||!j)continue;
      const d=start+j*(columns+1)+i,a=d-columns-2,b=a+1,c=d-1;
      if(reverse)triangles.push(a,c,b,c,d,b);
      else triangles.push(a,b,c,c,b,d);
    }
  }
  function finish(pose) {
    const mesh = new THREE.BufferGeometry();
    mesh.setIndex(triangles);
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    mesh.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    mesh.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
    mesh.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    mesh.computeVertexNormals();
    const actor = new THREE.SkinnedMesh(mesh, cloth);
    actor.castShadow = actor.receiveShadow = true;
    actor.add(bones[0]);
    actor.bind(new THREE.Skeleton(bones));
    // Frustum and raycast bounds include the motion of limbs, hovering and
    // sleeping poses. Three's default skinned bounds only sample the bind pose.
    mesh.computeBoundingSphere();
    actor.boundingSphere = mesh.boundingSphere.clone();
    actor.boundingSphere.center.y += pose.hover || 0;
    actor.boundingSphere.radius += pose.padding ?? .45;
    return actor;
  }
  return { bone, bind, profile, path, oval, sheet, finish, get count(){return positions.length/3;} };
}

function costume({ shape: s, npc }) {
  const id = npc > 0 ? npc : s;
  // Original NPC sex flags can disagree with the displayed shape (e.g. Finnigan).
  const woman = [229,299,382,446,448,452,454,456,459,461,463,469,490,532,753,881,929,989].includes(s);
  const child = [471,472,489,864,965].includes(s);
  const guard = [394,720,806,946].includes(s);
  const armored = guard || [247,259,462,463,464,488].includes(s);
  const bard = s === 465, mayor = npc === 12 && s === 451;
  const g = [226,274,473,475,480,805,883].includes(s);
  const emp = [479,784].includes(s);
  const undead = s===354 || s===519;
  const ghost = [299,317,337].includes(s);
  const monk = [227,318,448,403,482,881,882,884,929].includes(s);
  const noble = [451,456,466,472].includes(s);
  const horance = s===519 && npc===141;
  const mage = horance || [154,445,446,490,617].includes(s);
  const giant = [380,501,533,861,1015].includes(s);
  const cape = noble || guard || bard || mage || [460,461,487,488].includes(s);
  const skirt = undead || monk || mage || (woman && !armored && ![461,989].includes(s));
  const hair = [0x4b3027,0x7a3821,0x221c1d,0x644233,0xa65e2d,0x342629,0xb18851,0x76645a];
  const skin = [0xe1a277,0xc37e57,0xf0bb91,0xda946d,0xad6848,0x8a5036,0xe0a071];
  const dyes = [0x633342,0x4c6b57,0x335072,0x8f4231,0xa67938,0x517978,0x654365,0x825035];
  const palette = {
    319:[0x956137,linen], 451:[0x244785,0x46669d], 465:[0x95552c,0x34574a],
    466:[0x7b2328,0xb0372b], 487:[0x356241,0x655137], 488:[0x394c61,0x263047],
    489:[0xad6933,0x486339], 490:[0x4d694e,0x88985f], 304:[0x593a32,0xae8869]
  };
  const [coat, trim] = horance ? [0x61364a,0x323641] : ghost ? [0x89b3c1,0xb3d5cd] : undead ? [0x36323c,0x713941] :
    guard ? [0x78253d,0xa42d35] : monk ? [0x735043,0x553635] :
    palette[s] || [dyes[id % 8], dyes[(id*3+1) % 8]];
  const complexion = ghost ? 0xc4dfd9 : undead ? linen : emp ? 0xb47941 : g ? 0xbb4937 :
    giant ? 0x84916c : [1,2,11,12,14].includes(id) ? 0xe2a27c : skin[id % 7];
  const locks = ghost ? 0x7aa7ac : bard ? 0xbdafa0 : id===11 ? 0x432d25 : mayor ? 0x513328 :
    s === 489 ? 0xe7b34e : hair[(id*3) % 8];
  const beard = !woman && !child && !g && (bard || mayor || mage || [455,466,487,488].includes(s) || id % 3 === 0);
  return { id, s, woman, child, guard, armored, bard, mayor, g, monk, noble, mage,
    giant, cape, skirt, coat, trim, complexion, locks, beard, emp, undead, horance };
}

function face(rig, c, neck) {
  const { bone, bind, oval, profile, path } = rig;
  const { id, s, bard, mayor, child, guard, woman, beard, g, giant, complexion: skin, locks: hair } = c;
  const head = bone(neck, 0, 1595, 5);
  if (c.horance) {
    // Keep the hood and beard in the distant silhouette as the fitted model unloads.
    profile(c.trim,[[1504,122,131,-17],[1630,177,174,-42],[1790,188,180,-35],
      [1916,163,188,-10],[1971,87,132,20],[1993,20,44,22]],16,.025);
    oval(0xa2a88c,0,1746,95,119,155,74);
    oval(0x85886e,0,1721,164,19,43,22,8);
    for (const k of sides) {
      path(c.trim,[[k*74,1543,117,48],[k*131,1680,113,54],[k*132,1803,112,53],
        [k*84,1878,136,56],[0,1918,140,55]],8,1.5);
      oval(ink,k*48,1770,158,37,25,16);
      oval(0x8edfe8,k*48,1770,174,12,8,5,6);
      path(0xbabdc3,[[k*3,1691,165,10],[k*27,1682,175,13],[k*65,1642,157,8]]);
      path(0x999ba0,[[k*92,1724,134,19],[k*63,1641,164,39],[k*15,1550,204,19]]);
    }
    profile(0xbabdc3,[[1496,8,13,243],[1562,53,32,201],[1647,76,46,151],[1668,46,20,146]]);
    oval(ink,0,1668,171,32,6,7,8);
    return {head, eye:bone(head,0,1770,150), lip:bone(head,0,1654,150)};
  }
  if (c.undead) {
    const eye=bone(head,0,1745,154);
    const lip=skull(rig,head,linen,{eye});
    return {head,eye,lip};
  }
  const shadow = g ? 0x842720 : new THREE.Color(skin).multiplyScalar(.52).getHex();
  const brows = new THREE.Color(hair).multiplyScalar(.53).getHex();
  const width = woman || child ? 120 : mayor ? 141 : bard ? 129 : 133+5*cos(id*4);
  profile(skin, [
    [1584,50,57,75,0,.54], [1604,width*.71,99,49,0,.88,.69], [1663,width,133,19,0,1,.66],
    [1711,143,152,2,0,.98,.76], [1743,148,154,4,0,1.03,.75],
    [1780,148,150,1,0,.77,.75], [1819,147,163,0,0,.96,.75],
    [1888,147,158,-4,0,1.05], [1945,117,122,-10], [1971,76,78,-9], [1981,31,34,-9]
  ], 20);
  for (const k of sides) {
    oval(skin, k*148, 1737, -3, 23, 54, 29);
    oval(shadow, k*154, 1742, 10, 16, 34, 19, 7);
    if (woman || g) oval(gold,k*151,1683,4,11,16,11,6);
    if (c.emp) path(skin,[[k*138,1743,7,41],[k*259,1852,-72,2]]);
    if (g) {
      path(0x592e28,[[k*118,1845,-40,49],[k*177,1935,-40,34],[k*168,2070,-88,1]]);
      path(skin,[[k*134,1743,0,39],[k*240,1852,-55,1]]);
    }
  }
  // Nose, nostrils and mouth. Eyelids and lower lip move independently.
  if (g) {
    // Baked gargoyle remains keep the same paired slits as the living.
    for (const k of sides) path(ink,[[k*17,1688,152,1],[k*15,1698,152,5],
      [k*12,1713,153,4.5],[k*8,1732,156,1]],8,.39);
  } else {
    profile(skin, [[1691,15,13,162,0,.44],[1704,29,29,171,0,.92],
      [1722,24,28,173,0,1.15],[1786,14,14,148],[1825,19,8,151]], 9);
    for (const k of sides) oval(shadow,k*22,1700,174,10,5,9,6);
  }
  const lips = woman ? 0xa54843 : 0xb46a58;
  const curl = bard || woman || child ? 8 : 1;
  path(lips,[[-47,1660+curl,142,1],[-23,1664,151,5],[0,1664,153,7],[23,1664,151,5],[47,1660+curl,142,1]]);
  path(0x572827,[[-46,1659+curl,146,2],[0,1656,154,4],[46,1659+curl,146,2]]);
  const lip = bone(head,0,1654,150);
  oval(lips,0,1650,149,35,7,9,8);
  bind(head);
  const cyclops = [380,501].includes(s);
  const eye = bone(head,0,1770,152);
  for (const k of cyclops ? [0] : sides) {
    bind(eye);
    const x = (63+3*cos(id*4))*k, z = k ? 141 : 162;
    const iris = g ? 0xc9b210 : [0x527374,0x477278,0x513126,0x634833][id%4];
    oval(0xeedfcf,x,1768,z,32,14,12,10);
    oval(iris,x,1769,z+10,13,14,6);
    oval(ink,x,1769,z+14,7,10,4,8);
    oval(0xfffbed,x-4,1774,z+17,3,3,2,6);
    bind(head);
    const a = k || 1;
    path(0x452820,[[x-32*a,1768,z+5,1],[x-12*a,1781,z+10,4],[x+11*a,1781,z+7,4],[x+36*a,1770,z-7,1]]);
    const lift = bard ? 13+4*k : guard ? -5 : mayor ? 3+6*k : 8;
    path(brows,[[x-42*a,1801+lift,z+20,6],[x-18*a,1809+lift,z+19,11],
      [x+16*a,1817,z+6,9],[x+49*a,1806-lift*.4,z-21,2]]);
    if (bard || mayor) {
      path(shadow,[[x-22*a,1753,z+9,1],[x+8*a,1747,z+5,2],[x+37*a,1756,z-13,1]]);
      path(shadow,[[x+33*a,1770,z-8,1],[x+41*a,1773,z-17,2],[x+55*a,1776,z-36,1]]);
    }
  }
  if (beard) {
    const length = bard || c.mage ? 152 : mayor ? 96 : 44;
    profile(brows,[[1584-length,20,18,123],[1594-length*.55,94,60,95],
      [1608,129,85,74],[1643,137,72,65]],14);
    for (let i=-5; i<=5; ++i) {
      const t = i/5, w = t*t;
      path(hair, [[t*122,1635+47*w,137-68*w,26,.7],[t*110,1605+10*w,151-62*w,29,1+.19*cos(i*4)],
        [t*85,1595-length*.55+40*w,170-58*w,18,.86],[t*65,1578-length*(1-w*.7)+11*sin(i*7),191-32*w,1,.64]]);
    }
    for (const k of sides) {
      path(hair,[[k*137,1786,47,19],[k*133,1700,61,29],[k*106,1623,110,23],[k*82,1592,114,11]]);
      path(hair,[[k*2,1683,169,11],[k*26,1679,175,17],[k*54,1660,154,16],[k*84,1643,131,3]]);
    }
  }
  if (guard) {
    profile(iron,[[1818,176,200],[1850,169,188],[1956,115,124]],16);
    profile(steel,[[1842,179,196],[1930,158,174],[1995,110,116],[2035,24,36]],16,.03);
    profile(0xc2cbd0,[[1824,180,204],[1844,182,202]],16);
    for (const k of sides) {
      path(iron,[[k*147,1860,20,46],[k*158,1740,40,43],[k*146,1655,46,30]],7,1.6);
      oval(gold,k*123,1836,145,9,9,9,6);
    }
    path(0xbac7ce,[[0,1830,205,15],[0,1952,166,14],[0,2032,58,14],[0,2030,-39,11],[0,1916,-171,14]]);
    return {head, eye, lip};
  }
  if (!g && !giant) {
    // Swept hair and temple locks. The mayor's crown is receding.
    profile(hair,[[1716,144,94,-80,0,.55],[1840,165,145,-48],
      [1929,151,mayor ? 99 : 169,mayor ? -74 : -17],[mayor ? 1950 : 1996,79,88,-48]],15);
    for (const k of sides) {
      for (let i=0; i<4; ++i) {
        const z = 77 - 56*i;
        path(hair,[[k*131,1900,z,31,.88],[k*(142+sin(i)*5),1820,z-12,34,1.08+.13*cos(i)],
          [k*142,1744-i*10,z-52,31,.85],[k*117,1667-12*i,z-91,1,.65]]);
      }
    }
    for (let i=-4; i<=4; ++i) {
      const x=i*32, z=8*i*i;
      path(hair,[[x*.78,1915,-146+z*.5,34],[x,1817,-169+z*.7,32,.83+sin(i*5)*.16],
        [x*.93,1719,-157+z*.5,33,.69],[x*.87,1654+16*sin(i*2),-165+z*.56,3,.61]]);
    }
    if (!mayor) for (let i=0; i<9; ++i) {
      const t = (i-4)/4;
      path(hair,[[t*93,1984-55*t*t,-80,34],[t*115,1979-52*t*t,19,41,.97+.14*sin(i*4)],
        [t*120+14,1936-48*t*t,104-46*t*t,39],[t*92+43,(child?1847:1895)-46*t*t+10*sin(i),163-67*t*t,2,.71]]);
    }
    if (woman) {
      oval(hair,0,1910,-168,96,96,92);
      for (let i=0; i<8; ++i) oval(hair,18*cos(PI*i),1810-i*55,-179,51-i*3,46,47-i*2);
      oval(gold,0,1418,-180,34,14,34);
    }
  }
  if (s === 466) {
    profile(gold,[[1851,171,196],[1893,180,202]],16);
    for (let i=0; i<8; ++i) path(gold,[[165*sin(i*PI/4),1880,185*cos(i*PI/4),33],[180*sin(i*PI/4),1987,202*cos(i*PI/4),1]]);
    oval(0xa12033,0,1886,207,22,29,12);
  } else if (id === 11 || [467,468,457].includes(s)) {
    profile(leather,[[1855,187,205],[1897,197,207]],16);
    profile(brass,[[1865,194,211],[1877,195,212]],16);
    profile(id===11 ? 0xba832f : c.coat,
      [[1890,181,185],[1915,213,209,-10,12],[1985,188,169,-18,49],
        [2016,126,109,-41,74],[2028,41,55,-52,101]],24,.04);
  }
  return {head, eye, lip};
}

function doublet(rig, c, drape) {
  const { profile, oval, path } = rig;
  const { armored, skirt, cape, bard, noble, woman, monk, coat, trim } = c;
  if(c.gharl){
    // The starving prisoner's ribs rise under the skin as he breathes.
    profile(0x615039,[[738,234,178],[861,214,159],[1002,165,121]],22,.065,drape);
    profile(leather,[[963,184,135],[1012,174,132]]);
    profile(c.complexion,[[978,165,126],[1093,151,114],[1184,177,133],
      [1342,218,158],[1442,242,144],[1516,159,118],[1550,94,89],[1660,89,84]],28);
    for(const k of sides){
      for(let j=0;j<5;j++){
        const y=1191+j*38,w=177+j*9,z=134+j*6;
        path(c.complexion,[[k*14,y+32,z,4],[k*w*.42,y+12,z*.916,11],
          [k*w*.82,y-16,z*.566,14],[k*w*.97,y-22,4,9],[k*w*.88,y-8,-z*.41,2]],12);
      }
      path(c.complexion,[[k*16,1427,144,5],[k*94,1445,132,12],[k*218,1440,51,8]]);
    }
    return;
  }
  const w = woman ? 164 : 195, edge = noble ? gold : armored ? steel : brass;
  const hem = skirt ? 186 : noble || armored ? 638 : 758;
  const radius = skirt ? 348 : 267, depth = skirt ? 264 : 189;
  // Undershirt, pleated skirts, worked hems, collar and belt.
  profile(c.complexion, [[1450,97,91],[1570,85,82,0,0,.68],[1660,91,87,3,0,.46]]);
  profile(coat, [[hem,radius,depth,0,0,.78],[hem+41,radius-3,depth-4],
    [864,238,172],[1015,w,141,0,0,.58],[1080,w-7,139],[1170,w,146],
    [1330,231,170,3],[1434,244,156],[1505,174,130],[1543,98,95]], 24, .036, drape);
  profile(edge, [[hem+6,radius+4,depth+4],[hem+24,radius+1,depth+1]],24,.036,drape);
  if (armored) {
    profile(steel, [[1078,199,151,0,0,.67],[1164,207,161],[1368,246,183,0,0,1.21],
      [1460,223,164,0,0,.84],[1528,104,113]],16);
    path(trim, [[0,1488,147,70],[0,1360,180,82],[0,1160,155,74],[0,1066,142,69]],8,.16);
    for (const k of sides) {
      path(gold,[[k*60,1385,191,8],[0,1296,189,11],[k*52,1251,188,5]]);
      path(gold,[[k*37,1353,192,6],[0,1404,194,8],[k*21,1422,190,3]]);
    }
    path(gold,[[0,1427,191,6],[0,1325,196,10],[0,1218,179,3]]);
  } else {
    for (const k of sides) {
      const color = noble ? gold : monk ? boot : trim;
      path(color, [[k*38,1054,152,8],[k*24,1190,151,9],[k*22,1325,180,8],[k*77,1480,139,10]]);
    }
    for (let i=0; i<6; ++i) oval(edge,0,1115+i*47,153+24*sin(i*.46),8,9,9,6);
  }
  profile(boot, [[985,w+12,156],[1004,w+18,162],[1060,w+12,161],[1079,w+9,151]],16);
  profile(leather, [[997,w+18,165],[1061,w+18,165]],16);
  path(edge, [[-44,1002,170,8],[44,1002,170,8],[44,1055,170,8],[-44,1055,170,8],[-44,1002,170,8]]);
  path(edge, [[-44,1029,171,5],[6,1029,178,5]]);
  for (const k of sides) for (let i=0; i<3; ++i) {
    oval(brass,k*(77+37*i),1029,152-i*19,6,6,7,6);
  }
  oval(leather,-189,943,106,78,90,54);
  oval(0x925334,-189,967,122,74,44,44);
  oval(brass,-189,945,166,11,11,6,6);
  if (cape) {
    const bottom = bard ? 740 : 335;
    profile(trim, [[bottom,347,51,-216],[925,306,62,-180],[1369,304,86,-123],
      [1466,285,100,-88],[1518,167,97,-65]],24,.07);
    profile(edge, [[bottom+8,351,54,-217],[bottom+23,350,54,-215]],24,.07);
    profile(trim, [[1368,294,167,-31,0,.67],[1417,308,202,-10],
      [1486,271,193,-12],[1524,182,163],[1564,121,126]],20,.025);
    for (const k of sides) {
      path(edge,[[k*302,1426,-63,13],[k*284,1401,66,12],[k*205,1389,133,10],
        [k*132,1392,176,9],[k*71,1421,196,9],[0,1452,201,9]]);
      oval(edge,k*146,1448,169,35,34,15);
      oval(bard ? 0x328680 : 0x923838,k*146,1448,182,20,20,9);
      if (noble) for (let i=0; i<=6; ++i) {
        oval(gold,k*(148-i*21),1414-137*sin(i*.22),180+16*sin(i*.3),12,14,10,7);
      }
    }
    if (bard) {
      // A leather sling and the player's first companion's pear-shaped lute.
      path(leather,[[-191,1036,83,27],[-133,1152,136,28],[-43,1282,184,28],
        [57,1391,195,28],[160,1500,148,28],[178,1520,-51,28]],8,.38);
      path(0x8b4724,[[-128,880,-308,64],[-101,1015,-307,173],[-46,1183,-298,113],
        [55,1320,-287,39]],12,.74);
      path(0xdc9b50,[[-130,876,-366,41],[-103,947,-407,134],[-85,1045,-424,148],
        [-23,1180,-390,83],[55,1320,-312,35]],12,.13);
      oval(0x3c271a,-56,1103,-429,46,45,11);
      path(boot, [[-8,1215,-346,34],[251,1747,-258,25],[280,1830,-293,37],[297,1872,-301,33]]);
      for (const k of sides) for (let i=0; i<3; ++i) {
        path(brass,[[255+17*i,1773+37*i,-276-8*i,5],[255+17*i+41*k,1773+37*i,-276-8*i,5]]);
        oval(brass,255+17*i+41*k,1773+37*i,-276-8*i,12,10,13,7);
      }
      path(boot,[[-146,982,-447,11],[-73,964,-447,11]]);
      for (const k of [-1,0,1]) path(linen,[[-112+9*k,975,-449,2],[-31+9*k,1161,-442,2],
        [44+9*k,1302,-364,2],[255+8*k,1764,-292,2]],4);
    }
    if (noble) {
      oval(gold,0,1251,197,45,60,15,8);
      oval(0x397895,0,1251,209,28,39,10,8);
    }
  } else if (!c.spectral) {
    profile(trim, [[1469,155,143],[1512,162,136],[1542,120,109],[1570,119,109]]);
    profile(edge, [[1550,122,111],[1562,122,111]]);
  }
}

function makeArm(rig, c, trunk, k) {
  const { bone, profile, oval, path } = rig;
  const { armored, bard, noble, coat, trim, complexion } = c;
  const sleeve = c.gharl ? complexion : armored ? iron : noble || bard ? linen : trim;
  const shoulder = bone(trunk,k*244,1424,0);
  path(sleeve, [[k*183,1448,0,57,.78],[k*234,1437,0,79],[k*264,1391,0,104],[k*284,1300,-9,96],
    [k*304,1198,-25,76,.77],[k*311,1105,-27,72,.74]],12);
  if (armored) {
    oval(steel,k*277,1410,0,119,103,160);
    for (let j=0; j<3; ++j) {
      profile(steel,[[1330-j*31,111-j*5,136-j*7,0,k*(283+j*9),.58],
        [1373-j*31,104-j*5,123-j*7,0,k*(280+j*10),1.1]]);
    }
    oval(brass,k*313,1414,148,13,13,12,6);
  } else if(!c.gharl) {
    profile(coat, [[1171,84,83,-18,k*310],[1207,90,89,-14,k*308]]);
    profile(noble ? gold : leather, [[1181,88,89,-18,k*310],[1194,88,88,-18,k*310]]);
  }
  const elbow = bone(shoulder,k*311,1118,-27);
  oval(sleeve,k*311,1118,-22,77,78,77);
  path(sleeve,[[k*311,1116,-27,73],[k*315,1037,-10,79],[k*321,857,51,48]],10);
  path(armored ? steel : leather,[[k*314,1052,-14,85],[k*315,999,4,79],[k*320,867,51,59]],10);
  for (let i=0; i<2; ++i) {
    const y = 886+i*140, z = 46-i*52, w = 65+i*23;
    path(armored || noble ? gold : brass,[[k*318,y,z,w],[k*318,y+16,z-5,w]],10);
  }
  const hand = armored ? boot : complexion;
  oval(hand,k*321,813,71,45,75,52);
  for (let j=0; j<4; ++j) {
    const z = 40+19*j;
    path(hand,[[k*332,794,z,13],[k*329,745,z+4,12],[k*308,735+5*sin(j*3),z+8,9]]);
  }
  path(hand,[[k*306,846,96,19],[k*293,807,124,18],[k*294,779,117,9]],7);
  return {shoulder, elbow};
}

function makeLeg(rig, c, root, k) {
  const { bone, profile, oval } = rig;
  const hip = bone(root,110*k,884,0);
  const pants = c.armored ? iron : c.s === 489 ? 0x475831 : 0x473a36;
  profile(pants,[[430,83,86,8,k*134],[543,91,97,10,k*132],
    [741,101,111,0,k*108],[918,77,91,0,k*94]],10);
  const knee = bone(hip,134*k,461,0);
  const x = k*142;
  oval(pants,x,462,7,85,80,91);
  profile(boot, [[61,83,144,34,x],[200,72,82,-11,x],[347,90,105,-13,x],[459,82,95,10,x]],10);
  profile(c.armored ? steel : leather,[[335,100,108,-10,x, .72],[416,104,111,-3,x],[446,99,112,3,x]],10);
  if (c.armored) oval(steel,x,463,81,81,88,42);
  const foot = bone(knee,x,104,0);
  profile(boot,[[14,91,153,58,x],[76,91,158,58,x],[101,83,146,53,x],[150,71,99,8,x]],10);
  profile(ink,[[0,91,151,58,x],[25,94,163,56,x]],10);
  profile(brass,[[143,79,100,4,x],[161,79,98,1,x]],10);
  return {hip,knee,foot};
}

function human(rig, obj) {
  const c = costume(obj);
  spiritCostume(c);
  c.gharl=c.s===861&&c.id===111;
  const smith=c.spectral&&c.id===142,portly=c.spectral&&c.id===140;
  const root = rig.bone(null,0,884,0);
  const drape = rig.bone(root,0,884,0);
  const trunk = rig.bone(root,0,1003,0);
  doublet(rig, c, drape);
  const faerie = obj.remains && c.s===382;
  const winged = faerie || [226,473,480,532,753].includes(c.s);
  const beat = winged && wings(rig,trunk,1460,-163,1.18,faerie ? 0x75bbdd : c.g ? 0x8b3032 : iron);
  if (c.emp) {
    rig.bind(root);
    rig.path(0x86542b,[[0,939,-95,53],[0,633,-495,45],[0,740,-822,26],[0,901,-779,9]]);
  }
  const {head, eye, lip, sculpt, perform} = spiritPortrait(rig,c,trunk)??face(rig, c, trunk);
  const skeletal=c.undead&&!c.horance;
  const troll=c.gharl||c.s===861&&c.id===154;
  const cyclops=c.s===380&&c.id===107;
  let expression;
  const limbs = sides.map(k => ({k, ...makeArm(rig,c,trunk,k), ...makeLeg(rig,c,root,k)}));
  const size = smith ? 1.09 : faerie ? .426 : c.s === 864 ? .36 : c.emp ? .57 : c.child ? .697 : c.giant ? 1.38 : c.guard ? 1.055 :
    c.mayor ? 1.01 : c.bard ? .988 : (c.woman ? .925 : .98) + .036*sin(c.id*4);
  const width = c.gharl ? .76 : smith ? 1.18 : portly ? 1.23 :
    c.woman ? .91 : c.mayor || c.s === 304 ? 1.13 : c.bard ? 1.018 : 1+.08*sin(c.id*1.5);
  const phase = (c.id * 7.57) % 5;
  const steps = gait(c.id,size,-limbs[0].knee.position.y,-limbs[0].foot.position.y);
  head.scale.setScalar(c.child ? 1.17 : c.mayor ? .96 : 1);
  return {
    scale: [size*width, size, size*(portly?1.18:smith?1.08:c.gharl?.87:1)],
    padding: winged ? 1.3 : .6, human:true,
    sculpt(mesh){
      sculpt?.(mesh);
      if(troll)expression=mouthCurve(mesh,1.66,.046,.113,head,lip);
      if(c.horance)expression=mouthCurve(mesh,1.634,.075,.078,head,lip);
    },
    get eyeHeight() {
      return (root.rotation.x ? .38 : root.position.y + .711 + .175*head.scale.y) * size;
    },
    animate(time, walking, speaking, frame, framed, context) {
      const f = frame & 15;
      const sleeping = f === 13 && !walking, sitting = f === 10 && !walking;
      const kneeling = f === 12 && !walking, stance = f >= 3 && f <= 9;
      const {wind=0,thrust=0,flinch=0}=sleeping?{}:context?.battle??{};
      const g=steps(time,walking,context?.move,context?.preview?null:context?.actor);
      const t = time + phase, breath = sin(t*2.15)*(framed?.14:1), walk = g.swing;
      if (winged) beat(obj.remains ? -PI/2 : t*3);
      root.position.y = sleeping ? .23 : sitting || kneeling ? .455 : .884-g.dip;
      root.position.x = g.shift;
      root.rotation.x = sleeping ? -PI/2 : 0;
      drape.scale.z = 1+Math.abs(walk)*(c.skirt ? 1.22 : c.noble || c.armored ? .87 : .58);
      drape.rotation.x = sitting || kneeling ? (c.skirt ? -.68 : -1.31) : 0;
      drape.position.y = (sitting || kneeling) && c.skirt ? .32 : 0;
      trunk.rotation.x = f === 11 ? .45 : kneeling ? .22 : .059*g.weight+.078*g.run+.009*breath
        -.14*wind+.21*thrust-.19*flinch;
      const gaze=framed?.085:1;
      trunk.rotation.y = walking ? .095*walk : gaze*.025*sin(t*1.35);
      if(c.gharl)trunk.scale.z=1+.047*sin(t*2.15);
      head.rotation.x = .012*gaze*sin(t*1.77)+speaking*.006*sin(t*2.35) - .065*Number(walking);
      head.rotation.y = gaze*.099*sin(t*1.31);
      head.rotation.z = gaze*.027*cos(t*1.45);
      const cue=!sleeping&&(troll||c.undead||cyclops)?context?.delivery:null;
      if(skeletal){
        const fallen=sleeping||isProne(context?.actor??obj)||context?.defeated;
        eye.position.z=fallen?.08:.149;
        const open=cue?.jaw??cue?.mouth??mouthOpening(time,speaking);
        lip.rotation.x=fallen?.16:.024+.24*open+.17*thrust+.09*flinch;
      }else{
        eye.scale.y = sleeping ? .06 : Math.min(1, Math.abs((t % 4.17) - .55)*15+.05);
        lip.position.y = .059 - speaking*.008*(1+sin(17*t));
      }
      expression?.(cue?.smile||0);
      if(cue){
        const laugh=cue.laugh||0;
        head.rotation.x+=.23*(cue.pitch||0)+.17*(cue.nod||0)-.087*laugh;
        head.rotation.y+=.29*(cue.shake||0)+.31*(cue.glance||0);
        head.rotation.z+=.21*(cue.tilt||0);
        if(!skeletal){
          eye.scale.y=Math.min(eye.scale.y,1-.97*(cue.blink||0));
          lip.position.y-=.018*laugh;
        }
      }
      for (const {k, shoulder, elbow, hip, knee, foot} of limbs) {
        const swing = walk*k;
        const leg=g.legs[k>0?1:0];
        hip.rotation.x = sitting ? -PI/2 : kneeling ? (k<0 ? -1.4 : .15) : leg.thigh;
        knee.rotation.x = sitting || kneeling ? PI/2 : leg.shin;
        knee.position.x = .024*k-g.shift-.038*k*leg.narrow;
        foot.rotation.x = leg.foot;
        const gesture = k<0&&!c.spectral&&!walking&&!context?.battle&&(f<=2||sitting)
          ? .45*(context?.delivery?.handGesture||0) : 0;
        shoulder.rotation.z = k*(.054+.012*breath+gesture*.21);
        if(troll){
          shoulder.position.y=.421+.064*(cue?.shrug||0);
          shoulder.rotation.z+=k*.15*(cue?.shrug||0);
        }
        shoulder.rotation.x = f===14 ? -2.9 : f===15 ? -1.6 : (stance||wind||thrust) && k>0 ? -1.1-.85*wind-.36*thrust :
          swing*.33 - .035*breath - gesture*.24 - (sitting ? .38 : 0);
        elbow.rotation.x = -.115 - gesture - (sitting || stance ? .5 : 0) - Math.max(0,swing)*.18-.44*g.run;
        elbow.rotation.z = 0;
        if(g.hop)balanceLeap(g,k,shoulder,elbow);
      }
      perform?.(time,walking,speaking,framed,context,f,limbs);
      if(obj.fallVariant!=null){
        const sides=limbs.map(({k,shoulder,elbow,hip,knee,foot})=>
          ({k,upper:shoulder,fore:elbow,thigh:hip,shin:knee,foot}));
        poseHuman({root,trunk,head,sides,robe:c.skirt,body:c.undead?'lich':undefined,winged},obj.fallVariant);
      }
    }
  };
}

// The Black Gate uses dedicated shapes for several speaking animals. Treat
// named companions and spawned creatures of the same species alike.
const quadrupeds = new Map([
  // [scale, back, throat]
  [477,[.81,0xb44f25,linen]],
  [478,[.23,0x68635c,linen]], [495,[.58,0x56443b,linen]], [496,[1,0x986344,0xe5bf8d]],
  [510,[.79,0xad4829,linen]],
  [521,[.22,0x7c7669,linen]],
  [811,[.45,0xa18c7c,linen]]
]);

// The first pose can already be unconscious when loading a save. Subsequent
// changes use the live actor so the same model can fall and get back up.
function collapse(obj) {
  let down,last;
  return (time,actor=obj)=>{
    const fallen=!obj.remains&&isProne(actor)?1:0;
    down=last==null?fallen:THREE.MathUtils.damp(down,fallen,10,Math.max(0,time-last));
    last=time;
    return down;
  };
}

function quadruped(rig, obj) {
  const {shape:s,id,remains}=obj;
  const fall=collapse(obj);
  const {bone, path, oval} = rig;
  const [size, coat, light] = quadrupeds.get(s);
  const frank=s===477&&obj.npc===165&&!remains;
  let rise=frank?1:0,last;
  const rodent = [478,521].includes(s), cat = s===495, rabbit = s===811;
  const muzzle = cat || rabbit || rodent ? 78 : 157;
  const headY = 833, headZ = 490;
  const root = bone(null,0,575,0);
  const girth = 149, bodyHeight = 168;
  oval(coat,0,574,-13,girth,bodyHeight,462,14);
  oval(coat,0,601,-269,girth*.98,bodyHeight,224);
  oval(light,0,552,283,girth*.88,bodyHeight,135);
  const neck = bone(root,0,611,269);
  path(coat,[[0,535,267,girth*.79],[0,715,322,girth*.95],[0,headY,headZ-29,102]],12);
  if (s===496) {
    path(leather,[[0,707,350,152],[0,749,385,142]],12);
    oval(gold,0,649,497,31,36,9,7);
  }
  const head = bone(neck,0,headY,headZ);
  oval(coat,0,headY,headZ,144,146,152,14);
  const noseY = headY-63, noseZ = headZ+muzzle;
  path(light, [[0,headY+15,headZ+24,118],[0,noseY,noseZ+25,67]],10);
  oval(ink,0,noseY+9,noseZ+67,39,24,41);
  for (const k of sides) {
    oval(ink,99*k,headY+21,headZ+99,21,22,20);
    oval(linen,103*k,headY+30,headZ+112,5,6,6,6);
    if (rodent) oval(coat,k*111,headY+124,headZ,76,84,25);
    else if (s===496) {
      path(coat,[[k*94,headY+89,headZ,60],[k*151,headY+18,headZ-23,61],[k*177,headY-107,headZ-11,15]],8);
    } else {
      path(coat,[[k*84,headY+99,headZ-18,61],[k*121,headY+(rabbit?318:210),headZ-43,rabbit?55:2],
        [k*119,headY+(rabbit?395:216),headZ-56,2]],7,.68);
    }
  }
  const tail = bone(root,0,638,-396);
  if (rabbit) oval(linen,0,631,-458,78,78,64);
  else {
    const radius=rodent?14:cat?34:54;
    path(coat,[[0,643,-414,radius],[0,624,-622,radius],[0,737,-806,radius*.82],[0,938,-882,3]],8);
  }
  const legs = [];
  for (const k of sides) for (const front of sides) {
    const x = k*girth*.61, z = front*277;
    const leg = bone(root,x,564,z);
    path(coat,[[x,613,z,73],[x,436,z-26,66],[x,263,z+front*49,46]],9);
    const shin = bone(leg,x,264,z+front*49);
    path(light,[[x,289,z+front*49,46],[x,164,z-28,33],[x,44,z,29]],9);
    oval(light,x,47,z+21,51,48,74,8);
    legs.push({leg,shin,k:k*front,front});
  }
  return {
    scale: [size,size,size],
    get eyeHeight(){
      if(!frank)return (headY+21)*.001*size;
      // Follow the change of stance without bobbing the conversation
      // camera for every small movement of his head.
      const a=-root.rotation.x,b=a*.17;
      return size*(root.position.y+.036*cos(a)+.269*sin(a)+.243*cos(b)+.221*sin(b));
    },
    animate(time,walking,speaking,frame,framed,context) {
      const t = time + ((id || s) % 19);
      const {wind=0,thrust=0,flinch=0}=context?.battle??{};
      const down=remains?1:fall(time,context?.actor),up=1-down;
      root.rotation.z=PI*.5*down;
      root.position.set(-.074*down,.575*up+girth*.001*down,0);
      neck.rotation.x=up*((walking?.06*sin(10*t):.055*sin(2*t))-.33*wind+.48*thrust-.27*flinch)+.59*down;
      head.rotation.set(up*(.16*wind-.25*thrust+.14*flinch)-.31*down,
        up*.24*sin(1.7*t)*(1-Math.max(thrust,wind))+.11*down,
        up*(speaking?.13*cos(t*4):.045*cos(t*2.2))-.14*down);
      tail.rotation.set(-.86*down,up*.52*sin(t*(s===496?8:3.7)),0);
      for (const {leg,shin,k,front} of legs) {
        leg.scale.y=rodent?1-.28*down:1;
        leg.rotation.x=(walking?up*k*.5*sin(11*t):0)+down*((front>0?.43:-.82)+k*.127);
        shin.rotation.x=(walking?up*.45*Math.max(k*cos(11*t),0):0)-down*(front*1.59+k*.145);
      }
      if(frank){
        // Stand up about the rear hips. Keep the hind paws planted
        // and the muzzle facing the player as the front paws lift.
        const target=walking||context?.battle?0:1;
        const step=4*Math.max(0,time-(last??time));
        last=time;
        rise+=THREE.MathUtils.clamp(target-rise,-step,step);
        const angle=1.22*up*THREE.MathUtils.smoothstep(rise,0,1);
        root.rotation.x=-angle;
        root.position.y+=.277*sin(angle)-.011*(1-cos(angle));
        root.position.z=-.277*(1-cos(angle))-.011*sin(angle);
        neck.rotation.x+=angle*.83+up*.25*(context?.delivery?.bow||0);
        head.rotation.x+=angle*.17+up*.22*(context?.delivery?.pitch||0);
        tail.rotation.x+=angle;
        for(const {leg,shin,k,front} of legs){
          leg.rotation.x+=front<0?angle:.69*angle;
          if(front>0){
            const shrug=(context?.delivery?.shrug||0)*angle;
            leg.rotation.z=k*.38*shrug;
            shin.rotation.x+=.4*angle-.39*shrug;
          }
        }
      }
    }
  };
}


function wings({bone, path}, root, y, z, span, color) {
  const ribs = new THREE.Color(color).multiplyScalar(.48).getHex();
  const pair = sides.map(k => {
    const wing = bone(root,125*k,y,z);
    const line = (tint, points, flat) => path(tint,points.map(([u,v,w,r]) =>
      [k*(125+span*u),y+span*v,z+span*w,r*span]),8,flat);
    line(color,[[0,-110,0,120],[246,8,-89,243],[445,213,-126,289],
      [680,200,-239,183],[923,88,-374,23]],.1);
    line(ribs,[[0,0,2,55],[190,137,-44,39],[433,497,-117,37],[697,383,-205,24],[954,87,-355,2]]);
    for (let i=0; i<4; ++i) {
      line(ribs,[[425,460,-61,26],[252+i*140,-167+60*i,-93-46*i,3]]);
    }
    return {wing,k};
  });
  return (theta,fold=0) => {
    const sweep=THREE.MathUtils.lerp(.23+.24*sin(theta),.72,fold);
    const tilt=THREE.MathUtils.lerp(.1+.3*cos(theta),-.17,fold);
    for (const {wing,k} of pair) {
      wing.rotation.set(-.6*fold,k*sweep,k*tilt,'YXZ');
    }
  };
}

function reptile(rig,obj) {
  const {shape:s,remains}=obj;
  const {bone,path,oval} = rig;
  const drake = s===505, serpent = s===525 || s===530 || s===844;
  const hide = drake ? 0x8d6b32 : 0x577044;
  const scales = drake ? 0xc29e5c : 0xabb180;
  const size = s===530 ? .39 : drake ? 1.29 : 1.73;
  const root = bone(null,0,420,0);
  if (!serpent) {
    oval(hide,0,462,-60,318,273,779,14);
    oval(scales,0,317,-15,247,171,601,12);
    for (let j=0; j<12; ++j) {
      const z=496-j*102, y=674-4*(6-j)**2;
      path(scales,[[0,y,z,77],[0,y+147,z-58,3]]);
    }
  } else path(hide,[[0,113,-694,105],[273,162,-316,138],[170,163,173,150],[0,270,292,124]]);
  const legs = [];
  if (!serpent) for (const k of sides) for (const j of sides) {
    const z=j*415;
    const leg=bone(root,k*193,432,z);
    path(hide,[[k*184,451,z,151],[k*322,331,z-85,116],[k*345,85,z-26,85]],10);
    oval(hide,k*326,71,z+26,106,71,174);
    for (let i=-1;i<=1;i++) {
      path(linen,[[k*337+i*49,80,z+116,29],[k*337+i*61,26,z+258-i*i*25,1]]);
    }
    legs.push({leg,sign:k*j,k});
  }
  const tail=bone(root,0,373,-516);
  path(hide,[[0,serpent?135:414,-519,serpent?118:223],[10,178,-1075,133],
    [201,117,-1483,75],[498,184,-1864,2]],10);
  const x=0, y=1195;
  const neck=bone(root,0,416,323);
  path(hide,[[0,serpent?235:391,264,serpent?131:213],[x*.8,y*.68,489,162],
    [x,y,783,122]],10);
  const head=bone(neck,x,y,721);
  oval(hide,x,y,834,195,181,251,13);
  oval(hide,x,y-48,1058,158,95,246,12);
  for (const j of sides) {
    if (drake) path(linen,[[x+j*103,y+118,816,61],[x+j*167,y+267,654,25],[x+j*176,y+324,540,1]]);
    oval(gold,x+j*125,y+57,987,43,36,45);
    oval(ink,x+j*137,y+55,1019,11,30,17);
    oval(ink,x+j*55,y-21,1271,17,19,23);
    for (let i=0;i<4;i++) {
      path(linen,[[x+j*(126-i*i*4),y-78,1043+i*63,23],[x+j*(126-i*i*4),y-156,1043+i*63,2]]);
    }
  }
  const jaw=bone(head,x,y-92,869);
  oval(scales,x,y-146,1050,132,68,265);
  const pose={scale:[size,size,size],eyeHeight:1.25*size};
  const beat=drake&&wings(rig,root,566,29,1.32,hide);
  if(remains&&drake)return {...pose,animate() {
    neck.rotation.set(1.13,.39,0);
    head.rotation.set(-1.07,.36,-.32);
    jaw.rotation.x=.12;
    tail.rotation.y=-.58;
    beat(-PI/2);
  }};
  const snout=new THREE.Vector3(),fall=collapse(obj);
  pose.pickVolumes=[{point:snout,size:new THREE.Vector3(.64,.53,.64).multiplyScalar(size)}];
  return {...pose,animate(t,walking,speaking,frame,framed,context) {
    const down=fall(t,context?.actor),up=1-down;
    const {wind=0,thrust=0,flinch=0}=context?.battle??{};
    root.position.y=.42-(drake?.13:0)*down;
    for (const {leg,sign,k} of legs) {
      leg.rotation.x=walking ? up*sign*.4*sin(t*7) : 0;
      leg.rotation.z=k*.72*down;
    }
    neck.rotation.set(up*(.09*cos(t*1.99)-.32*wind+.55*thrust-.26*flinch)+(drake?1.15:1.29)*down,
      up*.14*sin(t*1.37)+.59*down,0,'YXZ');
    head.rotation.set((drake?-1.14:-1.28)*down+up*(.21*wind-.27*thrust),.48*down,-.46*down);
    const talking=serpent&&speaking;
    jaw.rotation.x=.1+up*((talking?.36:.1)*sin(t*(talking?9:1.2))+.25*wind+.46*thrust);
    tail.rotation.set(drake?.18*down:0,up*.26*cos(t*(walking ? 5 : 1))-.56*down,0,'YXZ');
    if(beat)beat(t*2,down);
    snout.set(0,-.04,.26).applyQuaternion(head.quaternion).add(head.position)
      .applyQuaternion(neck.quaternion).add(neck.position).add(root.position).multiplyScalar(size);
  }};
}

function scorpion(rig,obj) {
  const {bone,bind,path,oval} = rig;
  const color=0x70422e;
  const root=bone(null,0,285,0);
  oval(color,0,302,-219,249,207,356);
  oval(color,0,266,106,163,146,218);
  const legs=[],claws=[];
  for (const k of sides) {
    bind(root);
    for (let i=0;i<3;i++) oval(0xdf4f14,k*(34+28*i),310,299-i*i*6,15,19,24,6);
    path(color,[[k*57,211,243,53],[k*88,168,388,42],[k*43,118,398,2]]);
    claws.push({k,arm:bone(root,k*86,211,116)});
    path(color,[[k*86,211,116,66],[k*276,274,291,45],[k*261,288,469,91],[k*193,260,627,9]]);
    path(color,[[k*248,251,463,57],[k*261,260,627,9]]);
    for (let i=0;i<4;i++) {
      const z=193-i*124;
      const leg=bone(root,k*132,265,z);
      path(color,[[k*121,257,z,52],[k*319,422,z*1.4,40],[k*438,403,z*1.8,29],
        [k*526,13,z*2.2,6]],7);
      legs.push({k,i,leg});
    }
  }
  const tail=bone(root,0,297,-323);
  path(color,[[0,297,-323,116],[0,496,-623,107],[0,759,-433,82],[0,741,-99,67],[0,584,22,2]],9);
  // The live animal occupies four tiles across. Static, searchable
  // remains have their own smaller footprint and baked resting pose.
  const fall=collapse(obj);
  return {scale:obj.remains?[1,1,1]:[2.65,1.55,2.35],eyeHeight:.48,animate(t,walking,speaking,frame,framed,context) {
    const down=fall(t,context?.actor),up=1-down;
    const {wind=0,thrust=0,flinch=0}=context?.battle??{};
    root.scale.y=1-.52*down;
    root.position.y=.285*root.scale.y-.04*down;
    tail.rotation.set(up*(-.31*wind+.74*thrust),0,1.52*down+.46*up*flinch);
    for(const {k,arm} of claws){
      arm.rotation.set(up*(-.49*wind-.14*thrust),k*up*(.29*wind-.31*thrust+.32*flinch),0);
    }
    for (const {k,i,leg} of legs) {
      leg.rotation.y=(1-down)*(walking ? .29 : .03)*sin(t*(walking ? 13 : 2)+i*3)*k;
      leg.rotation.z=.42*k*down;
    }
  }};
}

function spirit(rig,obj) {
  const {shape:s}=obj;
  const {bone,path,oval} = rig;
  const root=bone(null,0,0,0);
  const fall=collapse(obj),arms=[];
  const gazer=s===511, fish=s===509, bat=s===493||s===661;
  const insect=s===517, slime=s===491, reaper=s===524;
  const hovering=gazer||bat||insect;
  const size = s===493 ? .54 : insect ? .22 : 1;
  const hue = reaper ? 0x604339 : gazer ? 0x326441 : slime ? 0x95b852 : 0x936481;
  let beat;
  if (bat || insect) {
    oval(bat ? boot : gold,0,0,0,179,202,264);
    oval(bat ? boot : ink,0,85,184,146,139,113);
    for (const k of sides) {
      oval(bat ? 0xe6ad4a : iron,k*69,112,287,34,29,21);
      if (bat) path(boot,[[k*53,148,150,73],[k*142,318,152,4]]);
    }
    if (insect) for(let j=0;j<3;j++) oval(ink,0,0,-125+j*100,180-j*5,206,37);
    beat=wings(rig,root,77,-42,.71,bat ? 0x503337 : 0xb4d6db);
  } else if (fish) {
    oval(0x69859b,0,75,0,96,159,312);
    path(0x537893,[[0,70,-204,47],[0,64,-417,131]],7,.32);
    for (const k of sides) oval(ink,k*61,132,195,19,20,19);
  } else {
    const y=gazer ? 0 : reaper ? 1170 : 207;
    if (reaper) path(hue,[[0,0,0,273],[0,870,0,215],[0,1981,0,333],[0,2400,0,167]],12);
    else oval(hue,0,y,0,gazer ? 337 : 537,296,gazer ? 335 : 531);
    if (gazer) {
      oval(linen,0,15,269,182,160,118);
      oval(ink,0,15,358,86,107,61);
    }
    for (let i=0;i<8;i++) {
      const a=i*PI/4, x=sin(a), z=cos(a);
      if (slime) {
        oval(hue,x*425,133,z*411,218,182,224);
        oval(0xc9e675,x*317,362,z*328,45,51,47,8);
      } else if (reaper) {
        arms.push({limb:bone(root,0,1194,0),x,z});
        path(hue,[[0,1194,0,106],[429*x,1015+266*cos(a),431*z,67],
          [628*x,1635+201*sin(a*2),648*z,39],[933*x,1708+511*cos(a),900*z,4]]);
      } else {
        arms.push({limb:bone(root,0,y,0),x,z});
        path(hue,[[0,y,0,107],[399*x,y-150,403*z,76],
          [573*x,y+143,613*z,47],[701*x,y+443+199*cos(a*4),772*z,5]]);
        if (gazer) {
          path(hue,[[x*371,-117,z*388,57],[x*581,-304,z*635,34]]);
          oval(hue,x*581,-304,z*635,66,80,63,8);
        }
      }
    }
  }
  return {scale:[size,size,size],hover:hovering ? 1.06/size : 0,
    eyeHeight:hovering ? 1.06 : reaper ? 1.35 : .28*size,
    padding:hovering ? .42+1.06/size : .45,animate(t,walking,speaking,frame,framed,context) {
    const down=fall(t,context?.actor),up=1-down;
    const {wind=0,thrust=0,flinch=0}=context?.battle??{};
    const brace=up*wind,strike=up*thrust,recoil=up*flinch;
    if (hovering) {
      root.position.y=up*(1.06+.16*cos(t*3.4)+.19*wind-.28*thrust)/size+.21*down;
      root.position.z=(.32*strike-.15*brace-.24*recoil)/size;
      root.rotation.set(-.36*brace+.41*strike,.13*up*sin(t*4),.5*recoil+.16*down);
      if (beat) beat(t*(insect?36:13),down);
    } else if (fish) {
      root.position.z=.17*strike-.09*brace-.11*recoil;
      root.rotation.set(-.32*brace+.23*strike,.13*up*sin(t*4),1.57*down+.34*recoil);
    } else if (slime) {
      root.position.z=.29*strike-.13*brace-.18*recoil;
      root.rotation.y=t*(walking?1.45:.36);
      root.scale.y=1+.18*cos(t*5)+.46*brace-.29*strike-.43*recoil;
    } else {
      // Bend the reaper's branches and the corpser's tendrils from
      // their roots. Leave the trunk planted throughout the blow.
      root.rotation.y=up*.13*sin(t*4);
      root.scale.y=1-.68*down;
      for(const {limb,x,z} of arms){
        const reach=reaper?.45:.69;
        limb.rotation.set(reach*strike-.32*brace-.46*recoil+.12*z*up*sin(3*t+x),
          -x*.35*strike,x*(.29*brace-.12*strike));
      }
    }
  }};
}

function makePose(rig,obj) {
  if (quadrupeds.has(obj.shape)) return quadruped(rig,obj);
  if ([505,525,530,844].includes(obj.shape)) return reptile(rig,obj);
  if (obj.shape===706) return scorpion(rig,obj);
  if ([491,493,499,509,511,517,524,536,661].includes(obj.shape)) return spirit(rig,obj);
  return human(rig,obj);
}

export function createPerson(obj) {
  if(obj.npc===141&&obj.shape===519&&obj.liberated&&!obj.remains)obj={...obj,shape:317};
  // 299 and 317 are the individual townsfolk of Skara Brae.
  if(obj.shape===337&&!obj.remains)return fitMonster(createGhost(obj),obj,'ghost');
  if(obj.shape===479||obj.shape===784)return createEmp(makeRig(),obj);
  if(obj.shape===534)return createWisp(obj);
  if(obj.shape===494)return createBee(makeRig(),obj);
  if(obj.shape===537)return createWolf(obj);
  if(obj.shape===498||obj.shape===716)return createFowl(makeRig(),obj);
  if(obj.shape===970)return createSheep(makeRig(),obj);
  if([375,476,500,502,727,796].includes(obj.shape))return createHooved(obj);
  if(obj.shape===865)return createSpider(makeRig(),obj);
  if(obj.shape===492)return createAlligator(obj);
  if(obj.shape===529)return createSlime(obj);
  if(obj.shape===514)return createHeadless(makeRig(),obj);
  if(obj.shape===1015)return fitMonster(createGolem(makeRig(),obj),obj);
  if(obj.shape===230)return createEtherealMonster(makeRig(),obj);
  if(obj.shape===504)return createDragon(makeRig(),obj);
  if(obj.shape===381)return createHydra(makeRig(),obj);
  if(obj.shape===523||obj.shape===478&&obj.npc===66)return createRodent(makeRig(),obj);
  if(obj.shape===513)return createGremlin(makeRig(),obj);
  if(obj.shape===533||obj.shape===528||obj.shape===952)return fitMonster(createDepthsFoe(makeRig(),obj),obj);
  if(obj.shape===511)return createGazer(makeRig(),obj);
  if(isGargoyle(obj)||!obj.remains&&[226,274,473,475,480,805,883].includes(obj.shape))
    return createGargoyle(makeRig(),obj);
  if(obj.shape===532||obj.shape===753)return createGuardian(makeRig(),obj);
  // Only the generic single-mesh remains need a vertex-coloured fallback.
  // A complete resting model uses the same tailor as a standing actor.
  if (!obj.remains) {
    const outfit=outfitFor(obj);
    const model=outfit && makeHuman(outfit,obj.npc,obj.frame,obj);
    if (model) return humanFalls(model,obj,createPerson);
  }
  const rig = makeRig();
  const pose = makePose(rig,obj);
  const actor = rig.finish(pose);
  pose.sculpt?.(actor);
  const group = new THREE.Group();
  group.add(actor);
  actor.scale.fromArray(pose.scale);
  if(pose.pickVolumes)group.userData.pickVolumes=pose.pickVolumes;
  const spirit=spiritAppearance(actor,obj);
  group.userData.animate = (seconds, walking, speaking, frame = obj.frame, framed=false, context) => {
    pose.animate(seconds, walking, speaking, frame, framed, context);
    spirit?.animate(seconds,walking,speaking,context);
    group.userData.eyeHeight = pose.eyeHeight;
  };
  group.userData.dispose = () => {
    spirit?.dispose();
    actor.skeleton.dispose();
    actor.geometry.dispose();
  };
  group.userData.animate(0, false, false);
  if(pose.human&&obj.fallVariant!=null)actor.userData.settle=settleHuman(actor);
  if(spirit)dressCast(group,obj);
  else fitMonster(group,obj);
  return pose.human?humanFalls(group,obj,createPerson):group;
}
