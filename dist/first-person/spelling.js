// Corrections verified against the English Black Gate and Forge of Virtue
// text. Apply only at display time. Usecode choices, recorded speech and
// quest checks all identify lines by their original wording.
const words={
  adjar:'adjhar', alleigance:'allegiance', ammends:'amends', aparatus:'apparatus',
  aquaintance:'acquaintance', autumnm:'autumn', baloon:'balloon', beyonds:'beyond',
  britian:'britain', britsh:'british', brittannia:'britannia', caddelite:'caddellite',
  carbuerator:'carburetor', comparitive:'comparative', compliants:'complaints',
  concepton:'conception', conciousness:'consciousness', conspiratorally:'conspiratorially',
  constucts:'constructs', contemtuous:'contemptuous', creater:'creator', criscross:'crisscross',
  delectible:'delectable', demagouge:'demagogue', desirouth:'desirous', devasting:'devastating',
  difficutly:'difficulty', dilligence:'diligence', discoverd:'discovered', diurectic:'diuretic',
  dysfuctional:'dysfunctional', embarassing:'embarrassing', encouter:'encounter',
  eneregy:'energy', equeal:'equal', etherial:'ethereal', exhilirated:'exhilarated',
  existances:'existences', explaination:'explanation', extraordianary:'extraordinary',
  extrememly:'extremely', familty:'family', fiercly:'fiercely', forboding:'foreboding',
  formidible:'formidable', forunate:'fortunate', futher:'further', gaurds:'guards',
  gracioulsy:'graciously', gyreated:'gyrated', harpsicord:'harpsichord', hearby:'hereby',
  hedonisitic:'hedonistic', heraldric:'heraldic', ideaology:'ideology', incling:'inkling',
  indded:'indeed', indepth:'in-depth', insistance:'insistence', lyceaum:'lycaeum',
  maintainance:'maintenance', meglomaniac:'megalomaniac', miayest:'mayest', minok:'minoc',
  mischieviously:'mischievously', mythilogical:'mythological', nevering:'never',
  nonchallant:'nonchalant', observartiions:'observations', orginator:'originator',
  outstrech:'outstretch', palor:'pallor', passtime:'pastime', pedastal:'pedestal',
  perhapse:'perhaps', pevish:'peevish', playwrite:'playwright', plese:'please',
  poeple:'people', possesion:'possession', possesions:'possessions', preceeded:'preceded',
  prevelent:'prevalent', priciples:'principles', principple:'principle', punative:'punitive',
  quizzicaly:'quizzically', recieve:'receive', recieved:'received', refered:'referred',
  reknowned:'renowned', relflect:'reflect', religous:'religious', rembered:'remembered',
  restains:'restrains', similarilly:'similarly', sofltly:'softly', spectran:'spektran',
  striks:'strikes', suprised:'surprised', techiniques:'techniques', testamonials:'testimonials',
  thier:'their', transormed:'transformed', tyrranical:'tyrannical', understones:'undertones',
  unifinished:'unfinished', vemom:'venom', virture:'virtue', wayfarerer:'wayfarer',
  waylayed:'waylaid', wingled:'winged', wrapperd:'wrapped'
};
const misspelling=new RegExp('\\b(?:'+Object.keys(words).join('|')+')\\b','gi');
function correctWord(word){
  const fixed=words[word.toLowerCase()];
  if(word===word.toUpperCase())return fixed.toUpperCase();
  if(word[0]===word[0].toUpperCase())return fixed[0].toUpperCase()+fixed.slice(1);
  return fixed;
}

export function correctSpelling(text){
  // Keep real words and repeated speech intact outside these passages.
  return text.replace(misspelling,correctWord)
    .replace(/\bdog-earred\b/g,'dog-eared')
    .replace(/\bchildrens(['’])s\b/g,'children$1s')
    .replace(/\bStone Masons(['’])s Guild\b/g,'Stone Masons$1 Guild')
    .replace('girl, Dorthy,','girl, Dorothy,')
    .replace(/Alagners (?=Index|History)/g,"Alagner's ")
    .replace('InifinityAction','InfinityAction')
    .replace('fictional, preposes that','fictional, proposes that')
    .replace('fell pray to falling rocks','fell prey to falling rocks')
    .replace('Its waves sooth a rough mood','Its waves soothe a rough mood')
    .replace(/\ba plaque of Locust\b/g,'a plague of locusts')
    .replace('He smile graciously','He smiles graciously')
    .replace('pieces if evidence','pieces of evidence')
    .replace('next step is too procure','next step is to procure')
    .replace('publicity generated from this trail','publicity generated from this trial')
    .replace('carpet was actual believed','carpet was actually believed')
    .replace('implies that that we','implies that we')
    .replace('survive to to become','survive to become')
    .replace('instances of of self-sufficiency','instances of self-sufficiency')
    .replace('when it is is open','when it is open')
    .replace(/\ba a better grasp\b/g,'a better grasp')
    .replace(/\bthe the (?=silver fluid|castle|["“]heart["”])/g,'the ');
}
