// Height and forward reach are measured through the central silhouette of
// each standing rig, in tiles. Wings, feet and outstretched claws should
// not set the contact point. Only continuous neck rigs support a spin cut.
const forms=new Map()
function form(shapes,family,height,radius,neck=0){
  for(const shape of shapes)forms.set(shape,{family,height,radius,neck,decap:neck>0})
}

form([528],'skeleton',1.31,.17,1.57)
form([952,354,519],'skeleton',1.28,.19)
form([533],'troll',1.54,.32)
form([861,380,501],'troll',1.55,.25)
form([514],'headless',1.16,.23)
form([226,274,473,480,805],'gargoyle',1.4,.25)
form([475,883],'gargoyle',1.17,.19)
form([513],'gremlin',.62,.29)
form([479,784],'gremlin',.87,.24)
form([865],'spider',.61,.56)
form([706],'spider',.46,.73)
form([1015],'golem',1.48,.32)
form([511],'gazer',1.18,.4)
form([337],'ghost',1.28,.2)
form([534],'ghost',1.08,.11)
form([230],'ghost',1.43,1.67)
form([299,317],'ghost',1.27,.19)
form([477,510],'beast',.59,.54)
form([478,521],'beast',.15,.12)
form([523],'beast',.23,.31)
form([375,476,727],'beast',1.46,1.48)
form([796],'beast',1.58,1.57)
form([500],'beast',1.04,1.4)
form([502],'beast',1.1,1.07)
form([970],'beast',.78,.76)
form([537],'beast',.88,.89)
form([492],'beast',.31,1.37)
form([498],'beast',.38,.24)
form([811],'beast',.34,.27)
form([495],'beast',.43,.33)
form([496],'beast',.73,.64)
form([509],'beast',.16,.25)
form([504],'dragon',1.36,2.04)
form([505],'dragon',1.23,1.53)
form([381],'hydra',1.55,1.37)
form([491,529],'slime',.36,.53)
form([493],'flying',1.06,.15)
form([494],'flying',.91,.58)
form([517],'flying',1.05,.06)
form([661],'flying',1.06,.29)
form([716],'flying',.61,.14)
form([532,753],'flying',1.26,.31)
form([524],'plant',1.17,.35)
form([499,536],'plant',.32,.42)
form([525,844],'serpent',1.47,2.22)
form([530],'serpent',.34,.45)
form([471,472,489,965],'human',.89,.13)
form([864],'human',.46,.1)
form([382],'human',1.25,.17)
form([446,448,452,454,456,459,461,463,469,490,881,929,989],'human',1.22,.17,1.51)
form([247,259,462,464,488],'human',1.34,.21,1.64)

export function anatomy(victim){
  const shape=victim.shape
  if(shape===519&&victim.npc===141&&victim.liberated)return forms.get(317)
  if(shape===478&&victim.npc===66)return {family:'beast',height:.23,radius:.31,neck:0,decap:false}
  return forms.get(shape)??{family:'human',height:1.29,radius:.18,neck:1.58,decap:true}
}

// The travelling slash and the spin both cross the neck on continuous rigs.
export const beheads=shot=>shot.decap&&(shot.kind==='spin'||shot.kind==='sword')
export const crushes=shot=>shot.enemy===865&&(shot.kind==='smash'||shot.kind==='hammer')
export const burns=shot=>shot.combo==='inferno'||shot.kind==='fire'||shot.weapon===701||shot.explosive&&shot.weapon!==565
export const shocks=shot=>shot.combo==='thunder'||shot.kind==='storm'||shot.weapon===549
