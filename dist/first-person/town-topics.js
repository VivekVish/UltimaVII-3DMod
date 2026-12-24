// Each list runs from an entry point to the last useful topic in the
// current menu. On a return visit the conversation starts at the beginning
// even when the journal remembers a later question. Leave decisions alone.
const advisor=['job','advisor','townspeople','Brion'];
// Tseramed can insist on introductions before he'll discuss the forest.
// Once those are out of the way, return to the ordinary job menu.
function ranger({asked=[]}){
  const route=['job','knowledge','mountains','caves'];
  if(!asked.includes('introduce')){
    if(!asked.includes('name'))route.push('name');
    route.push('introduce');
  }
  return [...route,'hermits'];
}

export const townTopics={
  patterson:{43:({has,heard})=>has(0x80)&&!heard(43,'Why, she is a friend!')?['Candice']:[]},
  bill:{77:['bill'],70:['signed']},
  james:{42:['James'],46:['Cynthia said']},
  charles:{47:['Charles','another'],73:['Thou art in luck']},
  willy:{52:['job','baker','father and mother','why','reason','two women','Jeanette'],53:['Willy']},
  bread:{52:['made bread']},
  theatre:{53:['job','buy'],27:['audition']},
  weston:{
    69:['job','prison','circumstances','Paws','poverty','starving','class system'],
    23:['Weston']
  },
  alina:{169:['job','Weston']},

  monument:{
    95:['name','Minoc','Owen'],
    89:['name','brother','Owen','plans','Julia'],
    8:({has,step})=>step.carry==='plans'&&has(0x10b)&&!has(0xfd)&&!has(0xf7)?['plans']:[],
    91:['plans','deaths','statue'],
    // 045a:0502 makes the last choice irreversible.
    90:['job','statue is cancelled','ungrateful','there were deaths']
  },
  sawmill:{86:['job','candelabras','Fellowship','candelabra at murder site'],81:['candelabra']},
  serpentine:{119:['job','Library of Scars','weaponry','dagger']},

  julius:{
    75:({has})=>has(0x129)?['News of your father']:has(0xe1)?['Yew']:['Julius'],
    // Taylor has two independent leads. An earlier visit about the Wisps
    // alone doesn't mean the player has asked him about the burial.
    242:({step})=>step.burial?['name','Julius']:['Emps','Bee Cave'],
    6:['Want honey?','Julius']
  },
  flowers:{114:['job','garden','buy'],108:['brought flowers']},
  kreg:{
    114:['job','Kreg'],
    242:['job','monastery','order','Kreg'],
    245:({has})=>has(0x159)?['name','Thief!']:[]
  },
  hermits:{
    10:ranger,
    // A visit with the hunter can permanently end Papa's cooperation.
    241:({step})=>step.hermits&&!step.hunting?
      ['job','cave','bees','friendly','Mama and thee','babies','Art thou from Yew?']:[]
  },

  sprellic:{
    // "this time" is offered once. Later the inn topic reopens the story.
    124:({step})=>step.safe?['thou art safe now']:
      ['job','Bunk and Stool','dead?','this time','story','stranger','food','bed','cold',
        'tapestry','asleep','visitor','duel','demise'],
    121:({has})=>has(0x167)?['false flag']:['Sprellic','dissuade','duplicate','deception','honor flag'],
    126:({has})=>has(0x168)?['return flag']:[]
  },
  'wager-ophelia':{122:['winnings']},
  'wager-daphne':{123:['winnings']},

  morz:{
    155:['job','Tolemac','reconsider'],
    158:['job','Cubolt','Tolemac','Fellowship',"don't join"]
  },
  // Balayna's own "liqueur" reply immediately consumes the vial. Rankin
  // uses that word for a question, then again for a consequential answer.
  balayna:{250:({has})=>has(0x20f)?['merchant']:
    has(0x20d)?['Balayna','liqueur']:has(0x20c)?['Balayna','where']:['name',"Balayna's accusation"]},
  gossip:{152:advisor},
  scholars:{
    152:({has,heard})=>has(0x1db)&&!heard(152,'I thank thee for trying')?["Brion's feelings"]:
      has(0x1dc)?['name',"Nelson's feelings"]:advisor,
    248:['name',"Zelda's feelings"],
    249:({has})=>has(0x1e3)?["Zelda's response"]:['job','Zelda','beautiful']
  },
  vesper:{
    208:({has})=>has(0x282)?['return amulet']:['name','gargoyles'],
    211:({has})=>has(0x281)?['give amulet']:['name','Blorn','possession']
  }
};
