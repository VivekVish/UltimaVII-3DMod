// The current speaker's menu determines how far along a route we can
// point. An introduction such as "name" may be unnecessary on a revisit.
export const adventureTopics={
  pirates:{
    226:({has})=>has(0x2a5)?['Mole says...']:['job','Fellowship','changed'],
    227:({has})=>has(0x2a7)?['He misses thee']:
      ['job',"Buccaneer's Den",'Fellowship','mates','brother','life']
  },
  cells:{
    // The confession is available only before the west cell is unlocked.
    220:({has,step})=>!has(0x2e2)&&step.point?.x===1545?['job','scoundrel']:[]
  },
  statue:{
    199:({has})=>has(0x265)?['name','got fragments','gargoyle blood']:['name','help'],
    196:['statue'],
    201:['job','examine chips'],
    197:['statue','blood on fragments'],
    200:['statue'],
    198:['statue','woman'],
    194:['name','commons'],
    193:['statue','Thou didst do it!','Lady Jehanne'],
    195:['Sir Pendaran responsible','Lady Jehanne']
  },
  riky:{200:['Riky']},
  locket:{
    134:({has})=>has(0x184)?['boat']:has(0x17f)?['show locket']:['locket'],
    135:['locket'],
    130:['locket'],
    131:['locket','found','surprise','stolen'],
    132:['found'],
    133:({heard})=>heard(133,'how could I ever have doubted')||heard(133,'mine heart belongs to only thee')?
      ['scoundrels']:['locket found']
  },
  altars:{
    183:({has,step})=>has(0x23f)&&has(0x253)&&!step.confirmAltars?
      ['evidence']:['job','trouble','rumors'],
    181:['job','others','conflicts'],
    185:['Fellowship','altar conflicts','altar destruction','members','Sarpling'],
    188:({has})=>has(0x23f)?['name','found note','Assassination plot!']:['name','altar conflicts'],
    184:({has})=>['name',has(0x240)?'frame Quan':'altar destruction']
  },
  sisters:{
    15:({has})=>has(0x2db)?['Stay thine hand!']:['job','quest'],
    107:['Eiko and Amanda','killed their father'],
    48:['Stay thine hand!']
  },
  cosmo:{
    253:['job','searching','proof','pure','the unicorn said no'],
    254:['job','purpose','virgin detector','sensitive','unpleasant','wife','bachelorhood',
      'male virginity test','getting married','ravishing maiden']
  },
  garok:{110:['job','mage','lost','way out']},
  shrines:{
    286:({step})=>{
      const {kind,f}=step.fire;
      if(kind==='scroll')return ['Talisman of Infinity'];
      if(kind!=='courage'||!f.bound||f.bond)return [];
      if(!f.worked&&!f.forge)return ['powerful artifact'];
      return f.worked&&f.blade&&!f.advice?['black sword']:[];
    },
    // Adjhar's first audience and later visits have different questions.
    // Bollux's "help" disappears after his first greeting. His account
    // of how golems are made leads to the same book.
    288:({step:{fire:{f}}})=>{
      if(!f.adjharAlive||f.love)return [];
      if(!f.bolluxDead)return ['job','Talisman'];
      return f.explained?[]:['sacrificed','fool','what next'];
    },
    289:({step:{fire:{f}}})=>f.book||f.love?[]:['name','master','made','magic','books','help'],
    290:({step:{fire:{f}}})=>f.concession&&f.gem&&!f.recognized&&!f.bound?
      ['job','serve','release','gem']:[],
    291:({step:{fire:{f}}})=>f.advice&&f.blade&&!f.bond?['black sword','bond']:[],
    292:({step})=>step.fire.kind==='arcadion'?['help','lenses']:[]
  }
};
