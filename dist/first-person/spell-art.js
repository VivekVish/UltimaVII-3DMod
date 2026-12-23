// Original miniature illustrations in the order of the installed Black Gate
// spell functions (0x640..0x687). Each seal is self-contained so a spell can
// appear on the open page and in a bookmark without SVG ID collisions.
const ink='#fff0c5',gold='#e6b86c',bronze='#a27342',dark='#101e35',accent='currentColor'
const hues={sun:'#ffc86d',fire:'#eb865e',sky:'#86c9db',leaf:'#83cdb0',mist:'#bca0e3',blood:'#e77680'}
const path=(d,fill='none',stroke=ink,width='')=>
  `<path d="${d}" fill="${fill}" stroke="${stroke}"${width?' stroke-width="'+width+'"':''}/>`
const line=(d,color=gold,width)=>path(d,'none',color,width)
const paint=(d,color=ink)=>path(d,color,'none')
const circle=(x,y,r,fill='none',stroke=gold,width='')=>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}"${width?' stroke-width="'+width+'"':''}/>`
const bead=(x,y,r,color=gold)=>circle(x,y,r,color,'none')
const move=(x,y,s,art,a=0)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${art}</g>`
const pair=art=>art+`<g transform="scale(-1 1)">${art}</g>`
const wheel=(n,art,phase=0)=>Array.from({length:n},(_,i)=>move(0,0,1,art,phase+360*i/n)).join('')
const sparkle=(x,y,r,color=ink)=>move(x,y,r,paint('M0-1Q.1-.09.78 0Q.1.1 0 1Q-.1.1-.78 0Q-.1-.09 0-1',color))
const rays=(n,inner,outer,phase=0,color=gold)=>wheel(n,paint(`M-1.6-${inner}L0-${outer} 1.6-${inner}Z`,color),phase)
const jewel=(x,y,r)=>move(x,y,r,paint('M0-1L.74 0 0 1-.74 0Z',accent)+paint('M0-.88L.56 0H0Z',ink))
const orbit=(d,color=gold)=>line(d,color,1.3)
const etch=(d,color=gold)=>line(d,color,.7)

// The larger plate adds a graduated limb, tooled borders, compass points
// and a dim zodiac behind the illustration. Keep the icon clear at 34px.
function bezel(id,large) {
  const ground=bead(0,0,49,'#081323')+bead(0,0,44,dark)
  if(!large)return ground+circle(0,0,47,'none','#b98c4d',2.8)+
    '<g opacity=".13">'+bead(0,0,38,accent)+'</g>'
  const rim=circle(0,0,48.5,'none',bronze,.9)+circle(0,0,46.9,'none',gold,.65)+
    circle(0,0,41.7,'none',bronze,.65)+circle(0,0,39.5,'none','#e4b96b',.48)
  const ticks=wheel(24,line('M0-44.6V-46.8M5.85-44.45l.17-1.3',gold,.68),7.5)
  const points=wheel(4,paint('M0-49.5L3.5-44.3 0-36.8-3.5-44.3Z',gold)+
    paint('M0-48L2-44.2 0-39.5-2-44.2Z',dark)+jewel(0,-44,1.97)+
    pair(orbit('M3-44Q7-42 12-43Q8-40 4-42','#b88a48')))
  const gems=wheel(4,circle(0,-44.1,2.3,dark,gold,.65)+bead(0,-44.1,1.06,accent),45)
  const field='<g opacity=".07">'+bead(0,0,38,accent)+bead(0,0,26,accent)+'</g>'
  const compass=move(0,0,1,orbit('M0-37L32 18.5H-32Z',accent)+
    wheel(3,'<ellipse rx="36" ry="17" stroke="'+gold+'" stroke-width=".48"/>'),id*15)
  const stars=wheel(8,bead(-8,-35,.65,ink)+bead(-14,-31.5,.49,gold)+bead(4,-36.2,.48,ink),id*13)
  return ground+field+'<g opacity=".21">'+compass+circle(0,0,30.6,'none',gold,.5)+'</g>'+
    '<g opacity=".73">'+stars+'</g>'+rim+ticks+points+gems
}

// Recurring concepts share a silhouette. A group, a field and a greater
// form carry different ornaments, even when they use the same colour.
const flame=path('M-4 26C-25 22-24 3-14-8Q-14 3-9 4Q-2-3-5-26Q15-15 10 1Q16-2 17-8C28 16 14 25 4 26Q12 19 8 11Q5 17 3 15Q4 6-1 2Q-1 10-7 16Q-10 21-4 26Z',accent,ink)+
  paint('M-11 19Q-15 13-8 8Q1 3 1-14Q5 1-4 7Q-11 13-11 19M12 19Q16 15 15 6Q20 12 12 19',gold)+
  etch('M-13 18Q-18 12-14 7M5-8Q9 0 5 5',ink)
const drop=path('M0-27C-5-15-18-4-18 6A18 18 0 0 0 18 6C18-4 5-15 0-27Z',dark)+
  paint('M-12 0Q-20 16 0 19Q-11 13-12 0',accent)+
  etch('M-8 6Q-8-2 0-16M4-10Q18 8 8 15M7 0Q11 7 8 10',accent)+sparkle(0,-4,4)
const eye=path('M-29 0Q0-28 29 0Q0 28-29 0Z',dark)+circle(0,0,11,accent,ink)+
  pair(etch('M-25 0L-16-3M-21 2L-16 1M-17 5L-14 4'))+
  wheel(12,etch('M0-9V-7',dark))+bead(0,0,6,dark)+bead(3,-3,2.5,ink)
const asleep=line('M-25-4Q0 17 25-4M0 7V15M-12 5L-16 12M12 5L16 12',ink)
const moon=path('M6-26A26 26 0 1 0 25 10A22 22 0 0 1 6-26Z',gold,ink)+
  paint('M-4-20Q-32 6-3 21Q-23 3-4-20',dark)+
  etch('M-6-14Q-20 3-5 15M-8-2L-12 2M-8 3L-11 6M-6 7L-8 10M-3 11L-5 13M1 13L-1 16M6 15L4 18M11 15L9 19',dark)
const cloud=path('M-19 8C-33 7-31-12-18-11C-15-28 10-29 12-13C29-18 35 8 19 8Z',dark)+
  line('M-20 1Q-20-7-12-5Q-12-15-4-16',accent)+
  etch('M2-3Q10-3 9-9Q11-4 7-1M18-9Q27-6 20 1M13 3H19M-15 3H-7')
const bolt=path('M7-29L-20 5H-5L-12 30L20-7H4Z',accent,ink)
const heart=path('M0 25C-8 15-35 0-23-17Q-12-29 0-13Q12-29 23-17C35 0 8 15 0 25Z',dark)+
  paint('M-17-12Q-12-19-4-10Q-17-12-16 0Q-20-6-17-12',accent)
const leaf=path('M0 20Q-28 0 8-24Q25 4 0 20Z',dark)+
  line('M-4 27Q-3 10 6-16M0 8L-7-3M2 1L11-5',accent)
const ward=path('M0-27Q11-17 24-18Q25 12 0 28Q-25 12-24-18Q-11-17 0-27Z',dark)+
  pair(line('M0 21Q15 11 18-11Q8-12 0-18',gold,1.6))+sparkle(0,0,14,accent)
const skull=path('M-11 21L-12 13C-27 8-24-24 0-24C24-24 27 8 12 13L11 21Z',ink,ink)+
  pair(paint('M4-4Q18-12 15 1Q10 8 4 4Z',dark))+paint('M0 3L-4 10H4Z',dark)+
  line('M0 16V21M-6 16V21M6 16V21',dark,3)
const wings=pair(path('M-3-1Q-15-1-30-18Q-31-6-20-2L-27-1Q-25 6-15 6L-21 9Q-15 15-3 13',dark,gold))
const wreath=pair(line('M-3 29Q-32 19-29-9',gold)+paint('M-27 8Q-36 6-34-4Q-26 2-27 8M-21 19Q-31 19-33 11Q-25 12-21 19M-14 24Q-21 15-15 11Q-11 19-14 24M-28-5Q-31-15-23-21Q-21-10-28-5',accent))
const field=path('M-28 9C-35 24 35 24 28 9M-28 14C-29 30 29 30 28 14','none',gold)+
  pair(paint('M-29 16L-32-10-27-16-26 4Z',accent)+etch('M-24 8L-22-7M-24 12L-15 14'))+jewel(0,23,5)
const crystal=path('M-14-10L0-25L14-10V10L0 25L-14 10Z',dark)+
  line('M-14-10L0-5L14-10M0-5V25',gold)+paint('M0-19L10-12L0-9Z',accent)
const trap=path('M-27-16L-16-5L-13-17L-3-4L5-18L11-5L18-16L18-5L27-16Q28 19 0 22Q-28 19-27-16Z',dark)+
  line('M-14 6Q0 21 14 6',accent)
const sandglass=path('M-16-23C-16-6-5-7 0 0Q-17 8-16 23H16Q17 8 0 0C5-7 16-6 16-23Z',dark)+
  line('M-21-24H21M-21 24H21',gold)+paint('M-10-15H10L0-5ZM-11 18L0 10L11 18Z',accent)
const spellStar=sparkle(0,0,28)+move(0,0,1,sparkle(0,0,18,gold),45)+jewel(0,0,7)
const drops=pair(move(-17,2,.38,drop))+move(0,-8,.57,drop)
const mirage=path('M-19-8Q-19-28 0-28Q19-28 19-9Q18 6 27 17L15 14L13 25L2 18L-8 27L-12 15L-26 20Q-18 9-19-8Z',dark)+
  pair(paint('M-13-10Q-3-11-4-2Q-12 0-13-10',accent))
const swirl=path('M-22 15C-39-12-6-34 14-19C29-9 25 12 11 15C-1 19-11 8-7-1C-3-10 9-8 10 0','none',ink)
const wingedEye=wings+move(0,2,.66,eye)
const tri=motif=>pair(move(-15,10,.51,motif))+move(0,-12,.62,motif)
const wand=path('M-21 25L10-12L15-7L-17 28Z',gold,ink)
const curse=path('M-25-18Q-18 12 0 10Q18 12 25-18Q10-2 0-8Q-10-2-25-18Z',accent,ink)+
  line('M0 10V28M-10 20H10',gold)+jewel(0,-18,8)
const profile=path('M-15 24L-13 12Q-28-16-7-24Q10-30 16-14L15-8L23 4L15 5L13 14Q12 19-1 17V26',dark)+
  line('M5-6L12-7M10 10H14',accent)
const hidden=path('M-21 25Q-27 9-18-13Q0-42 18-13Q27 9 21 25Q0 14-21 25Z',dark)+
  line('M-15 12Q0-10 15 12M-6 5L-3 9M6 5L3 9',accent)
const ankh=path('M0-3C-21-13-11-27 0-27C11-27 21-13 0-3ZM-17-5H17V3H5L7 26H-7L-5 3H-17Z',gold,ink)+
  paint('M0-8C-12-18-6-23 0-23C6-23 12-18 0-8',dark)+jewel(0,-1,4)+line('M0 7V20',ink,1.1)
const spirit=path('M-25 19Q-21 11-24 3Q-32-17-10-9L0-25L10-9Q32-17 24 3Q21 11 25 19L0 27Z',dark)+
  pair(paint('M-16 0L-4 4Q-12 13-16 0',accent))+jewel(0,16,7)
const burst=path('M0-30L5-14L22-21L15-5L30 0L14 5L22 23L5 14L0 30L-5 14L-22 22L-15 5L-30 0L-15-5L-23-21L-5-14Z',accent,ink)
const spiral=wheel(3,line('M-7-1C-11-15 4-23 24-14Q-7-23-13 11',gold),-17)
const coin=circle(0,0,18,dark,ink)+circle(0,0,12,accent,gold)+sparkle(0,0,10,dark)
const mark=path('M-14 26L-20-5L-7-26L14-20L20 11L10 26Z',dark)+
  line('M-19-5L-10 1L-5 26M-10 1L-2-15',gold)+jewel(6,2,12)

// Each position corresponds to a spell slot. The cue beside each design
// is the incantation in the shipped usecode, never text drawn on the seal.
const designs=[
  // Linear
  ['sun',move(0,6,1,eye)+pair(line('M-23-9L-28-15M-13-15L-16-23',gold))+sparkle(0,-19,12)], // Awaken — An Zu
  ['sky',move(9,-12,.52,rays(9,17,31)+circle(0,0,13,accent,ink))+move(-3,4,.88,cloud)+line('M-20 19H8C23 19 19 30 11 26M-8 26H1',accent)], // Change Weather — Rel Hur
  ['sky',move(0,-8,.79,drop)+line('M-24 17Q-17 23-9 18T7 18T24 18M-17 26Q-8 30 0 25T17 25',gold)], // Douse — An Flam
  ['fire',move(0,-6,1,rays(10,10,26)+sparkle(0,0,11,accent))+pair(line('M-5 1Q-22 3-22 18M-3 6Q-12 12-10 25',ink))+sparkle(0,25,7)], // Fireworks — Bet Ort
  ['sun',move(-4,-4,.91,spellStar)+sparkle(17,13,10,accent)+sparkle(14,-18,6,gold)+bead(-17,18,2)], // Glimmer — Bet Lor
  ['sun',path('M-17 23L-13 2L-19-6V-12H-10V-6H-4V-12H4V-6H10V-12H19V-6L13 2L17 23Z',dark)+line('M-13 1H13M-22 24H22',gold)+paint('M-5 22V13Q0 4 5 13V22Z',accent)+sparkle(0,-23,9)], // Help — Kal Lor
  ['fire',path('M-20 22H20L11 28H-11ZM-8 21V0H8V21',dark)+move(0,-12,.57,flame)+line('M-4 2V10M3 3V6',gold)], // Ignite — In Flam
  ['sky',move(0,-4,.91,cloud)+move(0,11,.67,bolt)+pair(line('M-22 12L-26 18',gold))], // Thunder — Vas Kal

  // First circle
  ['leaf',path('M0-8Q-19-19-23 0Q-21 23-9 25L0 22L9 25Q21 23 23 0Q19-19 0-8Z',dark)+line('M0-7Q0-18-7-22M-15-2Q-19 6-11 12',gold)+paint('M0-12Q1-28 19-26Q14-11 0-12',accent)], // Create Food — In Mani Ylem
  ['leaf',move(0,4,.9,leaf,18)+sparkle(-15,-15,12)+sparkle(18,11,7,gold)], // Cure — An Nox
  ['blood',move(0,10,.82,trap)+move(0,-12,.78,eye)+jewel(0,-27,5)], // Detect Trap — Wis Jux
  ['sky',drops+line('M-28 17Q-20 22-10 17T9 17T28 17M-18 25Q-9 29 0 25T18 25',ink)], // Great Douse — Vas An Flam
  ['fire',tri(flame)+line('M-14 21Q0 34 14 21',gold)], // Great Ignite — Vas In Flam
  ['sun',rays(14,17,29)+circle(0,0,13,dark,ink)+sparkle(0,0,10,accent)], // Light — In Lor
  ['sky',circle(0,0,21)+wheel(8,etch('M0-18V-14'),22.5)+move(0,0,1,paint('M0-32L7-1L26 0L5 5L0 29L-5 5L-26 0L-7-1Z')+paint('M0-32L7-1L0 0ZM0 0L-5 5L0 29Z',gold)+circle(0,0,5,accent,dark),24)], // Locate — In Wis
  ['sun',move(0,-8,.84,eye)+pair(move(-14,11,.48,eye))+pair(line('M-15-21L-17-27M-24-14L-28-17',gold))+jewel(0,24,6)], // Awaken All — Vas An Zu

  // Second circle
  ['blood',pair(path('M-6 18Q-27 14-29-12L-20 0L-16-10L-8 3L-4-5M-19-14L-23-20',dark))+move(0,0,.85,bolt)], // Destroy Trap — An Jux
  ['mist',move(6,-5,.9,wand)+move(11,-12,.67,spellStar)+sparkle(-13,-11,8,gold)+sparkle(13,13,7,accent)], // Enchant — Ort Ylem
  ['fire',move(2,0,1.02,flame,-40)+line('M-24-12L-28-19M-25 1L-30-4M-3-22L-9-28',gold)], // Fire Blast — Vas Flam
  ['sun',rays(12,18,32)+rays(12,17,23,15,ink)+circle(0,0,15,dark,ink)+move(0,0,.46,spellStar)], // Great Light — Vas Lor
  ['leaf',wreath+move(0,-3,.68,leaf)+pair(sparkle(-14,-16,7))+jewel(0,-27,5)], // Mass Cure — Vas An Nox
  ['sky',ward], // Protection — Uus Sanct
  ['mist',move(0,-8,.77,crystal)+line('M-22-9Q-34 1-19 7T20 6Q31 0 23-7M-17 16Q0 23 17 16M-9 25Q0 29 9 25',gold)], // Telekinesis — Ort Por Ylem
  ['mist',wingedEye+sparkle(0,-18,11,accent)+jewel(0,21,7)], // Wizard Eye — Por Ort Wis

  // Third circle
  ['blood',curse], // Curse — Des Sanct
  ['leaf',heart+sparkle(0,2,14,accent)], // Heal — Mani
  ['leaf',pair(path('M-3-3Q-30-29-29-8Q-27 2-8 3Q-30 7-20 20Q-12 23-3 8Z',dark))+paint('M0-10Q10 0 0 22Q-10 0 0-10',gold)+pair(line('M-1-7Q-7-18-14-20',ink))+pair(sparkle(-19,-19,6,accent))], // Swarm — Kal Bet Xen
  ['sky',tri(ward)+sparkle(0,21,9,accent)], // Protect All — Vas Uus Sanct
  ['sky',circle(0,-18,6,dark,ink)+line('M0-11V10L-10 25M0 10L10 25M-22-8L0-4L22-8',ink)+pair(path('M-25-17V16L-18 20V-18Z',accent,gold))+line('M-19 3H19',gold)], // Paralyze — An Por
  ['mist',circle(0,-5,21,dark,ink)+move(0,-6,.61,spellStar)+path('M-27 2Q0 34 27 2Q19 21 0 21Q-19 21-27 2Z',gold,gold)+line('M-14 25H14',ink)], // Peer — Vas Wis
  ['leaf',drop+move(0,7,.49,skull)], // Poison — In Nox
  ['mist',move(-8,-6,.78,moon,-19)+move(6,13,.76,asleep)+sparkle(13,-8,10)], // Sleep — In Zu

  // Fourth circle
  ['leaf',path('M0-3Q9-4 17 10Q26 28 0 22Q-26 28-17 10Q-9-4 0-3Z',dark)+pair(bead(-8,-16,6,ink)+bead(-22,-6,5,gold))+jewel(0,11,8)], // Conjure — Kal Xen
  ['sky',bolt+pair(line('M-21-8L-28-12M-16-14L-20-22',gold))], // Lightning — Ort Grav
  ['mist',mark+sparkle(21,-16,9)+sparkle(-23,9,6,gold)], // Mark — Kal Por Ylem
  ['blood',tri(curse)], // Mass Curse — Vas Des Sanct
  ['mist',move(0,1,.68,mark)+line('M-24 4A25 25 0 1 1-6 25',ink)+paint('M-26 16L-33-3L-17 2Z',accent)], // Recall — Kal Ort Por
  ['sky',move(0,0,.84,eye)+pair(line('M-23-11Q-13-22 0-22M-23 11Q-13 22 0 22',gold))+sparkle(0,-22,10,accent)+sparkle(0,22,7)], // Reveal — Wis Quas
  ['mist',move(0,-5,.77,mirage)+line('M-28 12Q-19 24-5 26M28 12Q19 24 5 26',gold)+jewel(0,27,6)], // Seance — Kal Wis Corp
  ['sun',path('M-20 0H20V24H-20ZM-13 0V-14A13 13 0 0 1 13-14',dark)+bead(0,9,5,accent)+paint('M-2 10H2L4 20H-4Z',accent)+sparkle(14,-8,9)], // Unlock Magic — Ex Por

  // Fifth circle
  ['blood',heart+move(0,0,.47,swirl)+pair(sparkle(-20,-20,6,gold))], // Charm — An Xen Ex
  ['mist',bead(3,-21,5,ink)+line('M-23-19Q-15-3 0-11Q12-15 19-24M-7 6L-17 12L-16 26M8 10L22 17L28 11',ink,3.3)+path('M-4-11L6-13L3-5Q12 4 20 8Q3 20-19 6L-3-4Z',accent,gold)+etch('M-3-1L-11 7M0 1L-1 9M4 2L9 8',dark)+sparkle(-14,-18,7)], // Dance — Por Xen
  ['sky',pair(line('M-13-24A27 27 0 0 0-13 24M-10-14Q-21 0-10 14',ink))+paint('M4-31L-9 2L0 5L-5 30L10-4L1-6Z',accent)], // Dispel Field — An Grav
  ['fire',burst+move(0,0,.48,burst)+sparkle(0,0,14,ink)], // Explosion — Vas Flam Hur
  ['leaf',wreath+move(0,-4,.78,heart)+sparkle(0,-4,12,ink)+sparkle(0,-24,8,accent)], // Great Heal — Vas Mani
  ['mist',hidden+line('M-25 18L24-21',ink,3.4)], // Invisibility — Sanct Lor
  ['fire',field+move(0,-8,.78,flame)], // Fire Field — In Flam Grav
  ['mist',tri(moon)+sparkle(0,17,8,ink)], // Mass Sleep — Vas Zu

  // Sixth circle
  ['blood',path('M-22-10C-21-32 21-32 22-10Q23 20 0 28Q-23 20-22-10Z',dark)+pair(path('M-15-12Q-4-10-4 0Q-18 3-15-12Z',ink,ink)+etch('M-17-18L-4-12M-17 1L-10 7M-15 7L-10 11',accent))+path('M-7 14Q0-5 7 14Q8 19 0 18Q-8 19-7 14Z',dark,accent)], // Cause Fear — Quas Wis
  ['sky',move(-9,-4,.84,profile)+move(9,4,.84,profile)+sparkle(-20,16,7,gold)], // Clone — In Quas Xen
  ['fire',wheel(6,move(0,-21,.38,flame,44))+circle(0,0,14,'none',ink)+jewel(0,0,8)], // Fire Ring — Kal Flam Grav
  ['fire',move(0,-8,.74,flame)+paint('M-5-13H5V10H13L0 30L-13 10H-5Z',ink)+pair(line('M-12 3L-24 15M-13-7L-27 3',gold))], // Flame Strike — Vas In Flam Grav
  ['mist',move(0,0,1.2,spiral)+move(0,0,.65,bolt)+pair(sparkle(-22,-13,6))], // Magic Storm — Vas Oort Hur
  ['leaf',field+move(0,-8,.75,drop)+move(0,-4,.34,skull)], // Poison Field — In Nox Grav
  ['mist',field+move(0,-8,.74,moon)+sparkle(9,-14,9,accent)], // Sleep Field — In Zu Grav
  ['sun',path('M-30 14L-13-12L-6-5L5-25L29 14ZM-25 21H-8L-5 27L2 19H26',dark)+paint('M4-15L-5 5H1L-6 16H3L9-2H3Z',accent)], // Tremor — Vas Por Ylem

  // Seventh circle
  ['sun',move(9,-7,1,coin)+move(-7,6,1.04,coin)+sparkle(-19,-16,10,ink)+sparkle(16,18,6,gold)], // Create Gold — Rel Ylem
  ['blood',move(0,-9,.76,skull)+move(4,14,.62,bolt)+pair(line('M-19-19L-25-22M-20-10H-28',gold))], // Death Bolt — Corp Por
  ['fire',sandglass+move(0,-13,.43,flame)+pair(sparkle(-22,2,7,accent))], // Delayed Blast — Tym Vas Flam
  ['sky',field+move(0,-8,.78,crystal)+pair(line('M-17 4L-21-14L-12-22',accent))], // Energy Field — In Sanct Grav
  ['sky',line('M-29-8H12C32-8 19-29 9-20M-24 2H22Q31 4 24 11M16 14H-11C-30 14-17 34-7 22',ink)+sparkle(-10,-16,11,accent)+sparkle(11,17,10,gold)], // Energy Mist — In Hur Grav Ylem
  ['blood',tri(heart)+sparkle(0,5,10,accent)+pair(sparkle(-21,-14,6,gold))], // Mass Charm — Vas An Xen Ex
  ['sun',path('M-20 16L-26-14L-12-4L0-24L12-4L26-14L20 16Z',dark)+line('M-19 23H19M-21 10H21',gold)+jewel(0,0,8)+pair(bead(-26,-16,3,accent))], // Mass Might — In Vas Por
  ['leaf',wreath+line('M0 20V-15M0 7L-16-4M0 7L16-4',ink)+pair(paint('M-5-3Q-20 0-20-15Q-5-13-5-3',accent))+jewel(0,-19,12)], // Restoration — Vas Mani

  // Eighth circle
  ['fire',path('M-7-25A25 25 0 0 0-11 24L-3 8L-12 3ZM7-25A25 25 0 0 1 5 25L14 4L5-2Z',dark)+pair(line('M10-13L21-10M13 9L24 7',gold))+paint('M1-32L-8 4L0 6L-5 31L9 0L1-3L7-31Z',accent)], // Armageddon — Vas Kal An Mani
  ['blood',move(0,0,1.19,spiral)+move(0,1,.58,skull)], // Death Vortex — Vas Corp Hur
  ['blood',tri(skull)+pair(sparkle(-18,-17,7,accent))], // Mass Death — Vas Corp
  ['mist',tri(hidden)+line('M-22 23L24-20',accent,3)], // Invisibility All — Vas Sact Lor
  ['leaf',wings+move(0,0,.94,ankh)+pair(sparkle(-14,-18,6,accent))], // Resurrect — In Mani Corp
  ['mist',spirit+pair(path('M-12-8L-26-24L-22-6Z',accent,ink))+sparkle(0,-10,8)], // Summon — Kal Vas Xen
  ['sun',move(0,0,1,path('M0-31L5-17L4 11L16 16H3L0 29L-3 16H-16L-4 11L-5-17Z',accent,ink),38)+sparkle(-15,-10,9,ink)+sparkle(16,11,7,gold)], // Swordstrike — In Jux Por Ylem
  ['sky',sandglass+pair(line('M-22-11Q-29 0-22 11',accent))+pair(jewel(-26,0,5))], // Time Stop — An Tym
]

const cache=new Map()
export function spellArt(id,large=false) {
  if(!Number.isInteger(id)||id<0||id>=designs.length)return ''
  const key=id+(large?72:0)
  if(!cache.has(key)) {
    const [hue,icon]=designs[id]
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100" fill="none" color="${hues[hue]}" stroke-width="${large?1.75:3.6}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${bezel(id,large)}${move(0,0,large?1.02:1.24,icon)}</svg>`
    cache.set(key,svg)
  }
  return cache.get(key)
}
