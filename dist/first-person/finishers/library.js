// The Avatar and companions share a serial for confirmed hostile kills.
// Keep the countdown across sessions in the shared controls preference.
// A missed shot can only be replaced by a new kill, never retried on a frame.
export function cadence(random=Math.random){
  // Let a new player see a close-up early, then leave space between them.
  const interval=()=>4+Math.floor(random()*4)
  let remaining=1+Math.floor(random()*3),revision,serial=0
  return {
    get remaining(){return remaining},
    restore(n,legacy=false){
      if(Number.isInteger(n)&&n>=0&&n<=(legacy?20:7))remaining=legacy?Math.min(n,remaining):n
    },
    observe(state,enabled){
      if(!state.ready)return
      const current=state.killSerial??0
      if(state.revision!==revision||current<serial){
        revision=state.revision
        serial=current
        return
      }
      if(current===serial)return
      const count=current-serial
      serial=current
      if(!enabled)return
      remaining=Math.max(0,remaining-count)
      const k=state.kill
      if(!remaining&&k?.serial===current&&k.age<=650&&k.victim?.hostile&&!k.victim.party)return k
    },
    played(){remaining=interval()},
    interrupted(){remaining=0}
  }
}

const blades=[547,551,559,567,599,602,604,608,635,637,707]
const axes=[552,593,601,614]
const knives=[561,564,591,594,615,636,698,994]
const poles=[589,592,603,620]
const hammers=[557,600,623,624]
const scythes=[548,562,618,625,626]
const clubs=[590,596,659,885]
const thrown=[550,552,555,557,561,564,565,592,593,594,605,615,636,782]

export function weaponFamily(weapon,ranged){
  if(weapon===707)return 'black'
  if(ranged&&thrown.includes(weapon))return 'throw'
  if(blades.includes(weapon))return 'blade'
  if(axes.includes(weapon))return 'axe'
  if(knives.includes(weapon))return 'knife'
  if(poles.includes(weapon))return 'pole'
  if(hammers.includes(weapon))return 'hammer'
  if(scythes.includes(weapon))return 'scythe'
  if(clubs.includes(weapon))return 'blunt'
  if(weapon===598||weapon===647)return 'bolt'
  if(weapon===597||weapon===606)return 'bow'
  if(weapon===629||weapon===792)return 'storm'
  if(weapon===630||weapon===553)return 'fire'
  if(thrown.includes(weapon))return 'throw'
}

// Moves describe the attacking half. Anatomy chooses both compatible contacts
// and the reaction. A Black Sword hit always has an option, even for a new rig.
export function repertoire(type,{family,height,decap},shield){
  const standing=['human','skeleton','troll'].includes(family)
  const low=height<.86
  const massive=['dragon','hydra','golem','plant'].includes(family)
  const air=['ghost','flying','gazer'].includes(family)
  const moves=[]
  switch(type){
    case 'black':
      moves.push('brand')
      if(air)moves.push('uppercut','impale')
      else if(massive)moves.push('cleave','impale')
      else if(low)moves.push('sword','reap')
      else moves.push('reap','uppercut','sword')
      break
    case 'blade':
      moves.push('sword')
      if(!low)moves.push(air?'uppercut':massive?'cleave':'stab')
      if(!air&&!massive)moves.push('reap')
      if(standing&&!low)moves.push('uppercut','cleave')
      break
    case 'axe': moves.push('cleave',low?'sword':'reap');break
    case 'knife': moves.push('stab');if(!low)moves.push('uppercut');break
    case 'pole': moves.push('impale','stab');break
    case 'hammer': moves.push('hammer');if(!massive)moves.push('smash');break
    case 'blunt': moves.push('smash','hammer');break
    case 'scythe': moves.push('reap','cleave');break
    case 'throw':case 'bolt':case 'bow':case 'storm':case 'fire': moves.push(type);break
  }
  if(type==='black'||type==='blade'||type==='axe'){
    if(decap)moves.push('spin')
    if(standing&&height>=1.15&&type!=='axe')moves.push('sweep')
  }
  if(shield&&['blade','black','knife','axe','blunt','hammer','pole'].includes(type)&&!low&&!air)
    moves.push('bash')
  return moves
}

export function sequence(random=Math.random){
  const previous=new Map()
  return (kill,anatomy)=>{
    const {weapon,shield,ranged}=kill
    const type=weaponFamily(weapon,ranged)
    const choices=repertoire(type,anatomy,shield)
    if(!choices.length)return
    const key=type+':'+anatomy.family
    const options=choices.length>1?choices.filter(k=>k!==previous.get(key)):choices
    const pick=options.includes('bash')&&random()<.47?'bash':options[Math.floor(random()*options.length)]
    previous.set(key,pick)
    return pick
  }
}
