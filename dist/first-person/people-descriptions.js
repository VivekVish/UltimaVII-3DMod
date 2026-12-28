// The brothers are described as identical. Their clothes, headwear and
// movements still distinguish the astronomer from the head of the Lycaeum.
const twin={likeness:248,face:'villager',hair:0xa99c85,skin:0xf1ceba,iris:0x635136,hat:true,
  age:.84,stature:.981,width:1.025,jaw:1.065,glasses:true};

// The first value is the original actor shape. A named character can
// change forms, and strangers can wear the same sprite. Neither inherits
// these changes. Only set the features that have an individual reading.
// Headwear stores the cut, main colour, trim and optional detail.
const descriptions={
  // Companions and Trinsic
  2:[489,{grime:.39}], // Spark, freshly orphaned
  3:[487,{age:.54}],   // Shamino has finally reached middle age
  4:[488,{face:'villager',dupre:true,age:.57,jaw:1.066,hair:0x824727,whiskers:'chevron'}],
  5:[490,{age:.48,headwear:['hood',0x78202a,0xa83632]}],
  7:[462,{width:.882,depth:.91,dye:0x353957,accent:0x88292e}], // Sentri
  9:[452,{age:.49}],
  11:[319,{headwear:['beret',0xc48b31,0x855519]}], // Petre
  15:[459,{type:'warrior',hair:0x201a17,accent:0x723028}], // Eiko
  17:[445,{face:'quiff',dye:0xd2b991,accent:0x74684a,hair:0xb47c3b,age:.54,skin:0xffeddc,handlebar:.53}],
  18:[455,{width:1.102,age:.63}],
  19:[454,{width:1.095,depth:1.09,age:.34,hair:0xbd833a}],
  20:[462,{width:1.085,depth:1.06,hair:0x422819,whiskers:'goatee'}],
  21:[455,{face:'temples',age:.96,skin:0xe4b493,whiskers:'goatee',hair:0x756453}],
  22:[452,{face:'straight',age:.1}],
  24:[445,{hair:0xf5f1e5,headwear:['point',0x436234,0x94a344,'ruby']}], // Nystul

  // Britain, the theatre, and Cove
  27:[468,{face:'beard',hair:0xc57c3e,skin:0xfff1e3,trim:.38,age:.46,iris:0x654830}], // Raymundo
  28:[468,{type:'lady',hat:false,wig:true,stature:1.115,width:.859,depth:.88,dye:0x7b3658,accent:0xb26065}],
  29:[468,{face:'stubble',skin:0xebcebb}], // Stuart
  30:[469,{mouse:true,dye:0x676266,accent:0x837679,age:.13}],
  31:[864,{doll:true}],
  34:[452,{face:'silver',age:1,hair:0xd1cabf,grizzle:.81,width:1.038,skin:0xfff4ee,
    headwear:['hood',0x752f6c,0xdbc5a8]}],
  35:[445,{face:'villager',age:.86,hair:0x6d6963,grizzle:.37,
    glasses:true,headwear:['hood',0xc66524,0xeba34c]}], // Csil
  36:[462,{face:'quiff',hair:0xad552c,width:.921,depth:.93,age:.105,skin:0xffeee4}],
  37:[454,{face:'bob',age:.71,hair:0x704630}],
  38:[455,{face:'stubble',age:.48,hair:0x945835,headwear:['beret',0x842168,0xc0559b,'pin']}], // Greg
  39:[468,{face:'swept',hat:false,dye:0x802b44,accent:0xe0ac4d,skin:0xf1ded4}],
  40:[469,{face:'bob',age:.58}],
  41:[456,{face:'straight',age:.12}],
  42:[456,{face:'parted'}], // Cynthia
  43:[451,{face:'bristle',age:.57,dye:0x513e63,accent:0x87663b,hair:0x877664,skin:0xe5b69a}],
  44:[265,{face:'bristle',dye:0x864234,accent:0xbe843a,hair:0x845435,age:.56,skin:0xffe9d1,handlebar:.27,
    headwear:['beret',0x9c4d29,0xc27145]}],
  45:[265,{face:'bristle',age:1,hat:false,grizzle:.62,hair:0x9a5731}], // Figg
  47:[452,{face:'straight',age:.12,skin:0xffebe1,hair:0xae7748}],
  48:[454,{type:'warrior',hair:0x241a18,accent:0x593d62}], // Amanda
  49:[462,{face:'boxed',hair:0x2e221d,skin:0xf6d6c1,chinSilver:true,age:.56,iris:0x39291c,
    headwear:['turban',0xf3ebd6,0xb71526]}], // Denby
  50:[265,{face:'temples',age:.96}], // Fred
  51:[452,{face:'bob',width:1.088,depth:1.05,skin:0xffeddd,hair:0x965c34}],
  52:[455,{face:'quiff',width:1.16,depth:1.18,age:.09,jaw:1.094,headwear:['toque',0xf2ead8,0xc6b9a4]}],
  53:[454,{face:'bob',skin:0xf4decc,hair:0x523524}], // Gaye
  54:[472,{width:.907,depth:.9}],
  55:[455,{face:'swept',skin:0xbb8568}], // Grayson
  56:[452,{face:'straight',age:.135}],
  57:[455,{age:.89,grizzle:.54,skin:0xd2a883,headwear:['beret',0x78357b,0x9a2337,'pin']}],
  58:[455,{face:'stubble',hair:0x291d17,whiskers:'horseshoe',skin:0xf4d3b7,
    headwear:['brim',0xb88325,0x72501c]}],
  59:[455,{face:'young',age:.155,jaw:.952}],
  60:[265,{face:'bald',age:.88,grime:.31,skin:0xd99c74}],
  61:[265,{face:'villager',wideEyes:true,hat:false}], // Mack
  62:[449,{face:'beard',grime:.95,dye:0x514438,accent:0x65533c}],
  63:[452,{face:'bob',headwear:['diadem',0xc7dbe0,0x4e86be,'sapphire']}], // Millie
  64:[464,{hair:0x995c36,whiskers:'moustache'}],
  67:[452,{face:'silver',age:1,hair:0xddd6ca,grizzle:.89,width:1.074,glasses:true}],
  68:[265,{face:'temples',age:1,hair:0xb46137,skin:0xffe8d7,
    glasses:true,headwear:['cap',0x78432f,0x9a172a,'cross']}],
  69:[319,{face:'young',age:.18}],
  70:[456,{face:'straight',headwear:['coif',0x877268,0xbab4dc]}], // Miranda
  72:[452,{age:.17,headwear:['comb',0xf8f0d9,0xa74278]}],
  73:[265,{face:'quiff',age:.14,tray:true,hat:false}],
  74:[445,{face:'elder',age:1,skin:0xe7c39b,hair:0xbeb6b3}], // Rudyom
  75:[452,{age:.124,headwear:['brim',0xc99968,0x81502b]}],
  77:[451,{hair:0x402e23,whiskers:'moustache',headwear:['beret',0x507133,0x78923f]}],
  78:[454,{face:'parted',age:.35,skin:0xca9377,headwear:['ribbon',0xa32b27,0xd65b35]}],
  79:[454,{face:'bob',age:.566,skin:0xd5ad93,hair:0x423934}],
  80:[457,{face:'swept',hat:false,dye:0x852c37,accent:0xca8537,age:.75,grizzle:.34,skin:0xe6c3ab,
    whiskers:'moustache',hair:0x7a6758}],

  // Minoc, the highlands, and Jhelom
  82:[265,{face:'temples',width:1.104,depth:1.08,age:1,hair:0xeee8dc,whiskers:'moustache',
    headwear:['brim',0x47474a,0x29262b]}],
  83:[459,{age:.18}],
  84:[457,{face:'quiff',age:.065,hair:0x2c211b,medallion:true,hat:false,stature:.956}],
  85:[455,{headwear:['beret',0x2f4aa1,0x254185]}], // Gladstone
  86:[454,{face:'straight',age:.175}], // Xanthia
  88:[455,{face:'cropped',age:.145,headwear:['bonnet',0xe7dcc3,0xfff4e2]}],
  89:[460,{age:.79,grizzle:.43}],
  90:[455,{face:'young',age:.19,type:'town',dye:0x3d477c,accent:0xcd9c47}],
  91:[451,{face:'bald',age:.73,medallion:true,skin:0xf2cfb8}],
  92:[957,{face:'villager',hair:0x784630,grizzle:.47,age:.77,oneArm:true,patch:true,accent:0x35432a,jaw:1.08}],
  93:[455,{face:'stubble'}], // William
  94:[461,{green:true,dye:0x285536,accent:0x384d22,headwear:['hood',0x775032,0xb98e5a]}],
  95:[462,{face:'cropped',accent:0x485262}],
  96:[457,{face:'villager',skin:0xc78865,hair:0x231811,whiskers:'horseshoe',dye:0x9e2427,accent:0xcb8e30,
    headwear:['cap',0xa82b27,0x6f1e1c]}],
  97:[265,{glance:3.29,hat:false}],
  102:[445,{hair:0x7e8492,headwear:['hood',0x222f7e,0xa5b5cf,'silver']}], // Nicodemus
  103:[485,{mask:true,headwear:['kerchief',0xbd2921,0xeeb454,'check']}], // Thad
  105:[451,{headwear:['cap',0x8c3879,0xc46699,'gems']}], // Sir Jeff
  106:[265,{face:'temples',age:.95,hat:false,dye:0x454342,accent:0x774536,skin:0xffe5d2}],
  108:[454,{face:'straight'}], // Reyna
  109:[318,{face:'bristle',hair:0x583722}], // Wayne
  110:[445,{face:'beard',age:.88,wideEyes:true,hair:0x854723,trim:.25,skin:0xf1ceb2}],
  112:[265,{face:'stubble',grime:.36,age:.58,hat:false}],
  114:[448,{type:'sage',cowl:true,hair:0xc78f44,dye:0x544536,accent:0x796851}],
  115:[461,{face:'parted',headwear:['diadem',0xdce0cf,0x496c90,'studs']}], // Penni
  116:[265,{face:'beard',stature:1.079,width:1.118,depth:1.08,axe:true,
    headwear:['kerchief',0xf0ebd8,0xb92220,'stripe']}],
  117:[720,{face:'cropped',narrowEyes:true,keys:true,age:.87,grizzle:.61}],
  119:[462,{face:'boxed',hair:0x382419,skin:0xbf8b6c}],
  120:[451,{face:'swept',age:.16,jaw:.956,headwear:['cocked',0xc27722,0x84501d,'plume']}],
  121:[462,{face:'beard',scar:true,skin:0xcb9072,age:.97,grizzle:.69,
    headwear:['kerchief',0x61564e,0x423d38]}],
  124:[455,{width:.846,depth:.835,stature:.928,jaw:.918,glasses:true}],
  125:[462,{width:1.056,face:'boxed',hair:0xa43f21}],
  126:[463,{type:'warrior',stature:1.065,accent:0x752a2a}],
  127:[460,{age:.11,headwear:['ribbon',0x314026,0x5c653b]}],
  128:[463,{face:'silver',type:'warrior',accent:0x3d4c58,age:.77,skin:0xf0cdad}],

  // New Magincia, Moonglow, and Paws
  129:[451,{face:'quiff',headwear:['beret',0x263e81,0x21335c]}], // Russell
  130:[455,{stoop:.113}],
  131:[456,{face:'bob',hair:0xa43c1c,age:.765,locket:true}],
  132:[265,{age:.19,hair:0xce9f46,grime:.28,hat:false}],
  133:[452,{face:'parted',age:.11,hair:0x1f1b20}],
  134:[451,{face:'cropped',dye:0x534d40,accent:0x796142,grime:.43,hair:0x241b19}],
  135:[458,{face:'stubble',stoop:.097,stature:.96,glance:2.55,hair:0x663c22,whiskers:'goatee',skin:0xe1bf9d}],
  136:[462,{face:'quiff',age:.15}],
  137:[265,{age:.735,grizzle:.56,hat:false}],
  138:[458,{type:'warrior',face:'beard',accent:0x813125}], // Gorn
  150:[446,{age:.93}], // the Time Lord identifies Penumbra as elderly
  152:[448,{face:'parted',skin:0xffebe4}], // Zelda
  153:[446,{face:'straight'}], // Mariah
  155:[265,{type:'town',face:'bristle',hair:0x969181,age:.67,headwear:['point',0x587537,0x354e27]}], // Cubolt
  156:[452,{face:'bob'}], // Balayna
  157:[265,{face:'swept',skin:0xf4dac8,headwear:['brim',0xc19851,0x30201d]}], // Tolemac
  158:[265,{face:'villager',skin:0xffe7cf,headwear:['brim',0x6a803d,0x445831]}], // Morz
  159:[448,{face:'straight',age:.167,headwear:['ribbon',0xb1678d,0xdbadca]}],
  160:[265,{infant:true,headwear:['brim',0x50632e,0x3e5124]}],
  161:[462,{face:'stubble',width:.918,depth:.93}],
  162:[445,{face:'bald',age:.74,skin:0xd0a77c,headwear:['cap',0xbd2532,0x9e1935,'gems']}], // Elad
  163:[455,{medallion:true}],
  164:[462,{face:'stubble',width:1.112,depth:1.088,skin:0xe5b693}],
  166:[455,{grime:.34}],
  167:[455,{stature:.903,width:.928,stoop:.14,tilt:.082}],
  169:[452,{face:'bob'}], // Alina
  170:[265,{face:'stubble',nervous:true,headwear:['brim',0x46612e,0x182f28]}],
  171:[471,{headwear:['cap',0x93562a,0xb87835]}], // Garritt
  172:[455,{face:'swept',glance:1.72}],
  173:[454,{hair:0xd2cfce,age:1,grizzle:.94,glasses:true,stature:.951}],
  174:[449,{face:'villager',crutch:true,stoop:.08,tilt:.069,dye:0x655842,accent:0x503825,
    headwear:['brim',0x926a42,0x52351e]}],
  175:[450,{face:'temples',age:.75,skin:0xf4daca}], // Fenn
  176:[455,{face:'quiff',age:.15,headwear:['cap',0xb77a23,0x996423]}],
  177:[452,{dirtyHands:true,headwear:['coif',0xc63430,0xf4dbbd,'check']}],
  179:[454,{face:'silver',age:.82,skin:0xcfa58c,headwear:['hood',0x847768,0xb5a08c]}], // Polly

  // Serpent's Hold, Vesper, Buccaneer's Den, and the wilds
  192:[304,{face:'beard',hair:0xeb702e,trim:.08,width:1.134,depth:1.112,stature:1.057}], // Menion
  193:[464,{face:'boxed',skin:0xac785a,hair:0x39231c,hat:false}], // Pendaran
  194:[454,{face:'straight'}], // Jehanne
  195:[451,{face:'bristle',hair:0x51301a,skin:0xdaaa86}], // John Paul
  196:[304,{face:'curls',skin:0x936d69,age:.185}],
  198:[462,{face:'curls',blindfold:true,accent:0x263d73}], // Sir Jordan
  199:[464,{face:'villager',hat:false}], // Denton
  200:[469,{face:'parted',skin:0xc68d6c}], // Tory
  201:[456,{headwear:['ribbon',0xad4790,0xd99fbc]}], // Leigh
  202:[451,{face:'swept',age:.17,skin:0xda9662,width:1.124,depth:1.088}],
  203:[455,{face:'bristle',width:1.127,depth:1.063,medallion:true,hair:0x5c4935,
    headwear:['brim',0x835630,0x694025]}],
  204:[463,{width:1.027,depth:1.066,hair:0xc79442,headwear:['diadem',0xcf9632,0xd5a040,'lamp']}],
  205:[462,{face:'boxed',width:1.145,depth:1.096,hair:0x422716,skin:0xc1815a,
    headwear:['diadem',0xe7ba53,0xb98026,'gold']}],
  206:[455,{face:'bristle',hair:0x9a8871,headwear:['brim',0x504d49,0x393536,'pin']}], // Eldroth
  207:[455,{face:'bald',jaw:1.13,age:.55}], // Yongi
  208:[265,{face:'villager',hat:false}], // Blorn
  209:[451,{face:'beard',age:.65,grizzle:.24}], // Auston strokes his beard
  210:[454,{face:'bob',stature:.87}],
  212:[452,{age:.559,width:1.083}],
  220:[462,{face:'boxed',hair:0x33251e}], // Sullivan
  221:[459,{face:'straight',age:.15}],
  222:[451,{width:1.119,depth:1.078,hair:0x251b16,whiskers:'goatee'}],
  223:[459,{face:'parted',age:.15,skin:0xb47b62,headwear:['band',0xb3232c,0xec614b]}],
  224:[457,{face:'swept',headwear:['ribbon',0x903b7e,0xbd6492]}], // Roberto
  226:[458,{stature:1.079,age:.58,skin:0xb98062,hair:0x241b1b,blackTooth:true}],
  227:[458,{face:'bristle',age:.875,grizzle:.49,hair:0x975332}],
  228:[458,{face:'swept',width:.952,jaw:1.076,skin:0xb48068}],
  229:[455,{width:1.24,depth:1.25,jaw:1.12,accent:0xa52838}],
  230:[458,{dye:0x233e69,accent:0xb18846,hair:0xb57b35,dirtyHands:true}],
  231:[454,{face:'silver',age:.74,hair:0x998679,skin:0xd39e78,
    headwear:['kerchief',0xa31f2c,0xcd3843,'tied']}],
  232:[458,{face:'boxed',dye:0x202744,accent:0x932936,hair:0x211915,
    headwear:['ribbon',0x23201f,0x514231]}],
  233:[468,{age:.148,hat:false}],
  234:[469,{face:'bob',age:.556,hair:0x723922}],
  235:[468,{face:'stubble',age:.635,width:1.149,depth:1.15,stature:.896,hat:false,skin:0xe8c4a8}],
  237:[318,{face:'bristle',age:.868,grizzle:.54}],
  238:[318,{face:'temples',age:.96,headwear:['cap',0x9a5c37,0x7f4a2e]}], // Perrin
  239:[319,{width:.822,depth:.86,jaw:.918,hat:false,miner:true}],
  240:[319,{face:'quiff'}], // Anton
  241:[228,{face:'beard',hat:false,hair:0x603b24,missingTeeth:true,plain:true,dye:0x806346}],
  242:[318,{face:'quiff',hair:0x926440}], // Taylor
  243:[265,{stature:.87,width:1.23,depth:1.23,jaw:1.097,hat:false,miner:true,hair:0x703f22,whiskers:'moustache'}],
  245:[318,{face:'stubble',headwear:['hood',0x745137,0x986c45]}], // Kreg
  246:[318,{width:1.105,depth:1.079,stature:1.06}],
  248:[318,{...twin,accent:0x79376a,dye:0x704060,headwear:['beret',0x8a3779,0x653562,'studs']}],
  249:[318,{...twin,accent:0x3f6729,dye:0x435934,headwear:['beret',0x567733,0x384e2e,'studs']}],
  250:[318,{face:'quiff'}], // Rankin
  253:[462,{face:'young',age:.065,width:.938,stature:.954,wideEyes:true}],
  255:[229,{face:'waves',plain:true,dye:0x866d46,hair:0x432514}],
  270:[227,{headwear:['hood',0x793f29,0xb07743]}], // Clone Alagner
  272:[227,{headwear:['hood',0x793f29,0xb07743]}], // Clone2 Alagner
  273:[506,{face:'beard',likeness:291,hair:0x30201b,skin:0xe7bfaa,patch:true,headwear:['kerchief',0x9d1925,0xd13238,'tied']}], // Hook Clone
  291:[506,{hair:0x30201b,skin:0xe7bfaa,patch:true,headwear:['kerchief',0x9d1925,0xd13238,'tied']}], // Hook
  299:[882,{face:'boxed',hair:0x3e2613}] // Abraham
};

export function describedAppearance(id,shape){
  const entry=descriptions[id];
  return entry&&shape===entry[0]?entry[1]:undefined;
}

// Change the rendered snapshot only. In particular Horance keeps shape
// 519 in the game even after the Liche is gone.
export function questAppearances(objects,engine,dialogue){
  for(const o of objects){
    if(o.npc===141&&o.shape===519)o.liberated=!!engine._u7_fp_flag(0x1aa);
    if(o.npc===131&&o.shape===456)o.gaveLocket=!!engine._u7_fp_flag(0x17f);
    // Trent switches portraits one line before the script sets the flag.
    if(o.npc===142&&o.shape===317)o.acceptedRing=!!engine._u7_fp_flag(0x1a5)||
      dialogue.active&&dialogue.face===142&&dialogue.portraitFrame===1;
  }
}
