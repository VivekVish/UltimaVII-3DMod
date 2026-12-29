// Indexed by NPC number, even after Exult has removed the speaker from
// the party. The first line addresses an attack on a child, the second
// an attack on a toddler.
const lines={
  1:['Iolo',
    'I would have died for thee! Now I shall kill thee myself!',
    'A babe?! Damn thee! Damn thee to hell!'],
  2:['Spark',
    'Thou art no better than the bastards who murdered my father!',
    "It's just a baby! I HATE THEE!"],
  3:['Shamino',
    'A CHILD?! What in hell is wrong with thee?!',
    "That little one can scarcely walk! I'll kill thee!"],
  4:['Dupre',
    'Thou art no Avatar! Prepare to die, bastard!',
    'By the Virtues! Have at thee, foul creature!'],
  5:['Jaana',
    'I have healed thy wounds for the last time, monster!',
    'Get away from that baby, you sick bastard!'],
  7:['Sentri',
    'Face someone who can fight back, thou bloody coward!',
    'A helpless babe?! Draw thy weapon, coward!'],
  8:['Julia',
    "I'll break every bone in thy miserable body!",
    'What the bloody hell hast thou done?! DIE!'],
  9:['Katrina',
    "Leave that child alone! I'll kill thee, I swear it!",
    "Oh, sweet heavens… A BABY?! I'll kill thee!"],
  10:['Tseramed',
    'An arrow through thy black heart, bastard. That is what thou deservest.',
    'Even the beasts of the forest have more mercy than thee.']
};

export function childDefenseLine(npc,toddler){
  return lines[npc]?.[toddler?2:1];
}

export function childDefenseBark(npc,toddler){
  const line=childDefenseLine(npc,toddler);
  if(line)return {line,speaker:lines[npc][0],file:'child-defense/'+npc+(toddler?'-toddler':'-child')+'.mp3'};
}
