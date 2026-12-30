export const shots={
  sword:{weapon:599,enemy:865,label:'Sword  /  Giant spider',hit:1.06,hero:-.96,foe:1.04,stills:[.18,.76,1.06,1.24,1.7,2.4]},
  hammer:{weapon:600,enemy:1015,label:'Two-handed hammer  /  Stone golem',hit:1.1,hero:-.82,foe:.78,stills:[.1,.77,1.1,1.28,1.66,2.6]},
  bolt:{weapon:598,enemy:511,label:'Crossbow  /  Gazer',hit:1.68,hero:-3.3,foe:3.3,stills:[.16,.69,.92,1.46,1.68,1.85,2.5]},
  storm:{weapon:629,enemy:337,label:'Lightning wand  /  Ghost',hit:.96,hero:-1.42,foe:1.32,stills:[.2,.69,1,1.33,1.7,2.3]}
}

// Consume an already resolved hit. Health, a missing target or a launched
// projectile alone cannot establish who killed whom.
export function createSelector({enabled=true,random=Math.random}={}){
  let last=-Infinity,serial=-1
  return {
    get enabled(){return enabled},
    set enabled(value){enabled=!!value},
    select(event,seconds){
      if(!event||!Number.isSafeInteger(event.serial)||event.serial<=serial)return
      serial=event.serial
      const {victim,weapon}=event
      if(!enabled||!event.playerKill||!event.confirmedDead||!event.clearView||event.busy||
        !victim?.hostile||victim.party||victim.asleep||victim.downed||!Number.isFinite(seconds)||seconds-last<45)return
      const id=Object.keys(shots).find(k=>shots[k].weapon===weapon&&shots[k].enemy===victim.shape)
      if(!id||random()>=.2)return
      last=seconds
      return id
    }
  }
}
