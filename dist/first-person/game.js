import {createView} from './view.js';
import {renderFrames} from './render-frames.js';
import {installDisplayOptions} from './display-options.js';
import {playback,skipInput} from './finishers/playback.js';
import {createDirector} from './cinematics/controller.js';
import {generatorQuake} from './cinematics/rituals.js';
import {installMovies} from './intro-player.js';
import {sceneSnapshot} from './scene-snapshot.js';
import {questAppearances} from './people-descriptions.js';
import {readObjectUses} from './object-use.js';
import {lifeTree,ritualStone,ritualAction} from './castambre.js';
import {castleStation,forgeAction,swordExchange} from './forge-trial.js';
import {exhibitFocus,coreOffering} from './infinity.js';
import {openingBarks,departureBark} from './dialogue-voice.js';
import {childDefenseBark} from './child-defense.js';
import {addressPage} from './dialogue-address.js';
import {correctSpelling} from './spelling.js';
import {readInscriptions,penumbraPlaque,inscription,inscriptionReader} from './signs.js';
import {installUsecodeFixes} from './usecode-fixes.js';
import {terfinStatement} from './journal-terfin.js';
import {interactionVerb,takeOnUse,pedestalRing,hearthStatus,stationeryDetail,wispToCall,gateConversation,doorwayAim,winchSelected,canGreet,greetingAnimal,textileRecipe,textileOutput,atWheel,bakingRecipe,craftPrompt,bakeryTarget} from './interaction.js';
import {inspect} from './inspection.js';
import {bridgeAction,deckHint} from './bridge-control.js';
import {shrineFigure,keeperTarget,studyTarget,golemName,nameTrialDragon,castleMirror,mirrorAction,fireVision,
  presentCastleMage,isContact,dragonAudience,courageReward,crossingDragonDoor,
  truthLever,truthShutter,courageLever,glassOffering,helmStand} from './fire-isle.js';
import {gateThrone} from './arch-thrones.js';
import {vehicleHelm,shipAction,crossingLabel} from './voyage.js';
import {ferryRoute,ferryman,shoreHorn,seancePrompt,passageFare} from './misty-channel.js';
import {createPanels,numberPrompt} from './panels.js';
import {foodSale,foodOrder,foodSummary} from './food-trade.js';
import {openSpellShop,openReagentShop} from './spell-shop.js';
import {thumbnail} from './inventory-art.js';
import {healerQuote} from './healer-trade.js';
import {createReader} from './reader.js';
import {atCell,prisonFocus,castleExit} from './prison.js';
import {createClothMap} from './cloth-map.js';
import {createGrimoire} from './grimoire.js';
import {createSaveStore} from './save-store.js';
import {createSaveGallery} from './saves.js';
import {recoveryStage,showRecovery,checkpointPlan,checkpointIndicator} from './recovery.js';
import {createJournal} from './journal.js';
import {pickOutcome} from './lock-feedback.js';
import {inBeeCave,hiveTarget} from './bee-cave.js';
import {findQuestItem,forestFocus} from './forest-items.js';
import {canEat,canTreat,helmetReport,sleepReason} from './party-state.js';
import {reachedNoise,inRetreatCave,inAmbrosia,insideCube} from './cube.js';
import {createCaveGuide} from './cave-guide.js';
import {watchSpans,bridgeMessage} from './cube-spans.js';
import {putStake,wagerBalance,wagerPrompt,gamePrompt,settlement,gamingDoor} from './den-games.js';
import {caveTerrain} from './atlas-caves.js';
import {watchArrowGallery} from './deceit-trail.js';
import {incantations,spells,spellNeedsTarget,castBookmark,castShortcut,spellStatus,unlockMagic,unlockPrompt,stoneSpell,stoneRequirement} from './spells.js';
import {carriedStones,markedStone,openStoneDialog} from './virtue-stones.js';
import {createShortcuts,shortcutIndex} from './shortcuts.js';
import {openInventory,possessions,watchPack,weight} from './inventory.js';
import {openPlaque,placeBeside} from './plaque.js';
import {characterPreview} from './fitting.js';
import {spokenNameUI} from './spoken-name-ui.js';
import {spokenNameClient} from './spoken-name-client.js';
import {loadPortrait} from './atelier.js';
import {playerActor} from './avatar-travel.js';
import {openLoot} from './loot.js';
import {mouseLook} from './mouse-look.js';
import {showWalkArrow} from './walk-arrow.js';
import {createConversationPortraits} from './conversation-portraits.js';
import {createAtlas,createGuestAtlas,placeAt,localPlace,route,terrainReader,caveDestination,atSpirituality,inDeceit,canNavigate,sextantHint} from './atlas.js';
import {createCaveDial} from './cave-dial.js';
import {timeBarrier} from './arch-shrine.js';
import {createAmbience} from './ambience.js';
import {createMusic} from './music.js';
import {createScorePlayer} from './score-player.js';
import {weatherCycle} from './weather-cycle.js';
import {travelHeading,travelTurn} from './travel.js';
import {travelTime} from './travel-time.js';
import {shipRoute} from './ship-route.js';
import {nearPier,landingHint,dockingRoute,boardingStep} from './docking.js';
import {createAutoEat} from './auto-eat.js';
import {carpetRoute,carpetWarning,landingStatus,clearGround} from './carpet-route.js';
import {boardingTile} from './carpet-marker.js';
import {createRoads} from './roads.js';
import {walkingRoute} from './footpath.js';
import {arrivalAction,lastDirections} from './arrival.js';
import {createCombatHud} from './combat.js';
import {createParty} from './party.js';
import {orbBearing,orbRoute,forestCarpetGate,orbPrompt,stepOrb,gateSpot,watchCrossing,caveCrossing} from './orb.js';
import {createOrbCompass} from './orb-compass.js';
import {playerGate,gateError} from './player-gate.js';
import {crewPanel} from './crew.js';
import {approachStep,beyondReach,createFight,facing} from './fight.js';
import {relicName,foldedNote,prismSocket,penumbraStand,placeOffering,blackGateState} from './relics.js';
import {caineLab,caineDevice,fitBottle,formulaFocus,mixingFormula} from './alchemy.js';
import {skaraAction,skaraFocus,isBedside} from './skara-actions.js';
import {storeEntrance,storeCrossing,loftHop,loftPlacement} from './store-panels.js';
import {workshopVictim,workshopFocus,sceneCrystal} from './arch-workshop.js';
import {sawmillVictim,sawmillDetail} from './sawmill.js';
import {fieldWarning,spikeJump} from './field-effects.js';
import {multiplayerMenu,startHostedAdventure} from './multiplayer-menu.js';
import {multiplayerDialog} from './multiplayer-dialog.js';
import {worldHost,worldGuest,transferVerb} from './multiplayer.js';
import {createOverheardCaptions} from './overheard-captions.js';

const $=id=>document.getElementById(id), canvas=$('world'), engine=window.Module;
const startup=window.ultimaStartup;
const scorePlayer=createScorePlayer(engine);
engine.fpMusic=createMusic(()=>engine.SDL2?.audioContext,scorePlayer);
const player=window.ultimaPlayer&&window.chrome?.webview;
if(player){
  $('neutralAttack').textContent='Ctrl + click';
  $('lookHelp').textContent='Move the mouse or use the arrow keys to look around. Mouse look resumes when you close the menu. Drag to look during conversations.';
  const quit=document.createElement('button');
  quit.type='button';
  quit.textContent='Exit game';
  quit.onclick=()=>player.postMessage('quit');
  document.querySelector('#title footer').append(quit);
  $('exitGame').onclick=quit.onclick;
  $('exitGame').hidden=false;
  window.addEventListener('keydown',event=>{
    if(event.code!=='F11'&&!(event.altKey&&event.code==='Enter'))return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if(!event.repeat)display.toggle();
  },true);
}
const {PI,round,sin,cos}=Math;
const input=new Set(), dialogue={active:false,face:-1,line:'',lineId:0,bark:false};
const drawPortrait=createConversationPortraits();
function stateFromEngine(detail){
  const live=JSON.parse(engine.ccall('u7_fp_state','string',['number'],[detail]));
  const avatar=playerActor(live);
  if(avatar)avatar.portrait=saves.portrait();
  // Match the cloth map's party-wide search, including nested bags.
  if(live.ready)live.sextant=!!engine._u7_fp_party_has(650,-1,-1);
  return live;
}
const key=(code,ctrl=false)=>engine._u7_fp_talking?.(0)?
  engine._u7_fp_talk_reply(0,code):engine._u7_fp_key(code,Number(ctrl));
let view,playing=false,paused=false,classic=false,native=false,waiting=false;
// A personal panel still suspends local controls and route following.
// In a hosted game the engine and other players keep taking turns.
let localMenu=false;
let host,guest,guestJournal,returning=false;
let gatePicker,lastGate;
let crewPicker,crewSerial=0,lastCrewResult=0,crewChange='',partyTransfer;
let state,lastScene,hover,take,canUse,refresh=0,barkTimer,noticeTimer,ready=false;
let selection=0,spaceChoice=-1,dialogSerial=0,firstTime=0,intro=false,lastTick=0,lastRead=0,lastWorld=0;
let opening=false,skipping=false,advanceTimer,submitted=-1,unlockedAt=0;
let quake;
let elapsed=0,lastMovement='',lastTarget='';
const climate=weatherCycle();
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let readingSign=0,inspecting=0,deskViewer,shopDialog;
const options='123456789abcdefghijklmnopqrstuvwxyz';
let atlas,autoWalk=false,lastStep=0,region='',arrivalTimer,sound;
let mouseWalk=null;
let walker,caveGuide,journey=0,planning=false,routeStep,manualLook=0,greeting,talkOnArrival,waypointTurn,menuRoute;
let inventory=null,packWatch,inventoryAction='',openingItem=false,targeting=false,tryingLock=false;
let usingOrb=false,usingWand=false,usingWool=false,crossing=null;
let carpetUse=null,vehicleRoute=null,planSailing,travelLabel='';
const travel=travelTime(engine);
let placing=null,placementPending=null,plaquePose=null;
let shutterUntil=0;
let jumping=false,saveWhenReady=false;
const saves=createSaveStore(engine,notice);
export const cinematics=createDirector();
let statement,pendingPage;
const checkpoints=checkpointPlan(),checkpointStatus=checkpointIndicator($('checkpoint'));
let lastCheckpointSample,openAfterCheckpoint=false,arriving=false,hasRecovery=false;
function packOf(id=0){
  const pack=JSON.parse(engine.ccall('u7_fp_pack','string',['number'],[id]));
  if(pack?.id===0)pack.portrait=saves.portrait();
  return pack;
}
const meals=createAutoEat({snapshot:packOf,count:()=>engine._u7_fp_party_count(377,-1,-1),
  feed:(item,id)=>engine._u7_fp_feed(item,id)});
const wager=wagerPrompt((...args)=>engine._u7_fp_wager(...args));
const gameResult=settlement();
let tablePrompt;
const shortcuts=createShortcuts(engine,$('hud'),packOf);
let quickPending=null,confirmSpell=null,cagePending,directSpell;
const company=createParty({
  open:()=>openParty(), snapshot:packOf,
  followers:companionsOnMap,transfer:transferCompanion,
  wait(hours,bed=0){
    if(!guest)return engine._u7_fp_wait_hours(hours,bed);
    if(hours<0){guest.command({type:'wake'});return 0;}
    return guest.request(28,bed,hours)?0:1;
  },
  feed:(item,id)=>engine._u7_fp_feed(item,id),
  fitParty(id){
    if(quickPending||!engine._u7_fp_item(verbs.fitParty,id,-1))return false;
    quickPending={verb:'fitParty'};
    return true;
  },
  status:id=>spellStatus(engine,id),
  treat(person,spell){
    const live=stateFromEngine(0);
    const patient=live.companions?.find(p=>p.id===person.id&&p.name===person.name);
    if(!canTreat(patient)||live.locked||live.spellPending)return notice('Cannot cast now.');
    const error=castShortcut(engine,live,spell);
    if(error)return notice(error);
    release();
    directSpell={id:person.id,spell};
  },
  finish(){
    if(guest)return returnToWorld();
    if(company.advancing)release();
    resume();lastRead=0;engine.canvas.focus({preventScroll:true});
  }
});
let pendingBed;
engine.fpBed=(id,error)=>{pendingBed={id,error};};
function openParty(bed=0){
  if(guest){
    if(!ready||multiplayer.active||remote.active||guest.pending||guestBrowsing()||inventory||placing||
       state.follow||state.locked||state.paused)return;
    freeMouse();
    company.show(state,localPlace(state),{visitor:true,shared:true,bed});
    return;
  }
  if(!playing||paused||native||!freeForMenu()||state.recovery||company.advancing||placing||state.wizardEye)return;
  browseMenu();
  try {company.show(stateFromEngine(0),localPlace(state),{shared:!!host,bed});}
  catch(error){resume();console.error(error);notice('Could not open the party panel.');}
}
const gallery=createSaveGallery(saves,{
  start:()=>$('start').click(),
  report:message=>notice(message),
  close(loaded,prompt=false) {
    if(playing) {
      if(loaded){
        release();
        lastRead=0;
        state=hover=null;
        dialogue.targetId=null;
      }
      resume();
      engine.canvas.focus({preventScroll:true});
      if(loaded&&!prompt)notice('Game restored');
    }
  }
});
const reader=createReader(()=>guest?remote.readDone():engine._u7_fp_continue(),(opening,level)=>sound.paper(opening,level));
const tablet=inscriptionReader(()=>{
  if(guest)return remote.readDone();
  // The first correct offering cuts to the companion behind us. Wait for
  // the next clue to close before returning to the player's actual aim.
  if(plaquePose?.reading&&state.x===plaquePose.x&&state.y===plaquePose.y){
    view.restorePose(plaquePose,state);
  }
  plaquePose=null;
  engine._u7_fp_continue();
});
let atlasAfterMap=false;
const cloth=createClothMap(action=>{
  atlasAfterMap=action==='atlas'||action==='local'?action:false;
  if(guest)return remote.readDone();
  if(action==='save')saveWhenReady=true;
  if(localMenu){
    cloth.dismiss();
    return returnToWorld();
  }
  engine._u7_fp_continue();
},()=>sound.paper(true,Number($('volume').value)));
const reading=()=>reader.open||tablet.open||cloth.open;
const journal=createJournal(engine,{
  clean,snapshot:packOf,
  location:()=>state&&{x:state.x,y:state.y,z:state.z,map:state.map,dungeon:state.dungeon,ship:state.ship,
    walkingRoute:!!walker?.running,combat:state.combat,caveGuide,
    get canUseOrb(){return !engine._u7_fp_flag(4)&&!!carriedOrb();},
    etherealRing:state.etherealRing,objects:lastScene?.objects,actors:state.objects,weapon:state.weapon,
    companions:state.companions,hour:state.hour,difficulty:state.difficulty,weather:state.weather,wizardEye:state.wizardEye,vision:state.vision},
  paper:opening=>sound.paper(opening,Number($('volume').value)),
  finish(save,selection){
    if(guest)return returnToWorld();
    resume();
    canvas.focus({preventScroll:true});
    if(selection)openPack(selection.owner,selection.id);
    else if(save)quickSave();
  }
});
const caveDial=createCaveDial($('caveDial'),journal.caves);
const spans=watchSpans((x,y)=>caveTerrain(journal.caves,x,y)==='trail');
const galleryHint=watchArrowGallery(()=>canFight()&&!state.dialog&&!state.gump&&!dialogue.bark&&
  !journal.speaking&&!guardianLine&&!classic&&!skipping&&!document.hidden);
let spanCue;
let spellWords,aimedSpell=-1,castId=-1,castAt=-Infinity,stonePicker;
const grimoire=createGrimoire({
  shortcuts,
  paper:opening=>sound.paper(opening,Number($('volume').value)),
  finish(id,mark,spell,save) {
    if(guest){
      if(!guest.request(27,id,mark,spell))return false;
      engine.canvas.focus({preventScroll:true});
      return true;
    }
    if(!engine._u7_fp_finish_book(id,mark,spell)) {
      if(spell>=0)return false;
      engine._u7_fp_dismiss_book();
    }
    if(spell>=0)release();
    resume();
    refresh=1;
    engine.canvas.focus({preventScroll:true});
    if(save)saveWhenReady=true;
    return true;
  }
});
const panels=createPanels(key);
const updateCombat=createCombatHud($('hud'));
const fight=createFight({
  attack(id,heavy,force){
    const accepted=engine._u7_fp_attack(id,heavy,force,Number(input.has('KeyZ')),facing(view.yaw));
    if(accepted){lastRead=0;if(travelling())release();}
    return accepted;
  },
  guard(held,heading){
    if(!engine.u7Exited)engine._u7_fp_guard(held,heading);
    lastRead=0;
  }
});
function canFight(world=state){
  return playing&&!guest&&!finishers.active&&ready&&world?.ready&&!engine.u7Exited&&!paused&&!inventory&&!native&&!reading()&&
    !dialogue.active&&!opening&&!waiting&&!targeting&&!world.locked&&!world.recovery&&!world.ship&&!world.wizardEye&&
    !placing&&!placementPending&&!quickPending&&!jumping&&!take&&!saves.blocking&&!company.advancing;
}
let pendingFocus=null,enteringCombatUntil=0;
function requestCombat(){
  key(99);
  enteringCombatUntil=elapsed+.65;
  lastRead=0;
}
function toggleFocus(){
  if(pendingFocus){pendingFocus=null;return;}
  if(view.focused)return view.unlock();
  if(input.has('KeyZ'))return notice('Release zoom to lock on.');
  const message='Face a nearby enemy to lock on.';
  if(!state.combat){
    const id=view.challenge(state,hover);
    if(!id)return notice(message);
    // The SDL event is processed on a later tick. If the original foe
    // disappears, never redirect the camera to someone else.
    release();
    pendingFocus={id,until:elapsed+.65};
    if($('notice').textContent===message)notice('');
    // C can still be queued for SDL, or already applied between two
    // samples. A second toggle here would sheathe and lose the lock.
    if(elapsed>=enteringCombatUntil&&!stateFromEngine(0).combat)requestCombat();
    lastRead=0;
    return;
  }
  if(!view.focus(state,hover))notice(message);
  else if($('notice').textContent===message)notice('');
}
const verbs={take:1,takeAll:2,store:3,equip:4,unequip:5,drop:6,use:7,give:8,givePlayer:8,fitParty:13,takeOffline:38};
const completed={take:'Taken',takeOffline:'Taken',takeAll:'Taken all',store:'Stored',equip:'Equipped',unequip:'Unequipped',drop:'Dropped',give:'Transferred',givePlayer:'Transferred',unseal:'Seal broken'};
const errors=['','This item is no longer available.','Too heavy to carry.','No room in that container.',
  'No free compatible equipment slot.','Out of reach or blocked.','This item cannot be moved.','Nothing to take.',
  'This prism does not fit here.'];
const keyMessages=['','Unlocked','The lock did not turn.','Move closer to the lock.','Locked · No matching key',
  'Carry a lockpick in your inventory to try this lock.','Still locked','This door needs Unlock Magic'];
const jumpErrors=['','Not enough headroom.','No clear landing here.'];
const settings=['volume','speed','ambience','fov','invert','autoEat','cinematicKills','thirdCamera','resolution','difficulty','autosave','uiScale','multiplayerVoice'];
if(player){
  settings.push('displayMode');
  $('displayMode').value=window.ultimaFullscreen===false?'windowed':'fullscreen';
}
const preferences='u7.3d.controls';
let showCaveMap=true;
const finishers=playback({
  stage(light,kill){
    if(!state||state.revision!==light.revision||state.map!==light.map||!canFight(light)||
        cinematics.active||document.hidden||classic||numbers.open||intro||quake?.opening||
        travel.active||autoWalk||saves.busy||light.dead||light.hp<=0||light.dialog||
        light.gump||light.loot||light.spellbook||light.spellPending||light.jump||light.vision)return;
    return view.finisher(light,kill,(key,heavy)=>sound?.contact(key,heavy,Number($('volume').value)));
  },
  pause(on){
    if(on)releaseControls();
    engine._u7_web_pause(+on);
    $('hud').classList.toggle('finishing',on);
    window.invalidateOverlay?.();
  }
});
skipInput(window,finishers);
const steer=travelHeading(),helm=vehicleHelm();
function applyPreferences() {
  $('degrees').textContent=$('fov').value+'°';
  view?.setFov(Number($('fov').value));
  view?.setFixedCamera($('thirdCamera').value==='fixed');
  savePreferences();
}
function savePreferences(){
  const values=Object.fromEntries(settings.map(id=>[id,$(id).type==='checkbox'?$(id).checked:$(id).value]));
  try {localStorage.setItem(preferences,JSON.stringify({...values,showCaveMap}));}catch{}
}
try {
  const saved=JSON.parse(localStorage.getItem(preferences));
  showCaveMap=saved?.showCaveMap!==false;
  for(const id of settings)if(saved?.[id]!=null) {
    if($(id).type==='checkbox')$(id).checked=saved[id]===true;
    else if(!$(id).options||Array.from($(id).options).some(o=>o.value===saved[id]))$(id).value=saved[id];
  }
}catch{}
for(const id of settings)$(id).addEventListener('input',applyPreferences);
$('volume').dispatchEvent(new Event('input'));
const display=installDisplayOptions({player,view:()=>view,save:applyPreferences});
$('difficulty').onchange=()=>engine._u7_fp_difficulty(Number($('difficulty').value));

const sprintNotice='Enemies nearby · Running speed reduced';
const saveBlocked='Finish the conversation or action before saving.';
let routeDoor;
let picksBefore;
let guardianLine='',guardianTimer,silentCompanion;
function updateBark(finished=false){
  if(!dialogue.bark&&silentCompanion){
    silentCompanion.release(finished);
    silentCompanion=null;
  }
  const bark=$('bark'),notice=$('notice');
  const text=guardianLine||(dialogue.bark?correctSpelling(dialogue.barkText):'');
  const speaker=!guardianLine&&dialogue.bark&&dialogue.barkSpeaker;
  bark.textContent=speaker?speaker+' · '+text:text;
  bark.classList.toggle('guardian',!!guardianLine);
  bark.classList.toggle('companion',!!speaker);
  // Keep one copy of a repeated system acknowledgement. An actual
  // line from a speaker is independent, even if the wording matches.
  bark.hidden=!guardianLine&&dialogue.face<0&&dialogue.bark&&!!text&&
    (notice.textContent===text||!!notice.dataset.picks?.startsWith(text+' · '));
}
function clearGuardian(){
  clearTimeout(guardianTimer);
  guardianLine='';
  updateBark();
}
// Exult is already playing the voice. Share the passive subtitle area
// without taking over the camera, input or another speaker's voice player.
engine.fpGuardian=(words,ms)=>{
  const text=clean(words);
  guardianLine='The Guardian · '+correctSpelling(text);
  updateBark();
  clearTimeout(guardianTimer);
  guardianTimer=setTimeout(clearGuardian,Math.max(2900,ms?ms+200:text.length*65));
};
function clearLockFeedback(){
  if(!$('notice').hasAttribute('data-picks'))return;
  delete $('notice').dataset.picks;
  view?.lockFeedback.show(null);
}
const continueHint='Door open · P to continue the route';
function notice(message,doorId) {
  routeDoor=doorId;
  clearTimeout(noticeTimer);
  clearLockFeedback();
  $('notice').textContent=message;
  updateBark();
  noticeTimer=setTimeout(()=>{
    routeDoor=undefined;
    clearLockFeedback();
    $('notice').textContent='';
    updateBark();
  },2900);
}
function doorSwing(event){
  sound.door(event,Number($('volume').value));
  if(event.mechanism){
    const {dx,dz}=event;
    const direction=Math.abs(dx)>Math.abs(dz)?dx<0?'west':'east':dz<0?'north':'south';
    if(event.mechanism==='shutter')notice('A metal gate '+(event.rising?'rises':'lowers')+' to the '+direction);
    else notice('Stone turns to the '+direction);
    return;
  }
  if(routeDoor!=null&&event.id===routeDoor&&event.opening&&!walker.running)
    notice(continueHint,event.id);
  else if(routeDoor===event.id&&!event.opening&&$('notice').textContent===continueHint)
    notice('');
}
function showTravel(label=travelLabel){
  travelLabel=label;
  const text=vehicleRoute?.docking?label+' · L Stop':
    travel.active?'Passing time · T Normal speed · '+(autoWalk?'Q':'P')+' Stop':label+' · T Pass time';
  const bar=$('travel');
  if(bar.textContent!==text)bar.textContent=text;
  bar.hidden=false;
  $('hud').classList.add('navigating');
}
const followingRoute=()=>planning||walker?.running||!!vehicleRoute;
const travelling=()=>autoWalk||followingRoute();
function release() {
  travel.stop();
  menuRoute=null;
  journey++;planning=false;routeStep=null;greeting=null;
  vehicleRoute=talkOnArrival=null;
  walker?.stop();
  if(journal?.caves.waypoint?.instruction)journal.caves.retrace(null);
  $('hud').classList.remove('navigating');
  autoWalk=false;
  steer(null);
  helm.reset();
  $('travel').hidden=true;
  releaseControls();
}
// Browsing a panel stops engine movement, including during the brief
// simulation ticks used for inventory transfers. The next world frame
// checks the live route again before issuing a fresh movement command.
function releaseControls(){
  waypointTurn=null;
  confirmSpell=null;
  pendingFocus=null;
  view?.unlock();
  fight.cancel();
  input.clear();
  mouseWalk=null;
  stopMovement();
}
function stopMovement(){
  if(guest)guest.drive(performance.now(),-1,false);
  else if(playing&&!engine.u7Exited)engine._u7_fp_move(0,0,0,0);
  lastMovement='';
}
function pointCamera(heading,dt,focus){
  const {range=0,npc,winch,keeper,height,item}=focus??{};
  const d=heading-view.yaw;
  const instant=!!focus;
  const step=instant?Math.atan2(sin(d),cos(d)):travelTurn(d,dt,{fast:travel.active&&!state.ship});
  view.faceRoute(step,dt,instant,range,state,npc,winch,keeper,height,item);
}
function focusExhibit(dest){
  const exhibit=dest?.focus??workshopFocus(dest,lastScene.objects)??prisonFocus(dest,lastScene.objects,state)??exhibitFocus(dest,lastScene.objects)??forestFocus(dest,lastScene.objects)??formulaFocus(dest,lastScene.objects)??skaraFocus(dest,lastScene.objects);
  if(!exhibit)return false;
  const dx=exhibit.x-state.x,dz=exhibit.y-state.y;
  pointCamera(Math.atan2(dx,-dz),0,{range:Math.hypot(dx,dz),height:exhibit.height,item:exhibit.id});
  return true;
}
function questTool(shape){
  const pack=packOf();
  return possessions(pack.items).find(({item})=>item.shape===shape)?.item??pack.shared?.find(item=>item.shape===shape);
}
const carriedOrb=()=>questTool(785);
const carriedWhistle=()=>findQuestItem(693,packOf)?.item;
const carriedSmoke=()=>possessions(packOf()?.items||[]).find(({item})=>item.shape===769)?.item;
const heardMessage=()=>!!engine._u7_fp_flag(0x134);
const orbAim=()=>orbBearing(view.groundTarget(state),heardMessage());
const orbCompass=createOrbCompass($('orbCompass'),aimOrb,turnOrb);
let pickedOrb=null,lastTurn=-Infinity;
function markGate(dest){
  if(!canNavigate(state))return;
  if(state.dungeon&&!dest&&journal.caveTurn?.orb)
    return orbRoute(placeAt(state),journal.caveTurn.orb,heardMessage());
  if(state.dungeon&&(dest||!journal.shrine))return;
  if(dest&&journal.carpet.detour){
    const gate=forestCarpetGate(placeAt(state),state,journal.carpet.detour);
    if(gate)return gate;
  }
  const there=dest?placeAt(dest.toward??dest):journal.shrine?'Shrine of Spirituality':null;
  return orbRoute(placeAt(state),there,heardMessage(),dest?journal.contact:undefined);
}
function carpetCrossing(){
  if(!journal.carpet.detour||state.ship||state.map||state.dungeon)return;
  const gate=markGate(journal.carpet.detour);
  if(gate?.via&&!engine._u7_fp_flag(4)&&engine._u7_fp_party_has(785,-1,-1))
    return 'O for Orb · P to aim for '+gate.name+' · E to open the gate';
}
function aimOrb(index){
  if(!targeting||!usingOrb||!Number.isInteger(index)||index<0||index>7)return;
  // Turn the actual camera. A wall can still block the new ground ray.
  // Don't submit the previous tile if E arrives before the next render.
  pickedOrb=index;
  const spot=gateSpot(index,state,engine._u7_fp_footing);
  const delta=(spot?Math.atan2(spot.dx,-spot.dy):index*PI/4)-view.yaw;
  const down=spot?Math.atan2(1.72,Math.hypot(spot.dx,spot.dy)):.46;
  view.look(Math.atan2(sin(delta),cos(delta)),view.pitch+down);
}
function turnOrb(event){
  if(!targeting||!usingOrb||!event.deltaY||event.ctrlKey||event.metaKey)return;
  event.preventDefault();
  if(elapsed-lastTurn<.12)return;
  lastTurn=elapsed;
  aimOrb(stepOrb(orbAim(),view.yaw,event.deltaY));
}
// The journal refreshes several times a second. A working NPC can be
// across the room by then. Follow the latest visible position on foot.
function destination(){
  if(state.dungeon)return caveDestination(state,journal.caves.waypoint,journal.caves);
  if(!canNavigate(state))return;
  const rug=journal.carpet.detour;
  // A follower or seat can occupy the centre of the rug. Reaching
  // any of its boarding panels is enough, even on a corner tile.
  if(rug&&lastScene&&Math.max(Math.abs(state.x-rug.x),Math.abs(state.y-rug.y))<=6&&
      boardingTile(state,lastScene.objects))return {...rug,x:state.x,y:state.y};
  const mark=rug??atlas.destination;
  const approach=journal.doorApproach;
  if(approach&&!state.ship&&mark?.name===approach.name&&mark.x===approach.x&&mark.y===approach.y)return approach;
  // Approach along the four open lanes. Face into the passage even
  // when the path's last step was diagonal across the hillside.
  if((mark?.name==='Retreat Cave'||mark?.name==='Ambrosia Caverns')&&!state.ship)return {...mark,range:0,turn:0};
  const entrance=storeEntrance(mark,lastScene?.objects)??gamingDoor(mark,lastScene?.objects);
  if(entrance&&!state.dungeon&&!state.map&&!state.ship)return entrance;
  if(mark&&journal.castleRoute&&!state.ship){
    const stop={...mark,passage:true};
    if(mark.name==='Weston’s cell'||mark.name==='West passage')stop.range=1;
    if(mark.name==='Castle prison stairs')stop.z=mark.y===1216?0:5;
    if(mark.name==='Royal storeroom'||mark.name.endsWith(' battlement')||mark.name==='Castle spellbook')stop.z=5;
    if(mark.name==='King’s study')stop.z=0;
    return stop;
  }
  const exit=castleExit(state,mark);
  if(exit)return exit;
  const ferry=ferryRoute(state,mark,lastScene?.objects);
  if(ferry)return ferry;
  // The approach to Mordra's house resolves to a particular shelf only
  // when the engine has loaded the bottles. Keep walking through that change.
  if(mark&&journal.formulaRoute&&!journal.contact&&!state.ship)
    return {...mark,passage:true,range:mark.name==='Caine’s apparatus'?0:2};
  if(mark&&!state.ship&&!journal.contact&&mark.x<=345){
    const focus=skaraFocus(mark,lastScene?.objects);
    if(focus)return isBedside(mark)?{...mark,focus,z:0,range:0}:{...mark,focus,range:2};
  }
  if(!mark||state.ship||!journal.contact)return mark;
  const person=state.objects.find(o=>isContact(o,journal.contact));
  return person?{...mark,x:person.x,y:person.y,z:person.z}:mark;
}
function noRoute(dest){
  if(state.dungeon)return 'No safe route on this map · Choose a connected passage';
  const place=placeAt(dest);
  if(place==='Skara Brae'&&dest.x<448&&state.x>=496&&state.x<=592&&state.y>=1560&&state.y<=1680)
    return 'Cross the Misty Channel by ferry · Speak to the Ferryman with Seance';
  const gate=markGate(dest);
  if(gate&&!engine._u7_fp_flag(4)&&carriedOrb())
    return 'No walking route · O for Orb · Aim '+gate.bearing+' for '+gate.name;
  if(place!==placeAt(state)&&['Terfin','Spektran','Serpent’s Hold','New Magincia','Jhelom','Moonglow','Meditation Retreat','Buccaneer’s Den'].includes(place))
    return !journal.carpet.detour&&journal.carpet.location?'No walking route · M to find your flying carpet':'No walking route · Try a ship or flying carpet';
  return 'No walking route found · Try a closer waypoint';
}
function disembark(){
  release();
  // A cruising ship may have taken one more step since the last frame.
  const live=stateFromEngine(0);
  lastRead=0;
  vehicleRoute=dockingRoute(live,lastScene,elapsed,engine._u7_fp_footing,engine._u7_fp_use);
  if(!vehicleRoute)return notice(nearPier(live,lastScene)?'No clear berth · Try another side of the pier':
    'No clear landing · Move closer to shore or try farther along the coast');
  notice('');
  manualLook=0;
  showTravel(vehicleRoute.label);
}
async function followRoute(findGround=false,speakTo=null,continuation=null){
  if(followingRoute()){release();return;}
  if(!state?.ready||state.locked||state.boarding||state.wizardEye||paused||native||jumping||
    dialogue.active||placing||waiting||opening||targeting)return;
  if(state.map)return notice('Return to the surface to follow a route.');
  if(state.ship?.pilot>0)return notice('The pilot sets the course. Press F6 to ask for control.');
  if(state.ship?.cart)return notice('Use WASD to drive the cart or Q to cruise.');
  if(findGround!==true&&!canNavigate(state))return notice(sextantHint);
  // Following the next bend is still the same trip, even if combat
  // started without a hit. Only a new route requires leaving combat.
  if(state.combat&&!continuation)return notice('Leave combat to follow a route.');
  const resumeFast=continuation&&travel.active;
  // An immediate P after a jump or a crossing must plan from this side,
  // even when the regular journal refresh is still a few frames away.
  if(state.dungeon&&!destination())journal.update(performance.now(),state,true);
  if(!destination()&&(inBeeCave(state)&&journal.leavingBeeCave||state.dungeon&&journal.leavingMine||
      inDeceit(state)&&journal.leavingDeceit||inRetreatCave(state)&&journal.leavingRetreat||
      state.dungeon&&inAmbrosia(state)&&journal.leavingAmbrosia)){
    journal.caves.retrace(state);
    if(!destination()&&!journal.caveTurn)
      return notice('No connected trail to the entrance · J for cave map');
  }
  if(!findGround&&!speakTo&&!state.dungeon&&!state.ship){
    journal.update(performance.now(),state,true);
    journal.routeToCarpet(state);
  }
  const dest=findGround===true?null:destination()??(state.dungeon?journal.caveLeg:null);
  if(state.dungeon&&!state.ship&&(!dest||dest.crossing&&state.x===dest.x&&state.y===dest.y)){
    // A saved trail and a fresh quest direction use the same crossing.
    // Release the temporary trail marker before stepping through it.
    const turn=dest??journal.caveTurn;
    const sprint=['ShiftLeft','ShiftRight'].find(code=>input.has(code));
    release();
    // The walk may have revealed a quest turn or connected a saved
    // trail. Only ask for a direction if the fresh journal has neither.
    if(continuation?.fork&&!turn)return notice(continuation.message);
    if(continuation?.crossed&&!turn)return notice('No onward route · J for cave map');
    if(turn?.pause){
      if(turn.focus)focusExhibit(turn);
      else if(turn.face!=null)pointCamera(turn.face,0,{range:0});
      return notice(turn.pause);
    }
    if(!walker.explore(state,view.yaw,elapsed,turn))return notice('No clear passage ahead · J for cave map');
    if(sprint)input.add(sprint);
    if(resumeFast)travel.start(state);
    manualLook=0;
    showTravel(turn?'Following quest · P to stop':'Following passage · P to stop');
    return;
  }
  if(!dest&&!findGround&&!state.ship&&journal.shrine&&atSpirituality(state)){
    const cell=lastScene?.objects.find(timeBarrier);
    if(cell){
      // The glowing cylinder is centred one tile west and north of
      // the native anchor. Aim above the party on the entrance steps.
      const dx=cell.x-1-state.x,dz=cell.y-1-state.y;
      release();
      pointCamera(Math.atan2(dx,-dz),0,{range:Math.hypot(dx,dz),height:3.54,item:cell.id});
      return;
    }
  }
  if(!dest&&findGround!==true)return notice(journal.routePause??'Choose a destination with M or track a quest with N.');
  if(routeDoor!=null)notice('');
  if(!state.ship&&!(dest?.focus?.id&&journal.routeQuest)&&walker.arrived(state,dest)&&(state.dungeon||!journal.contact||dest.channel)){
    // The next quest pin can already be in reach. Clear the last leg's
    // movement even when no new path needs to be planned.
    release();
    if(dest.instruction||dest.turn!=null){
      pointCamera(dest.turn,0,{range:0});
      if(dest.instruction)notice(dest.instruction);
      return;
    }
    const keeper=keeperTarget(dest);
    const target=keeper??studyTarget(dest);
    if(!focusExhibit(dest)&&target){
      const dx=target.x-state.x,dz=target.y-state.y;
      pointCamera(Math.atan2(dx,-dz),0,{range:Math.hypot(dx,dz),keeper});
    }
    return notice('Arrived · '+dest.name);
  }
  const running=input.has('ShiftLeft')?'ShiftLeft':input.has('ShiftRight')?'ShiftRight':null;
  release();
  if(running)input.add(running);
  if(state.ship?.carpet){
    vehicleRoute=carpetRoute(state,dest,engine._u7_fp_landing,elapsed);
    manualLook=0;
    showTravel(dest?'Flying to destination':'Finding clear ground');
    return;
  }
  if(state.ship){
    const id=journey;
    planning=true;
    showTravel('Charting course…');
    const sail=await planSailing(state,dest).catch(()=>null);
    if(id!==journey)return;
    planning=false;
    if(!sail?.path){release();return notice(sail?.message||'No sailing route found');}
    vehicleRoute=sail;
    manualLook=0;
    showTravel('Sailing to destination · P to stop');
    return;
  }
  const connection=dest&&markGate(dest);
  if(connection?.via&&!engine._u7_fp_flag(4)&&carriedOrb()){
    notice('Cross to '+connection.name+' · O for Orb, P to aim, E to open the gate');
    return;
  }
  const id=journey;
  if(speakTo&&Math.abs(speakTo)===journal.contact)talkOnArrival=speakTo;
  planning=true;
  if(resumeFast)travel.start(state);
  showTravel('Finding a route…');
  if(dest.instruction)journal.caves.followLeg(dest);
  const line=await walker.plan(state,dest).catch(()=>null);
  if(id!==journey)return;
  planning=false;
  if(!line||!walker.begin(state,destination(),elapsed,journal.routeQuest)){
    release();notice(noRoute(dest));
    return;
  }
  manualLook=0;
  showTravel(!state.dungeon&&journal.contact&&!dest.channel?arrivalPrompt():'Following route · P to stop');
}
function menuCursor() {
  openingItem=false;
  freeMouse();
}
function freeMouse() {
  release();
  mouse.suspend();
}
function routeSelection(){
  return JSON.stringify([journal.tracking,atlas.manual,journal.caves.waypoint,journal.carpet.detour]);
}
function beginBrowsing(){
  openingItem=false;
  menuRoute=travelling()?routeSelection():null;
  releaseControls();
  mouse.suspend();
}
function endBrowsing(){
  if(menuRoute&&menuRoute!==routeSelection())release();
  menuRoute=null;
}
function pauseForMenu(){
  beginBrowsing();
  if(playing){engine._u7_web_pause(1);paused=true;}
}
function browseMenu(){
  if(!host)return pauseForMenu();
  beginBrowsing();
  paused=localMenu=true;
}
function interruptBrowsing(){
  if(!localMenu)return;
  if(crewPicker)return crewPicker.close();
  if(gatePicker)return gatePicker.close();
  if(inventory)return closePack();
  if(company.open)return company.close();
  if(cloth.open)cloth.dismiss();
  if($('atlas').open)$('atlas').close();
  journal.interrupt();
  resume();
}
function yieldToPrompt(){
  gallery.yieldToPrompt();
  interruptBrowsing();
}
function snapshot() {
  const {day,hour,minute}=state,location=localPlace(state);
  const pack=JSON.parse(engine.ccall('u7_fp_pack','string',['number'],[0]));
  return {...cinematics.capture(view.preview()),day,hour,minute,location,name:location+' · Day '+(day+1),
    level:pack.level,party:pack.party.map(p=>p.name),shortcuts:shortcuts.snapshot()};
}
function freeForMenu(){
  return !guest&&state?.ready&&!state.locked&&!state.loot&&!state.boarding&&!carpetUse&&!opening&&!dialogue.active&&!company.advancing&&
    !waiting&&!jumping&&!placementPending&&!quickPending&&!take&&!inventoryAction&&!targeting&&!saves.blocking&&
    (!state.recovery||state.recovery==='down');
}
function canLoad(){return freeForMenu()&&!engine._u7_fp_talking?.(-1);}
function canSave(){return canLoad()&&!state.recovery;}
function openSaves() {
  if(saves.capturing){openAfterCheckpoint=true;return;}
  if(gallery.visible||saves.busy)return;
  if(!playing){gallery.open();return;}
  if(engine._u7_fp_talking?.(-1))return notice('Finish all conversations before loading a game.');
  if(!canLoad())return notice('Finish the current action before opening saved games.');
  if(state.recovery&&!saves.entries().length)return;
  cancelPlacement();pauseForMenu();
  try {gallery.open(state.recovery?{}:snapshot(),!!state.recovery);}
  catch(error){resume();console.error(error);notice('Could not open saved games.');}
}
async function quickSave(){
  if(state?.recovery||state?.dead||state?.hp<=0)return;
  if(engine._u7_fp_talking?.(-1))return notice('Finish all conversations before saving.');
  if(saves.busy&&!saves.capturing)return;
  // An earlier confirmation may still be visible on a second F5.
  // Only report success once this write has reached browser storage.
  notice('Saving…');
  if(saves.capturing){saveWhenReady=true;return;}
  releaseControls();
  engine._u7_web_pause(1);paused=true;
  try {
    await saves.request(-1,false,'Quicksave',snapshot());
    notice('Game saved');
  } catch(error){notice(error.message||'Saving game failed!');}
  finally{resume();}
}
function automaticSave(){
  // Run after drawing, while the WebGL buffer still contains this frame.
  // Avoid building inventory thumbnails or redrawing the scene to save.
  if(lastCheckpointSample===state)return;
  lastCheckpointSample=state;
  const free=canSave()&&!saves.busy&&!document.hidden&&!native&&!placing&&!autoWalk&&!planning&&!walker.running&&
    !vehicleRoute&&!fight.busy&&!tryingLock&&!usingOrb&&!usingWand&&!saveWhenReady&&!openAfterCheckpoint;
  const reason=checkpoints.observe(state,region,elapsed,Number($('autosave').value),free);
  if(!reason||!engine._u7_fp_checkpoint_safe())return;
  const captured=state,location=region,time=elapsed;
  const {day,hour,minute,companions}=captured;
  checkpointStatus('writing');
  saves.checkpoint({...cinematics.capture(view.preview(true)),location,reason,day,hour,minute,level:captured.level,
    party:companions.map(p=>p.name),shortcuts:shortcuts.snapshot()}).then(()=>{
    checkpoints.committed(captured,location,time);
    checkpointStatus('done');
  },error=>{
    if(error.interrupted){$('checkpoint').hidden=true;return;}
    checkpoints.failed(elapsed);
    checkpointStatus('error');
    console.warn('Automatic save failed',error);
  });
}
$('loadGame').onclick=openSaves;
const adventure=$('adventure'),newCharacter=adventure.querySelector('form');
const showAppearance=characterPreview(adventure);
if(window.ultimaLocalSpeech){
  const host=window.chrome.webview;
  window.ultimaSpokenName=spokenNameClient(message=>{
    if(/^spoken\|\d+\|(download|generate|remove)\|/.test(message)&&!navigator.userActivation.isActive)
      throw Error('Select the voice action to confirm.');
    host.postMessage(message);
  },
    receive=>host.addEventListener('message',({data})=>receive(data)));
}
const showSpokenName=spokenNameUI(adventure);
let pickCharacter;
function openCharacter(pick){
  pickCharacter=pick;
  newCharacter.querySelector('[type=submit]').textContent=pick?'Select':'Begin';
  newCharacter.querySelector('p').textContent=engine.FS.analyzePath('/first-person/blackgate/gamedat/saveinfo.dat').exists?
    'Start again in Trinsic. Your last saved game will be kept as “Previous adventure” in a separate slot.':
    'Begin in Trinsic. Your existing save slots will stay available.';
  adventure.showModal();
  showAppearance();
  showSpokenName();
  $('avatarName').select();
}
$('newGame').onclick=()=>openCharacter();
$('cancelAdventure').onclick=()=>adventure.close();
newCharacter.onsubmit=async event=>{
  event.preventDefault();
  if(saves.busy||playing)return;
  const name=$('avatarName').value.trim();
  if(!name){$('avatarName').focus();return;}
  if(pickCharacter){
    const select=pickCharacter;
    pickCharacter=null;
    adventure.close();
    select({name,female:newCharacter.elements.appearance.value==='female',portrait:newCharacter.elements.portrait.value});
    return;
  }
  engine.fpName=name;
  engine.fpFemale=newCharacter.elements.appearance.value==='female';
  try {
    const result=saves.restart(newCharacter.elements.portrait.value);
    if(saves.busy){adventure.close();$('start').click();}
    await result;
  } catch(error){
    if(playing)notice(error.message);
    else newCharacter.querySelector('p').textContent=error.message;
  }
};
function savesFromHelp(){
  $('help').addEventListener('close',openSaves,{once:true});
  $('help').close();
}
$('manageSaves').onclick=savesFromHelp;
const guides=$('help').querySelectorAll('.guide-tabs button');
for(const button of guides)button.onclick=()=>{
  for(const item of guides){
    const panel=$(item.getAttribute('aria-controls'));
    panel.hidden=item!==button;
    item.setAttribute('aria-pressed',String(item===button));
    if(!panel.hidden)panel.scrollTop=0;
  }
};
$('help').querySelector('header button').onclick=()=>$('help').close();
function help() {
  if(guest)return multiplayer.open();
  if(jumping)return;
  if($('help').open){$('help').close();return;}
  cancelPlacement();
  stopAdvance();
  pauseForMenu();
  $('manageSaves').hidden=!playing||!canLoad();
  $('help').showModal();
  $('help').querySelector('.control-page').scrollTop=0;
}
function returnToWorld(){
  if(document.querySelector('dialog[open]'))return;
  if(paused&&!guest)resume();
  if(playing)engine.canvas.focus({preventScroll:true});
}
function sendMultiplayer(command){
  if(typeof window.ultimaMultiplayer==='function')window.ultimaMultiplayer(command);
  else player.postMessage('multiplayer|'+JSON.stringify(command));
}
let startingHost=false;
async function enterHostedAdventure(choice){
  if(!host||playing||returning||multiplayer.active||startingHost)return;
  const session=host;
  startingHost=true;
  try{
    await startHostedAdventure(choice,engine,saves,()=>$('start').click());
  }catch(error){
    // A failed startup load can leave Exult running the previous world.
    // Disconnect before any frame of it can go to the invited players.
    if(host===session){
      host.close();
      host=null;
      multiplayer.failStart(error.message||'Could not open the selected adventure.');
    }
  }finally{startingHost=false;}
}
const multiplayer=multiplayerMenu({
  send:sendMultiplayer,playing:()=>playing,available:!!window.ultimaMultiplayer,
  adventures:{
    canContinue:()=>engine.resume,canLoad:()=>!$('loadGame').hidden,
    continueProgress:()=>saves.continueProgress(),
    newCharacter:openCharacter,pickSave:select=>gallery.pick(select)
  },
  onOpen:()=>{if(guest)freeMouse();},
  onTravel:()=>openPlayerTravel(),
  hasVehicles:()=>state?.vehicles?.some(v=>v.parked),
  onClose:choice=>{
    // Direct IP can dismiss the dialog inside the first room event,
    // before receiveMultiplayer has installed the host and roster.
    if(choice)queueMicrotask(()=>enterHostedAdventure(choice));
    else returnToWorld();
  },
  onRegroup:()=>guestAction(3)
});
// A passerby keeps the world camera, controls and their own dialogue channel.
// Project only after view.render has positioned the people for this frame.
let overheard;
function stopOverhearing(){
  overheard?.clear();
  sound?.overhear?.();
}
function hearNearby(lines){
  if(!ready||returning||document.hidden||paused||native||classic||inventory||multiplayer.active||
      state.paused||state.follow||state.waitHours||dialogue.active||guardianLine||dialogue.bark||
      (guest?remote.active||guestBrowsing():waiting||intro||cinematics.active||inConversation()))
    return stopOverhearing();
  if(lines?.length)overheard??=createOverheardCaptions({document,view});
  overheard?.update(state,lines??[],elapsed);
  sound.overhear?.(state,lines??[],view.heading);
}
function leaveGuest(message){
  if(returning)return;
  returning=true;
  stopOverhearing();
  remote.close();
  dialogue.voice?.stop();
  mouse.stop();
  sound?.update(null);
  if($('multiplayer').open)$('multiplayer').close();
  if(message){
    $('status').textContent=message;
    notice(message);
    window.invalidateOverlay?.();
    setTimeout(()=>location.reload(),2400);
  }else location.reload();
}
function receiveMultiplayer(event){
  if(returning)return;
  if(event.type==='input')return host?.input(event.slot,event.data,performance.now());
  if(event.type==='state'){
    try{guest?.receive(event.data);}
    catch{
      sendMultiplayer({type:'leave'});
      leaveGuest('Cannot read the host’s world. Check that both players have the same mod version.');
    }
    return;
  }
  if(event.type==='closed'){
    if(guest)return leaveGuest(event.message);
    stopOverhearing();
    gatePicker?.close();
    crewPicker?.close();
    lastCrewResult=crewSerial=0;
    partyTransfer=null;
    crewChange='';
    atlas?.setPlayers([]);
    host?.close();
    host=null;
  }
  if(multiplayer.receive(event)===false)return;
  if((event.type==='warning'||event.type==='relayStatus')&&playing&&event.message)notice(event.message);
  if(event.type!=='room')return;
  if(event.slot===0){
    host??=worldHost(engine,sendMultiplayer,remote,()=>{refresh=1;},journal);
    host.roster(event.players);
  }else guest??=worldGuest(event.slot,sendMultiplayer);
  if(guest&&!playing&&!multiplayer.active)$('start').click();
}
if(typeof window.ultimaMultiplayer==='function')window.onMultiplayer=receiveMultiplayer;
else if(window.ultimaMultiplayer)player.addEventListener('message',({data})=>{
  if(data?.multiplayer)receiveMultiplayer(data.multiplayer);
});
// Resume before the one-shot Save or Follow listener in either renderer.
$('help').addEventListener('close',returnToWorld);
$('atlas').addEventListener('close',returnToWorld);
const guestBrowsing=()=>guest&&(crewPicker||gatePicker||company.open||grimoire.open||$('atlas').open||$('journal').open);

function companionsOnMap(live){
  return guest?live.players:host?.locations(live)??[];
}
const reachablePlayer=p=>!p.aboard||p.vehicle;
const vehiclePart=o=>o?.shape===251||o?.shape===840||o?.shape===796&&[28,29].includes(o.quality);
const sharedVehicles=live=>(guest?live.vehicles:host?.vehicles(live))??[];
const hasGateTarget=live=>companionsOnMap(live).some(reachablePlayer)||sharedVehicles(live).some(v=>v.parked);
const crewVerbs={pilot:30,board:31,request:32,give:33,leave:34,stop:35};
// Match a player by both slot and actor. Someone else can reuse a slot
// while the menu is open or while the request is travelling.
function submitCrew(verb,id,player){
  const args=[verb,id,player?.slot??-1,player?.id??0];
  if(guest)return guest.request(...args);
  if(!host)return false;
  release();
  crewSerial=Math.max(crewSerial,lastCrewResult)+1;
  return engine._u7_fp_crew(crewSerial,...args);
}
function transferCompanion(companion,player){
  if(!host&&!guest)return notice('Multiplayer has ended.');
  if(submitCrew(transferVerb,companion.id,player)){
    partyTransfer={serial:guest?0:crewSerial,companion:companion.name,player:player.name};
  }else notice('Finish your current action first.');
}
function transferFeedback(result){
  const request=partyTransfer;
  partyTransfer=null;
  if(result===1){
    refresh=1;
    if(request)notice(request.companion+' is now following '+request.player+'.');
  }else if(result===-4)notice('Bring both players and the companion within eight tiles on the same floor.');
  else if(result===-1)notice('That player or companion is no longer available.');
  else notice('Finish your current action and make sure everyone is on foot.');
}
function crewFeedback(result){
  if(result===1){refresh=1;return;}
  notice(({
    1:'That vehicle or rider is no longer available.',
    3:'No safe spot available.',
    4:'Move closer to the vehicle.',
    6:'Someone in the party needs the matching deed or title.',
    7:'Check for a blocked gangplank or an unsafe landing.',
    8:'Only the pilot can stop or pass control. Use F6 to see the crew.',
    9:'Another passenger has already asked to pilot.'
  })[-result]||'Cannot do that right now.');
}
function travelToPlayer(slot,id){
  if(guest){
    if(!guest.request(29,id,slot))notice(gateError(-2));
  }else if(host){
    release();
    const result=host.travel(slot,id,state);
    if(result!==1)notice(gateError(result));
  }
}
function travelToVehicle({id}){
  if(guest){
    if(!guest.request(36,id))notice(gateError(-2,true));
  }else if(host){
    release();
    const result=host.travelVehicle(id,state);
    if(result!==1)notice(gateError(result,true));
  }
}
function crewAction(action,v,member){
  if(action==='gate')return travelToPlayer(member.slot,member.id);
  if(!submitCrew(crewVerbs[action],v.id,member))crewFeedback(-2);
}
function openCrew(){
  if(!playing||!ready||!state?.ready||paused||inventory||waiting||native||placing||
     state.paused||state.locked||state.vision||state.wizardEye||state.follow||state.recovery||
     guest?.pending||remote.active||returning||multiplayer.active||document.querySelector('dialog[open]'))return;
  if(guest)freeMouse();
  else browseMenu();
  const finish=()=>{crewPicker=null;returnToWorld();};
  try{
    crewPicker=crewPanel({vehicles:sharedVehicles(state).filter(v=>!v.parked),slot:guest?.slot??0,action:crewAction,finish});
  }catch(error){finish();console.error(error);notice('Could not open the crew list.');}
}
function openPlayerTravel(aim,selectedVehicle){
  if(!playing||!ready||!state?.ready||gatePicker||paused||inventory||waiting||native||placing||
     state.locked||state.paused||state.recovery||state.vision||state.wizardEye||
     guest?.pending||remote.active||returning||multiplayer.active||document.querySelector('dialog[open]'))return;
  if(state.follow||state.ship)return notice('You need to be on foot to open a moongate.');
  const players=companionsOnMap(state).filter(reachablePlayer);
  const vehicles=sharedVehicles(state).filter(v=>v.parked);
  if(!players.length&&!vehicles.length)return notice('No player or empty vehicle is available right now.');
  // Player gates are available to every traveller, even when somebody
  // else carries the one campaign Orb. Preserve its usual compass too.
  if(host&&!aim&&!state.combat){
    const orb=carriedOrb();
    if(orb)aim=()=>useOrb(orb);
  }
  if(guest)freeMouse();
  else browseMenu();
  const finish=()=>{gatePicker=null;returnToWorld();};
  try{
    gatePicker=playerGate({players,vehicles,atlas,aim,finish,travel:travelToPlayer,
      selectedVehicle,travelVehicle:travelToVehicle});
  }catch(error){finish();console.error(error);notice('Could not open the Orb of the Moons.');}
}
function useOrb(orb){
  if(state.ship)return notice(state.ship.carpet?'Land before using the Orb.':'Furl the sails before using the Orb.');
  if(state.combat)return notice('Leave combat to use the Orb shortcut.');
  if(!orb)return notice('You are not carrying the Orb of the Moons.');
  release();
  return packAction('use',orb.id,-1,orb);
}
function updatePlayers(live){
  const players=companionsOnMap(live);
  const vehicles=sharedVehicles(live),slot=guest?.slot??0;
  const parked=vehicles.filter(v=>v.parked);
  const available=!live.ship&&!live.follow&&(parked.length||players.some(reachablePlayer));
  atlas.setPlayers(players,available?openPlayerTravel:null,vehicles,slot,openCrew);
  crewPicker?.update(vehicles.filter(v=>!v.parked));
  gatePicker?.update(available?players.filter(reachablePlayer):[],available?parked:[]);
  const own=vehicles.find(v=>v.crew.some(p=>p.slot===slot));
  const next=own?[own.id,own.pilot,own.request].join():'';
  if(next!==crewChange){
    crewChange=next;
    if(own){
      const requester=own.crew.find(p=>p.slot===own.request);
      if(own.pilot===slot)notice(requester?requester.name+' wants to pilot · F6 to hand over':'You are piloting · WASD to steer · F6 for crew');
      else notice(requester?.slot===slot?'Pilot request sent':'Riding with '+(own.crew.find(p=>p.slot===own.pilot)?.name??'the pilot')+' · F6 for crew');
    }
    helm.reset();
    refresh=1;
  }
  if(live.crewSerial&&live.crewSerial!==lastCrewResult){
    lastCrewResult=live.crewSerial;
    if(partyTransfer?.serial===lastCrewResult)transferFeedback(live.crewResult);
    else crewFeedback(live.crewResult);
  }
  const gate=live.moongates?.find(g=>g.slot===(guest?.slot??0));
  if(!gate){lastGate=null;return;}
  if(lastGate?.serial===gate.serial&&lastGate.phase===gate.phase)return;
  lastGate=gate;
  if(gate.phase<0)return notice(gateError(gate.phase,!!gate.vehicle));
  const target=players.find(p=>p.slot===gate.target);
  if(gate.phase===1)notice('Opening a moongate'+(target?' to '+target.name:'')+'…');
  if(gate.phase===2){
    refresh=1;
    if(gate.vehicle)return notice('You’re aboard and piloting · WASD to steer · F6 for crew');
    notice(target?(target.vehicle?'Aboard with ':'Arrived near ')+target.name:'You stepped through the moongate.');
  }
}
function openGuestPages(panel,nearby){
  if(!ready||returning||multiplayer.active||remote.active||guest.pending||inventory||placing||
     document.querySelector('dialog[open]'))return;
  freeMouse();
  try{
    if(panel==='atlas')atlas.open(state,view.yaw,nearby);
    else journal.open(state);
  }catch(error){
    $(panel).close();returnToWorld();
    console.error(error);notice('Unable to open the '+panel+'.');
  }
}
function openAtlas(nearby=false) {
  if(guest)return openGuestPages('atlas',nearby);
  if(paused||native||!state?.ready||state.locked||state.recovery||waiting||opening||jumping)return;
  cancelPlacement();
  browseMenu();
  try {
    atlas.open(state,view.yaw,nearby);
  } catch(error){$('atlas').close();resume();console.error(error);notice('The world atlas could not be opened.');}
}
$('mapKey').onclick=()=>openAtlas();
$('localKey').onclick=()=>openAtlas(true);
function openJournal(){
  if(guest)return openGuestPages('journal');
  if(paused||native||!freeForMenu()||state.recovery)return;
  cancelPlacement();browseMenu();
  try{journal.open(state);}
  catch(error){
    $('journal').close();resume();
    console.error(error);notice('Unable to open your journal.');
  }
}
$('journalKey').onclick=openJournal;
document.querySelectorAll('[data-help]').forEach(button=>button.onclick=help);
function setNative(next) {
  if(native===next)return;
  if(next){
    cinematics.cancel();
    openingLines.clear();
    if(classic||!sound?.voice?.departure)sound?.voice?.stop();
    stopQuake();
  }
  if(next)stopAdvance(true);
  native=next;
  if(next)menuCursor();else freeMouse();
  $('native').classList.toggle('open',native);
  $('hud').hidden=native;
  engine.canvas.focus({preventScroll:true});
  if(!native){refresh=1;if(!player)notice('Drag to look · Click for mouse look');}
}
function toggleClassic() {
  if(!state?.ready)return;
  if(engine._u7_fp_talking?.(-1))return notice('Finish all conversations before changing modes.');
  if(native&&(state.gump||waiting)&&!classic) {
    if(state.gump||!dialogue.active)key(27);
    return;
  }
  classic=!native;
  engine._u7_fp_classic(Number(classic));
  setNative(classic);
  if(!classic&&dialogue.active)showChoices();
}
$('back3d').onclick=toggleClassic;

// Timed lines run on Exult's clock. Dialogue pages wait for exactly one
// input. Only advance a page if it is still the same wait with no answers.
function stopAdvance(finished=false) {
  if(finished&&opening)arriving=true;
  clearTimeout(advanceTimer);
  travel.opening=skipping=false;
  if(finished)opening=false;
  $('skip').hidden=!opening;
  $('skip').textContent='Skip to choice »';
  $('hud').classList.remove('skipping');
}
function continuePage() {
  if(guest)return remote.advance();
  if(dialogue.active&&!dialogue.choosing&&!native&&!paused)answer(0);
}
function advanceOpening(all=false) {
  if(!opening||paused||native||skipping||engine.fpAnswers.length)return;
  if(quake?.opening)stopQuake();
  if(all||!dialogue.active){
    dialogue.voice?.stop();
    clearTimeout(barkTimer);
    dialogue.bark=false;
    updateBark();
  }
  if(all) {
    openingLines.clear();
    skipping=true;
    $('skip').textContent='Stop fast-forward';
    $('hud').classList.add('skipping');
    $('place').hidden=true;
  }
  if(dialogue.active)continuePage();
  else {
    // Drain lines already delivered by Exult before advancing its clock.
    // Otherwise the first conversation can cut off the queued speakers.
    if(!all&&openingLines.advance())return;
    travel.opening=true;
  }
  clearTimeout(advanceTimer);
  // Cold shader compilation can take longer than the timed opening.
  // A choice, a manual stop or the end of the script still stops instantly.
  advanceTimer=setTimeout(()=>stopAdvance(),all?45000:3000);
}
$('skip').onclick=()=>skipping?stopAdvance():advanceOpening(true);
$('next').onclick=()=>advanceOpening();
$('speech').addEventListener('click',event=>{
  if(!event.target.closest('button'))continuePage();
});
// Ignore the empty layout between pages so only the text and controls
// disappear while the engine prepares its next line.
new ResizeObserver(([entry])=>{
  const height=entry.borderBoxSize[0].blockSize;
  if(height&&!entry.target.classList.contains('overhead'))$('hud').style.setProperty('--speech-height',height+'px');
}).observe($('speech'),{box:'border-box'});

function clean(str) {
  return (str||'').replace(/@/g,'').replace(/\^(.)/g,(_,c)=>c.toUpperCase())
    .replace(/\s+/g,' ').trim().replace(/\*$/,'');
}
const numbers=numberPrompt(code=>guest?remote.number(code):key(code));
const remote=multiplayerDialog({
  engine,dialogue,key:code=>engine._u7_fp_key(code,0),answer,options,highlight,thumbnail,numbers,reader,tablet,cloth,atlas:()=>atlas,notice,openInventory,
  send(command){
    guestJournal?.reply(state.prompt,command);
    guest.command(command);
  },release:freeMouse,
  aim(self){
    if(self)return [0,0,0];
    if(hover?.id)return [hover.id,0,0];
    const tile=view.groundTarget(state);
    if(tile)return [0,tile.dx,tile.dy];
  }
});
engine.fpClothMap=(x,y,sextant)=>{
  if(classic||!playing||!atlas)return;
  if(host&&remote.request({kind:'map',x,y,sextant,local:true}))return true;
  yieldToPrompt();
  // In co-op the script has already checked the sextant. Let it finish
  // immediately and close the chart locally, without a global click wait.
  if(host)browseMenu();
  else beginBrowsing();
  try{cloth.show(atlas,x,y,sextant);return localMenu;}
  catch(error){
    // Leave the original click wait and painted chart available.
    release();
    cloth.dismiss();
    if(localMenu)resume();
    console.error(error);
  }
};
engine.fpInscription=(shape,raw)=>{
  if(classic||!playing)return;
  const content=inscription(shape,raw);
  if(!content)return;
  const record=()=>{
    // Only the original stone reader supplies this epitaph. Walking
    // past the grave or drawing the letters on its mesh is not a read.
    if(content.material==='stone'&&content.lines.join(' ')==='Julius May His Spirit Rest Forever')
      journal.openedDocument(715,0,3);
  };
  if(host&&remote.request({kind:'sign',content},record))return;
  yieldToPrompt();
  menuCursor();
  if(plaquePose)plaquePose.reading=shape===51;
  try {
    tablet.show(content);
    record();
  } catch(error) {
    tablet.dismiss();
    console.error(error);
  }
};
engine.fpRead=(text,scroll,level,shape,frame,quality)=>{
  if(classic||!playing)return 0;
  try {
    const record=()=>journal.openedDocument(shape,frame,quality);
    const clue=scroll&&shape===797&&quality===1;
    // The description of the Emps is at the end of Taylor's book.
    const forest=!scroll&&shape===642&&quality===58;
    const art=clue?{motley:true}:
      scroll&&foldedNote({shape,frame,quality})?{folded:true}:
      scroll&&shape===797&&quality===11?{narwhal:true}:
      scroll&&shape===797&&quality===3?{silverleaf:true}:{};
    if(host&&remote.request({kind:'book',text,scroll,level,art},lastPage=>{
      if(lastPage||(!clue&&!forest))record();
    }))return 1;
    yieldToPrompt();
    menuCursor();
    reader.show(text,scroll,level,clue||forest?{...art,onLastPage:record}:art);
    if(!clue&&!forest)record();
    return 1;
  } catch(error) {
    // Keep the native text available even if a browser cannot draw the book.
    console.error(error);
    reader.dismiss();
    return 0;
  }
};
engine.fpNumber=(min,max,step,value)=>{
  if(classic)return 0;
  const speaker=remote.guestTalk??dialogue;
  const question=clean(engine.fpQuestion)||speaker.line;
  const order=foodOrder(speaker,question);
  speaker.foodOffer=null;
  if(host&&remote.request({kind:'number',question:correctSpelling(question),min,max,step,value,order}))return 1;
  yieldToPrompt();
  menuCursor();
  numbers.show(correctSpelling(question),min,max,step,value,n=>foodSummary(order,n));
  return 1;
};
engine.fpFinishNumber=()=>remote.guestTalk||remote.owned?remote.finishNumber():numbers.finish();
const openingLines=openingBarks(showBark);
engine.fpBark=(str,npc,shape)=>{
  if(remote.guestTalk||dialogue.active||skipping)return;
  // Exult can follow its save confirmation with a party remark in the
  // very same tick. Keep both visible, without changing the dialogue.
  const text=clean(str);
  if(text==='Game saved'||text==='Saving game failed!')return notice(text);
  if(text==='!defend-child'||text==='!defend-toddler'){
    const defense=childDefenseBark(npc,text==='!defend-toddler');
    if(defense)return showBark(defense.line,npc,shape,defense);
    return;
  }
  // A passing dog or other bystander must not replace the opening
  // subtitle, interrupt its voice or consume the player's next click.
  if(intro&&npc!==1&&npc!==11)return;
  if(travel.opening)stopAdvance();
  if((intro||!ready)&&!classic&&!document.hidden&&dialogue.voice&&(npc===1||npc===11))
    return openingLines.push(text,npc);
  showBark(text,npc,shape);
};
async function showBark(text,npc,shape,companion){
  // Reserve the subtitle and speaker as well as the recording. Let a
  // second companion leave in turn, without replaying stale warnings.
  while(dialogue.voice?.departure||silentCompanion){
    if(!companion&&!departureBark(text,npc))return;
    const resume=await (dialogue.voice?.departure??silentCompanion.done);
    if(!resume||dialogue.active)return;
  }
  dialogue.bark=true;
  dialogue.lineId++;
  dialogue.barkText=text;
  dialogue.barkSpeaker=companion?.speaker;
  dialogue.barkShape=shape;
  dialogue.choosing=false;
  dialogue.face=npc??-1;
  updateBark();
  clearTimeout(barkTimer);
  const lineId=dialogue.lineId;
  async function hide(){
    if(dialogue.voice?.departure)await dialogue.voice.departure;
    if(lineId!==dialogue.lineId||!dialogue.bark)return;
    dialogue.voice?.stop();
    dialogue.bark=false;
    updateBark(true);
  }
  const captionMs=companion?.captionMs??2900;
  barkTimer=setTimeout(hide,captionMs);
  if(!skipping&&!classic&&!document.hidden&&npc&&dialogue.voice){
    const seconds=await dialogue.voice.play({lineId,face:npc,line:text,kind:'bark',shape,companion});
    if(!seconds||!dialogue.bark||lineId!==dialogue.lineId)return;
    clearTimeout(barkTimer);
    barkTimer=setTimeout(hide,Math.max(captionMs,seconds*1000+100));
    return seconds;
  }else if(companion){
    // Without Web Audio the caption timer still gives each speaker
    // a turn. Restoring a game cancels any remaining subtitles.
    silentCompanion={};
    silentCompanion.done=new Promise(resolve=>silentCompanion.release=resolve);
  }
}
function showSpeaker(dialogue,face,name,frame){
  dialogue.speaker=name;
  dialogue.face=face;
  dialogue.portraitFrame=frame;
  dialogue.freed=face===284&&!!engine._u7_fp_flag(4);
  dialogue.concession=face===293&&!!engine._u7_fp_flag(0x311)&&!engine._u7_fp_flag(0x2ef);
}
engine.fpLine=(face,str)=>{
  const speaker=remote.guestTalk??dialogue;
  if(speaker===dialogue)openingLines.clear();
  speaker.shopResult=null;
  const speaking=journal.speaking?.raw===face?journal.speaking:undefined;
  speaker.multiple=speaking?.multiple;
  showSpeaker(speaker,speaking?.face??face,speaking?.name,engine.fpPortraitFrame);
  speaker.lineId++;
  const line=terfinStatement(face,clean(str),engine);
  const exchange=speaker.multiple&&swordExchange(face,line,clean(engine.fpQuestion),speaker.line);
  speaker.line=exchange?.line??line;
  speaker.captionOnly=exchange?.captionOnly;
  // Match the current script line even when the player splits it into pages.
  const page={face:speaker.face,lineId:speaker.lineId,text:clean(engine.fpQuestion)};
  if(speaker===dialogue)statement=page;
  else speaker.statement=page;
  if(host)remote.spoken(speaker,page.text);
};
// Exult releases the input wait between pages and after each reply. Keep
// the HUD and cursor in dialogue mode until the exchange ends, but let
// another prompt (such as targeting) use its own controls.
function inConversation(){
  return dialogue.active||!waiting&&!!journal.speaking;
}
function playPage(){
  if(skipping||classic||dialogue.shopResult)dialogue.voice?.stop();
  else if(!document.hidden)dialogue.voice?.play(dialogue,clean(engine.fpQuestion));
}
// An answer can arrive while the tab is hidden. Only the current page
// can start on return. The voice player ignores an already started line.
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){stopOverhearing();stopMouseWalk();cinematics.cancel();finishers.skip();}
  if(!document.hidden&&dialogue.active&&!dialogue.choosing&&submitted!==dialogSerial)playPage();
});
engine.fpSpellPurchase=(count,paid)=>{
  (remote.guestTalk??dialogue).shopResult=paid?count+(count===1?' spell':' spells')+' added to your spellbook · Paid '+paid+' gold':
    'Could not buy those spells. No gold spent.';
};
engine.fpReagentPurchase=(count,paid)=>{
  (remote.guestTalk??dialogue).shopResult=paid>0?count+(count===1?' reagent':' reagents')+' purchased · Paid '+paid+' gold':
    paid<0?'The party cannot carry the whole order. No gold spent.':'Could not buy those reagents. No gold spent.';
};
const talkBusy='They’re already speaking with another player.';
engine.fpTalkBusy=()=>notice(talkBusy);
engine.fpWaiting=(active,conversation,x,y,w,h,selecting=false)=>{
  const shop=engine.fpReagentShop??engine.fpSpellShop;
  const visitor=remote.guestTalk;
  // Only the guest gets the interactive page. Nearby listeners receive
  // the spoken line separately, without choices or camera changes.
  if(visitor&&(conversation||!active&&!remote.owned)){
    if(!active){
      if(shop)visitor.shopResult=engine.fpReagentShop?'No reagents purchased.':'No spells purchased.';
      remote.finish();
      return;
    }
    visitor.choosing=!!engine.fpAnswers.length||!!shop;
    if(shop)return remote.request({kind:engine.fpReagentShop?'reagent':'spell',shop,seller:visitor.speaker});
    const partner=journal.choiceSpeaker(engine.fpAnswers);
    if(partner){
      showSpeaker(visitor,partner.face,partner.speaker,partner.portraitFrame);
      visitor.line=partner.text;
    }
    return remote.request(speechPage(visitor,visitor.statement));
  }
  // A guest may read a book or target a spell while the host has an
  // unanswered topic or trade. Preserve that page through both callbacks.
  if(active&&selecting&&host&&remote.request({kind:'target',spell:aimedSpell}))aimedSpell=-1;
  if(remote.privateModal){
    if(!active)remote.finish();
    return;
  }
  if(!active&&remote.owned){
    if(shop)dialogue.shopResult=engine.fpReagentShop?'No reagents purchased.':'No spells purchased.';
    remote.finish();
  }
  if(!active&&shopDialog){
    shopDialog.dismiss();
    shopDialog=null;
    // The seller returns straight to the parent topics with no new line.
    // A completed purchase replaces this message once Exult confirms it.
    dialogue.shopResult=engine.fpReagentShop?'No reagents purchased.':'No spells purchased.';
  }
  if(active&&travel.active&&!cloth.open)release();
  // Direct spells and items can submit a target to this prompt only.
  // Leave the next number press free as soon as control returns.
  const direct=active&&selecting?(directSpell?.spell===aimedSpell?directSpell.id:quickPending?.on):null;
  const station=quickPending?.station;
  if(active&&aimedSpell>=0)directSpell=null;
  if(active&&quickPending?.verb==='use')quickPending=null;
  if(active){
    openingItem=false;
    yieldToPrompt();
    cancelPlacement();
  }
  if(!active&&reading()){
    if(reader.open)reader.dismiss();
    if(tablet.open)tablet.dismiss();
    if(cloth.open){cloth.dismiss();endBrowsing();}
    engine.canvas.focus({preventScroll:true});
  }
  if(targeting&&!active){
    usingOrb=usingWand=usingWool=false;
    aimedSpell=-1;
    lastRead=0; // Refresh the input lock on the first frame after aiming.
  }
  targeting=!!(active&&selecting);
  if(targeting&&usingOrb){
    pickedOrb=null;lastTurn=-Infinity;
    if($('notice').textContent.startsWith('No walking route'))notice('');
  }
  panels.wait(active&&!conversation&&!reading()&&!numbers.open,x,y,w,h,targeting);
  waiting=active;
  dialogue.active=active&&conversation;
  dialogSerial++;
  if(targeting&&stoneSpell(aimedSpell)){
    // Wait for Exult to suspend the original click request before reading
    // the inventory. Only the picker may answer this particular request.
    const serial=dialogSerial;
    setTimeout(()=>{
      if(serial===dialogSerial&&targeting)chooseStone(aimedSpell);
    },0);
  }else if(direct!=null&&targeting){
    const serial=dialogSerial;
    // Let Exult enter its targeting loop before submitting the same
    // object the player aimed at. Never retarget a later request.
    setTimeout(()=>{
      if(serial!==dialogSerial||!targeting)return;
      if(!engine._u7_fp_target(direct,0,0))notice('That target moved. Aim again or press Esc.');
      else if(station?.id===direct)watchTextile(station);
    },0);
  }
  if(active&&(!conversation||engine.fpAnswers.length||shop))stopAdvance(true);
  else if(active&&!skipping&&travel.opening)stopAdvance();
  travel.opening=skipping&&!active;
  if(dialogue.active) {
    if(quake?.opening)stopQuake();
    showRecovery($('recovery'),null);
    intro=false;
    dialogue.lookAround=false;
    const message=$('notice').textContent;
    if(message===sprintNotice||message.startsWith('Isometric · '))$('notice').textContent='';
    menuCursor();
    clearTimeout(barkTimer);
    dialogue.bark=false;
    dialogue.choosing=engine.fpAnswers.length>0||!!shop;
    clearGuardian();
    if(shop){
      const open=engine.fpReagentShop?openReagentShop:openSpellShop,serial=dialogSerial;
      dialogue.voice?.stop();
      $('speech').hidden=true;
      if(host&&remote.request({kind:engine.fpReagentShop?'reagent':'spell',shop,seller:$('speaker').textContent}))return;
      shopDialog=open({...shop,thumbnail,seller:$('speaker').textContent,submit(order){
        if(serial!==dialogSerial||submitted===serial)return;
        submitted=serial;
        shop.order=order;
        key(32);
      }});
      return;
    }
    // Exult can open the topic list after an aside without another line.
    // Return the camera and caption together, without replaying the page.
    const partner=journal.choiceSpeaker(engine.fpAnswers);
    if(partner){
      showSpeaker(dialogue,partner.face,partner.speaker,partner.portraitFrame);
      dialogue.line=partner.text;
      dialogue.voice?.stop();
    }
    showChoices();
    if(host)remote.speech(spaceChoice);
    if(!partner)playPage();
    if(skipping) {
      const serial=dialogSerial;
      setTimeout(()=>{if(skipping&&dialogSerial===serial)continuePage();},0);
    }
  } else {
    dialogue.voice?.advance();
    $('speech').hidden=true;
  }
  if(!active)refresh=performance.now()+180;
};
function highlight(n) {
  const buttons=$('answers').children;
  if(!buttons.length)return;
  selection=(n+buttons.length)%buttons.length;
  for(let i=0;i<buttons.length;i++)buttons[i].classList.toggle('active',i===selection);
  buttons[selection].scrollIntoView({block:'nearest'});
}
function answer(i,fromGuest=false) {
  if(guest||remote.owned&&!fromGuest)return;
  if(!dialogue.active||shopDialog||submitted===dialogSerial)return;
  // Keep Forsythe in the world through the vault. Never buffer a topic choice.
  if(!engine.fpAnswers.length&&cinematics.vaulting){
    pendingPage=dialogSerial;
    return;
  }
  const button=$('answers').children[i];
  if(!button)return;
  submitted=dialogSerial;
  dialogue.voice?.advance();
  // The displayed list can omit a stale topic. Exult still expects the
  // original index for mouse clicks, keyboard shortcuts and Enter.
  i=Number(button.dataset.reply);
  if(engine.fpAnswers.length&&!options[i])engine.fpReply=i;
  key(engine.fpAnswers.length&&options[i]?options.charCodeAt(i):32);
}
// Build the same visible reply list for a local or remote listener. Keep
// its original usecode indices even when a stale topic has been removed.
function speechPage(dialogue,statement) {
  const {face,portraitFrame,lineId,line,freed,concession,captionOnly,choosing}=dialogue;
  const visitor=dialogue===remote.guestTalk;
  const actor=!visitor&&face>0&&face<=256&&state?.objects.find(o=>o.actor&&o.npc===face);
  const speaker=dialogue.speaker&&dialogue.speaker!=='Stranger'?dialogue.speaker:
    (actor&&relicName(actor))||(!visitor&&face===0&&state?.hero?.name)||(visitor&&dialogue.speaker)||'';
  const answers=engine.fpAnswers;
  const question=journal.decisionPrompt(face,answers,line);
  const full=statement?.face===face?statement.text:line;
  const text=dialogue.shopResult||correctSpelling(question||addressPage(line,face,full));
  dialogue.foodOffer=foodSale(engine,dialogue,question||line);
  const spell=journal.spellQuote(face,answers);
  const sextant=journal.sextantSale(face,answers);
  const treatment=healerQuote(engine,face,question||line);
  const fare=face===285&&passageFare(face,answers,question||line,engine._u7_fp_party_count(644,-1,-1));
  let trade=sextant?.note||fare||treatment||foodSummary(dialogue.foodOffer);
  if(spell){
    const gold=engine._u7_fp_party_count(644,-1,-1);
    trade=spell.name+' · '+spell.cost+' gold  ·  Party has '+gold+
      (spell.cost>gold?'  ·  Short by '+(spell.cost-gold):'  ·  '+(gold-spell.cost)+' left after purchase');
  }
  const direction=lastDirections(face,answers);
  // Morfin accepts the vial even before the confession. His script
  // consumes the evidence that Garritt's "found venom" topic needs.
  const surrender=face===172&&answers.includes('return venom')&&!engine._u7_fp_flag(0x218);
  const topics=answers.length?answers:['Continue'];
  const stale=sextant?.omit??journal.completedTopic(face,topics);
  const lead=!visitor&&!direction&&!surrender&&journal.inquiry(face,answers,stale);
  const hint=direction?'Last chance to ask for directions.':
    surrender?'Returning the vial now will leave you without evidence to confront the thief.':
    lead?lead.title+' · “'+correctSpelling(clean(lead.topic))+'”':'';
  const next=answers.length?journal.nextTopic(topics,stale):0;
  const choices=[];
  let space=-1;
  topics.forEach((topic,reply)=>{
    if(reply===stale)return;
    if(reply===next)space=choices.length;
    const directions=direction===topic||surrender&&topic==='return venom'||reply===lead?.index;
    choices.push({text:correctSpelling(clean(topic)),directions,reply});
  });
  return {kind:'speech',face,portraitFrame,lineId,line,freed,concession,captionOnly,choosing,
    speaker,text,space,choices,question:!!question,trade,hint,statement:engine.fpQuestion,silent:!!dialogue.shopResult};
}
function showChoices() {
  const serial=dialogSerial;
  const page=speechPage(dialogue,statement);
  $('speaker').textContent=page.speaker;
  // Exult can supply a page between world frames. Use the current lens
  // for the initial layout so the selected topic scrolls into view.
  const speech=$('speech'),overhead=!!view?.reticle&&!cinematics.active;
  setHudClass(speech,'overhead',overhead);
  setHudClass(speech,'replying',overhead&&dialogue.choosing);
  speech.hidden=false;
  speech.classList.toggle('question',page.question);
  $('line').textContent=page.text;
  $('line').scrollTop=0;
  for(const [id,text] of [['foodTrade',page.trade],['lastDirections',page.hint]]){
    let note=$(id);
    if(!note&&text){
      note=document.createElement('p');
      note.id=id;
      if(id==='foodTrade')note.className='trade-note';
      $('answers').before(note);
    }
    if(note)note.textContent=text||'';
  }
  $('answers').replaceChildren();
  spaceChoice=page.space;
  page.choices.forEach(({text,reply,directions},i)=>{
    const button=document.createElement('button');
    button.dataset.reply=reply;
    if(engine.fpAnswers.length){
      const shortcut=document.createElement('kbd');
      shortcut.textContent=options[i]?.toUpperCase()||'↵';
      button.append(shortcut,' ');
    }
    if(i===spaceChoice){
      const space=document.createElement('kbd');
      space.textContent='Space';
      button.append(space,' ');
    }
    button.append(text);
    if(directions)button.className='directions';
    button.onmouseenter=()=>highlight(i);
    button.onclick=()=>{if(dialogSerial===serial)answer(i);};
    $('answers').append(button);
  });
  highlight(spaceChoice<0?0:spaceChoice);
}

function resume() {
  // A transfer normally resumes the engine until its receipt arrives.
  // In a local menu it is already running. Keep the host's controls held.
  if(localMenu&&inventory)return;
  if(!inventory)endBrowsing();
  if(!localMenu)engine._u7_web_pause(0);
  paused=localMenu=false;
  lastTick=performance.now();
}
function examineStationery(item,detail){
  menuCursor();
  engine._u7_web_pause(1);paused=true;
  try{
    const name=relicName(item)||'Item';
    const row={item,name:name[0].toUpperCase()+name.slice(1),location:localPlace(state)};
    deskViewer=inspect(document.body,row,[detail],()=>{
      deskViewer=null;
      returnToWorld();
    });
  }finally{
    if(!deskViewer){returnToWorld();notice(detail);}
  }
}
function chooseStone(spell){
  pauseForMenu();
  try{
    const supplies=JSON.parse(engine.ccall('u7_fp_supplies','string',[],[]));
    const stones=carriedStones(supplies,spell);
    if(!stones.length)return notice(stoneRequirement(spell));
    stonePicker=openStoneDialog({stones,atlas,spell,
      select:id=>engine._u7_fp_target(id,0,0),
      onClose(confirmed){
        if(!confirmed)engine._u7_fp_cancel_target();
        stonePicker=null;
        returnToWorld();
      }
    });
  }catch(error){
    console.error(error);
    notice('Could not open your Virtue Stones.');
  }finally{
    if(!stonePicker){
      engine._u7_fp_cancel_target();
      returnToWorld();
    }
  }
}
function showSpells(id) {
  pauseForMenu();
  try {
    const data=JSON.parse(engine.ccall('u7_fp_grimoire','string',['number'],[id]));
    if(!data)throw Error('Spellbook is no longer available');
    grimoire.show(data,spellWords);
  } catch(error) {
    grimoire.dismiss();
    engine._u7_fp_dismiss_book();
    resume();
    console.error(error);
    notice('Could not open the spellbook.');
  }
}
engine.fpAimSpell=id=>{
  if(!spellNeedsTarget(id))return false;
  // A frame can be drawn before the picker opens. Its label and direct
  // target must not expire with the previous cast's animation timer.
  aimedSpell=id;
  return true;
};
engine.fpCast=id=>{
  aimedSpell=-1;
  if(engine._u7_fp_guest_owner?.())return;
  directSpell=null;
  shortcuts.invalidate();
  if(dialogue.barkText&&spellWords?.includes(dialogue.barkText)) {
    clearTimeout(barkTimer);
    dialogue.bark=false;
    updateBark();
  }
  castId=id;castAt=elapsed;
  if(id<0)notice('Cannot cast now.');
  else view?.cast?.(id,elapsed);
  refresh=1;
};
function stopQuake(){
  if(!quake)return;
  sound.quake(0);
  quake=null;
}
engine.fpQuake=ticks=>{
  // Let the original renderer and sound mixer handle classic mode.
  if(!ready||!playing||native||classic)return 0;
  if(skipping||travel.opening||document.hidden)return 1;
  // In the opening the earth settles before Iolo speaks again. Carry
  // a quieter aftershock through the remaining scripted pause.
  const generator=!opening&&generatorQuake(ticks,state,lastScene?.objects,engine._u7_fp_flag);
  const seconds=opening?3.85:generator?3:Math.max(1,ticks)*.1;
  const duration=sound.quake(seconds,Number($('volume').value),generator);
  // Let the rubble ring out after the camera stops shaking.
  quake={opening,generator,start:elapsed,seconds,end:Math.max(seconds,duration??0),age:0};
  return 1;
};
engine.fpSpark=(id,x,y,z,delay)=>{
  if(!playing||classic)return;
  const start=elapsed+delay*.001;
  if(id===7&&state?.map===0&&state.x===x+1&&state.y===y+1&&
     state.objects.some(o=>o.npc===23&&Math.hypot(o.x-state.x,o.y-state.y)<8)&&
     engine._u7_fp_flag(0x30c)&&engine._u7_fp_flag(0x30d))
    view?.bless(state.x,state.y,state.z,start);
  else view?.spark?.(id,x,y,z,start);
};
engine.fpLaunch=(...args)=>{
  if(playing&&!classic&&state?.ready)view?.flights.launch(elapsed,state,...args);
};
engine.fpAdvance=(...args)=>{
  if(playing&&!classic)view?.flights.advance(elapsed,...args);
};
engine.fpContact=id=>{
  if(!playing||classic||!view?.flights.contact(id)||!state?.combat)return;
  const confirm=document.querySelector('#fightSight .confirm');
  confirm?.animate([{opacity:1},{opacity:1,offset:.25},{opacity:0}],260);
};
function closePack() {
  if(guest)return closeGuestPack();
  lastTarget='';
  shortcuts.invalidate();
  inventory?.dismiss();
  inventory=null;
  packWatch=null;
  inventoryAction='';
  engine._u7_fp_close_loot();
  // A second keypress can arrive before the next engine snapshot.
  if(state)state.loot=0;
  engine.fpMusic.pause(false,'inventory');
  resume();
  refresh=1;
  engine.canvas.focus({preventScroll:true});
}
// The item stays where it is until the engine accepts the exact spot
// shown in the last frame. Cancelling never needs an inventory rollback.
function beginPlacement(item,world,single=false) {
  if(world&&item&&fieldWarning(item))return notice(fieldWarning(item));
  if(!item?.movable) {
    notice(item?errors[6]:'Aim at a loose item to move it.');
    return;
  }
  release();
  hover=null;
  readingSign=inspecting=0;
  notice('');
  const place=(x,y,z,commit=0)=>engine._u7_fp_place(item.id,x,y,z,Number(world),commit,Number(single));
  if(single)item={...item,quantity:1,name:'1 of '+relicName(item)};
  placing={item,place};
  view.setPlacement(item,(x,y,z)=>place(x,y,z));
}
function cancelPlacement() {
  if(!placing)return;
  view.setPlacement(null);
  hover=placing=null;
  release();
}
function confirmPlacement() {
  if(!placing||!hover||hover.result!==1)return;
  const {x,y,z}=hover;
  const result=placing.place(x,y,z,1);
  if(result===1)placementPending=placing.item;
  else notice(errors[-result]||errors[5]);
  cancelPlacement();
}
// Using the cloth map or spellbook opens another panel. Casting a spell
// or marking a different destination is handled by that panel.
const opensPanel=item=>item?.shape===178||item?.shape===761;
function packAction(verb,id,slot=-1,item) {
  if(inventoryAction)return;
  if(verb==='useShared')verb='use';
  if(host&&inventory&&!state.loot&&verb==='use'&&item?.shape===785&&hasGateTarget(state)){
    closePack();
    return openPlayerTravel(()=>useOrb(item));
  }
  if(state.ship&&(verb==='place'||verb==='drop'))return inventory.refresh(state.ship.carpet?'Land before moving cargo.':'Furl the sails before moving cargo.');
  if(verb==='place') {
    closePack();
    beginPlacement(item,false,slot===1);
    return;
  }
  if(verb==='target') {
    if(engine._u7_fp_target(id,0,0))closePack();
    else inventory.refresh(errors[1]);
    return;
  }
  if(verb==='drop')slot=(round(view.yaw*4/PI)+8)%8;
  const queued=verb==='takeOffline'?engine._u7_fp_take_offline(id,slot):engine._u7_fp_item(verbs[verb],id,slot);
  if(!queued)return inventory?inventory.refresh(errors[1]):notice(errors[1]);
  // Run the mutation on the game thread. A usecode script can itself
  // open a conversation, another container, or a targeting prompt.
  if(verb==='use') {
    if(inventory&&item?.shape===798&&(item.quality??item.variant)===1){
      // Script 031e changes the existing item in place. Re-read its
      // contents after the engine confirms the action, preserving selection.
      inventoryAction='unseal';
      resume();
      return;
    }
    if(travelling()&&!opensPanel(item))release();
    usingOrb=item?.shape===785;
    usingWand=item?.shape===771;
    usingWool=item?.shape===653;
    tryingLock=true;
    if(inventory){
      // The engine may open a reader or another panel on its next tick.
      // Keep the cursor free until that panel, a target or the item result.
      openingItem=true;
      closePack();
    }
    if(usingOrb&&engine._u7_fp_flag(4)&&engine._u7_fp_flag(0x12))
      notice('The Orb lost its power when the Sphere fell.');
    return;
  }
  inventoryAction=verb;
  resume();
}
function nearbyPlayers(){
  if(!(host||guest)||!state)return [];
  return state.objects.filter(o=>(o.host||o.guest)&&o.id!==state.hero?.id&&
      Math.max(Math.abs(o.x-state.x),Math.abs(o.y-state.y))<=4)
    .map(({id,name})=>({id,name}));
}
function openPack(member=0,initialItem,plaque=null) {
  if(guest)return guestAction(22);
  if(inventory||paused||native||!state?.ready||(!targeting&&(state.locked||state.recovery||waiting||quickPending))||opening||jumping||placementPending)return;
  cancelPlacement();
  if(plaque||targeting||state.loot)release();
  // A spell target already owns a blocking Exult click request.
  if(targeting)pauseForMenu();
  else browseMenu();
  engine.fpMusic.pause(true,'inventory');
  try {
    if(plaque){
      readingSign=0;
      inventory=openPlaque({plaque,atlas,snapshot:packOf,close:closePack,place(item,commit){
        if(!placeBeside(plaque,item,lastScene.objects,engine._u7_fp_place,commit))return false;
        if(commit){
          closePack();
          if(plaque.quality===7)plaquePose={x:state.x,y:state.y,...view.pose,until:elapsed+3};
          placementPending=item.quantity>1?{...item,name:'1 of '+relicName(item),quantity:1}:item;
        }
        return true;
      }});
      return;
    }
    const open=state.loot&&!targeting?openLoot:openInventory;
    if(localMenu)packWatch=watchPack(packOf,nearbyPlayers);
    inventory=open({
      recipients:packWatch?.recipients??nearbyPlayers(),
      targeting,member,initialItem,atlas,signedContract:!!engine._u7_fp_flag(0x12b),companions:state.companions,bearings:canNavigate(state),shortcuts,
      canUse:(item,parent)=>canUse(item,state,{carried:true,nested:!!parent}),
      advised:!!engine._u7_fp_flag(0x338)&&!engine._u7_fp_flag(0x330),
      partyPanel:()=>{if(!inventoryAction&&freeForMenu()&&!state.recovery){closePack();openParty();}},
      snapshot:packWatch?.snapshot??packOf,
      action:packAction,
      close:()=>{if(!inventoryAction)closePack();}
    });
  } catch(error) {
    closePack();
    console.error(error);
    notice('Could not open inventory.');
  }
}
$('packKey').onclick=()=>openPack();

// Re-resolve at the instant of input. The HUD count can be a fraction
// of a second behind after a spell, theft, transfer or scripted gift.
function useShortcut(index,world){
  if(!canFight(world)||world.spellPending||world.spellbook)return;
  const slot=shortcuts.get(index);
  if(!slot)return notice('Select an item in I or a spell in B · Shift + '+(index+1)+' to assign');
  if(fight.busy||world.attackMs)return notice('Finish your attack or release guard first.');
  notice('');
  if(slot.kind==='spell'){
    if(slot.spell===64&&(confirmSpell?.index!==index||performance.now()>=confirmSpell.until)){
      confirmSpell={index,until:performance.now()+2500};
      return notice('Armageddon has lasting consequences · Press '+(index+1)+' again to cast');
    }
    confirmSpell=null;
    const error=castShortcut(engine,world,slot.spell);
    if(error)return notice(error);
    release();
  }else{
    const {item,worn}=shortcuts.supply(slot);
    if(!item)return notice(slot.name+' · Not in your pack');
    if(item.shape===785&&world.combat)return notice('Leave combat to use the Orb shortcut.');
    if(slot.kind==='eat'&&!canEat(world.companions?.[0]?.food))
      return notice(world.companions?.[0]?.food==null?'You need no food.':'You’re already full.');
    const verb=slot.kind==='gear'?worn?'unequip':'equip':slot.kind;
    if(!engine._u7_fp_quick_item(verb==='eat'?11:verbs[verb],item.id))
      return notice('Finish your current action first.');
    quickPending={verb,name:slot.name};
    if(slot.kind==='eat'||opensPanel(item))lastMovement='';
    else if(slot.kind!=='gear'){
      release();
      usingOrb=item.shape===785;
      usingWand=item.shape===771;
      usingWool=item.shape===653;
      if(usingOrb&&engine._u7_fp_flag(4)&&engine._u7_fp_flag(0x12))
        notice('The Orb lost its power when the Sphere fell.');
    }
  }
  shortcuts.pulse(index);
  lastRead=0;
}
function chooseTarget(self=false) {
  if(usingOrb){
    if(pickedOrb!=null)return;
    const point=orbAim();
    if(!point)return notice('Aim at open ground a few steps away.');
    if(!engine._u7_fp_target(0,point.dx,point.dy))notice('Out of reach.');
    else crossing=watchCrossing(state,elapsed);
    return;
  }
  const ground=self||hover?null:view.groundTarget(state);
  if(!self&&!hover&&!ground){
    notice(aimedSpell>=0&&state.targetRange?'Aim at a target within '+state.targetRange+' tiles.':'Aim at a nearby object or the ground.');
    return;
  }
  const transmuting=!self&&state.blackrockRange&&hover?.shape===914;
  if(!engine._u7_fp_target(self?0:hover?.id||0,ground?.dx||0,ground?.dy||0))
    notice('That target is out of reach.');
  else if(transmuting)view.transmute(elapsed);
  else if(usingWool&&!self&&hover?.shape===651)watchTextile(hover);
}
function offeringAtTarget(){
  if(state.combat||state.map)return;
  const stand=penumbraStand(hover,lastScene.objects);
  if(stand&&journal.knowsPedestals)return stand;
  return prismSocket(hover,lastScene.objects)||glassOffering(hover,lastScene.objects)||helmStand(hover,lastScene.objects)||
    (hover&&(hover.shape===990||hover.shape===718||hover.shape===955)&&
      (engine._u7_fp_flag(0x30e)||engine._u7_fp_flag(0x341))&&!engine._u7_fp_flag(0x30c)&&
      coreOffering(hover,lastScene.objects,engine._u7_fp_party_has));
}
function labAtTarget(){
  if(hover?.shape!==177||state.map||state.combat||!engine._u7_fp_flag(0x1bf)||engine._u7_fp_flag(0x1d0))return;
  return caineLab(hover,lastScene.objects);
}
let riteSupplies,riteSurvey,pumping,workFocus,clothWork;
const woolCount=()=>engine._u7_fp_party_count(653,-1,-1);
function watchTextile(on){
  // A previous spindle may have appeared since the last scenery poll.
  // Record it before the VM resumes the accepted target request.
  const existing=new Set(sceneSnapshot(engine).objects.filter(o=>o.shape===654||o.shape===851).map(o=>o.id));
  clothWork={on,existing,until:elapsed+(on.shape===651?8:4)};
  if(on.shape===651)clothWork.wool=woolCount();
}
function textilePickup(on){
  if(clothWork?.on.id===on.id)return clothWork.result;
  // A spindle from an earlier visit can still be lying at the wheel.
  if(on.shape===651)return textileOutput(on,lastScene.objects);
}
function craftSupplies(fresh=false){
  // Keep the HUD off the inventory bridge between world surveys. Pressing
  // E always reads fresh handles, even if the backpack changed this tick.
  if(fresh||riteSurvey!==lastWorld||!riteSupplies){
    riteSupplies=[];
    const visit=contents=>{
      for(const item of contents){
        if([623,624,668,810,760,653,654,698,863,658].includes(item.shape))riteSupplies.push(item);
        if(item.contents)visit(item.contents);
      }
    };
    visit(JSON.parse(engine.ccall('u7_fp_supplies','string',[],[])));
    riteSurvey=lastWorld;
  }
  return riteSupplies;
}
function riteAtTarget(fresh=false){
  const reward=!state.map&&!state.combat&&courageReward(hover,lastScene.objects);
  if(reward)return {verb:'take',on:reward,label:'Take Talisman of Courage'};
  const mirror=!state.map&&castleMirror(hover);
  const forge=!state.map&&castleStation(hover)&&engine._u7_fp_flag(0x312);
  const recipe=!state.ship&&(textileRecipe(hover)||bakingRecipe(hover));
  if(state.combat||(!forge&&!mirror&&!recipe&&!lifeTree(hover)&&!ritualStone(hover)))return;
  const supplies=craftSupplies(fresh);
  if(recipe){
    const prompt=craftPrompt(recipe,supplies);
    if(prompt)prompt.result=textilePickup(hover);
    return prompt;
  }
  if(forge)return forgeAction(hover,state.objects,supplies,engine._u7_fp_flag(0x337));
  if(mirror)return mirrorAction(hover,supplies,engine._u7_fp_flag(0x333));
  return ritualAction(hover,lastScene.objects,supplies,engine._u7_fp_flag(0x321),state.objects);
}
function performRite({verb,item,label,on=hover},held){
  if(!verb)return notice(label);
  if(verb==='take'){
    if(engine._u7_fp_take(on.id))take=on;
    return;
  }
  if(verb==='activate'){
    if(engine._u7_fp_use(on.id)){
      refresh=1;
      if(on.shape===431)workFocus={on,until:elapsed+1};
      if(held&&on.shape===431)pumping={id:on.id,next:elapsed+1.05};
    }
    return;
  }
  if(verb==='place'){
    // Keep the approach to the trunk open. Validate the actual ground,
    // occupants, distance and line of sight with the usual Place command.
    for(const [x,y] of [[2426,1564],[2424,1564],[2426,1563],[2424,1563]]){
      if(engine._u7_fp_place(item.id,x,y,0,0,1,0)===1){placementPending=item;return;}
    }
    return notice('Move closer to the south side of the tree.');
  }
  const queued=verb==='use'?engine._u7_fp_use_tool(item.id,on.id):engine._u7_fp_quick_item(verbs[verb],item.id);
  if(!queued)return notice('Finish your current action first.');
  if(item.shape===668)workFocus={on,piece:item.id,until:elapsed+12};
  quickPending={verb,name:item.shape===760?relicName(item):item.shape===623?'Hammer':'Pick',ritual:true};
}
// Follow the station through the original scripted walk. Manual look
// and movement immediately release the camera and any repeat action.
function followStation(dt){
  if(!workFocus)return;
  if(dialogue.active||state.combat||targeting||state.map||state.recovery||
      workFocus.on.shape===651&&!atWheel(workFocus.on,state)||
      elapsed>workFocus.until){workFocus=null;return;}
  const {on,piece}=workFocus;
  // Walking, taking the item and placing it run on three separate
  // callbacks. In between them the Avatar may briefly be unlocked.
  if(piece){
    const moved=state.objects.find(o=>o.id===piece);
    if(moved&&moved.x===on.x&&moved.y===on.y-(on.shape===739?1:0)){
      workFocus.piece=null;
      workFocus.until=elapsed+.7;
    }
  }else if(state.locked)workFocus.until=elapsed+.7;
  view.faceStation(on,state,dt);
}
// Holding E repeats only the same bellows. The next action always
// needs a fresh press, even when someone steps under the reticle.
function workBellows(){
  if(!pumping||state.locked||elapsed<pumping.next)return;
  const air=state.objects.find(o=>o.id===pumping.id&&o.shape===431&&castleStation(o));
  if(air&&!targeting&&!placing&&!quickPending&&!waiting&&!state.combat&&!state.map){
    const action=forgeAction(air,state.objects,[],engine._u7_fp_flag(0x337));
    if(action?.verb==='activate'&&action.on.id===pumping.id){
      if(air.frame===3){
        pumping=null;
        performRite(action,true);
      }
      return;
    }
  }
  pumping=null;
}
function canPlayOnArrival(){
  return journal.contact===144&&!engine._u7_fp_flag(0x1aa)&&!engine._u7_fp_flag(0x1a9)&&
    engine._u7_fp_flag(0x1b3)&&engine._u7_fp_party_has(752,-1,-1);
}
function arrivalPrompt(){
  if(talkOnArrival===-144)return 'Play music box on arrival · R Cancel · P Stop';
  if(talkOnArrival)return 'Talk on arrival · E Cancel · P Stop';
  return (canPlayOnArrival()?'R Play music box on arrival · ':'')+'E Talk on arrival · P Stop';
}
function towerPrompt(){
  const follow=greeting?.follow&&greeting.npc===144;
  const actor=follow?state.objects.find(o=>o.npc===144):hover;
  const action=skaraAction(state,actor,engine._u7_fp_flag,engine._u7_fp_party_has,!!follow);
  if(!action?.speaker||view.clearTo(action.speaker,state))return action;
}
function useOnTarget(action){
  const item=possessions(packOf().items).find(({item})=>item.shape===action.shape&&
    (action.frame==null||item.frame===action.frame))?.item;
  if(!item)return notice('Move the item from your companion’s pack to yours first.');
  release();
  if(!engine._u7_fp_quick_item(verbs.use,item.id))return notice('Finish your current action first.');
  quickPending={verb:'use',name:relicName(item),on:action.target,ritual:true};
  if(action.shape===747)cagePending={well:action.frame===1,until:elapsed+4};
  refresh=1;
}
// Freeze the aimed square and the available balance until the player decides.
// The game thread rechecks the actual transfer when it resumes.
let betting;
const betAmount=numberPrompt(code=>{
  const amount=betAmount.finish(),offer=betting;
  betting=null;
  returnToWorld();
  if(code!==13)return;
  const result=putStake(offer,amount,engine._u7_fp_wager);
  if(result.item)placementPending=result.item;
  else notice(result.error);
},{id:'wager',unit:'gold',confirm:'Place bet'});
function chooseBet(offer){
  menuCursor();
  engine._u7_web_pause(1);paused=true;
  betting=offer;
  try{
    betAmount.show(offer.title,1,offer.max,1,1,amount=>wagerBalance(offer,amount));
  }catch(error){
    betting=null;resume();console.error(error);notice('Could not open the betting table.');
  }
}
function interact(pickup=false,held=false,click=false) {
  if(state?.wizardEye)return;
  if(dialogue.active)return answer(selection);
  if(targeting)return chooseTarget(pickup);
  if(!state||state.locked||state.recovery||native||inventory||take||jumping||placementPending||quickPending||picksBefore!=null)return;
  if(placing)return confirmPlacement();
  const tower=towerPrompt();
  if(tower?.speaker&&!pickup)hover=tower.speaker;
  else if(tower?.key===(pickup?'R':'E'))return useOnTarget(tower);
  if(!pickup&&greeting?.follow&&!state.combat&&greeting.npc===journal.contact)
    return followRoute(false,greeting.npc);
  if(state.ship) {
    if(pickup)return;
    release();
    if(state.ship.carpet&&!state.ship.landable)
      return notice(landingStatus(state.ship)+' · Hold Space to look down · L to find ground');
    engine._u7_fp_use(state.ship.sail);
    refresh=1;
    return;
  }
  const cell=atCell(state,lastScene?.objects,hover,view);
  if(cell&&(!pickup||cell.gate.door)){
    release();
    dialogue.targetId=pickup?null:cell.speaker.id;
    tryingLock=!!(engine._u7_fp_use(cell.gate.id,dialogue.targetId??0)&&pickup);
    refresh=1;
    return;
  }
  if(!pickup&&wispToCall(state,hover,journal.contact)){
    const whistle=carriedWhistle();
    if(whistle){
      // Invoke the actual item. Its script handles the music, range and
      // schedule change. The Wisp then approaches of its own accord.
      release();
      packAction('use',whistle.id,-1,whistle);
      refresh=1;
      return;
    }
  }
  if(!hover){
    if(click&&canMouseWalk())return walkToPointer();
    return notice('Aim at a person or object nearby.');
  }
  // Arriving at a moving contact can replace the aimed square with a
  // speaker between frames. Never stake a coin on a Talk interaction.
  const play=!hover.actor&&view.games.action&&tablePrompt;
  if(play&&!state.combat&&(!pickup||play.kind==='take'||play.locked)){
    if(play.kind==='stake')return chooseBet(play);
    release();
    if(play.kind==='hint')return notice(play.label);
    if(play.kind==='call'){
      const result=engine._u7_fp_attendant(1);
      return notice(result===3?'The attendant is on the way.':result===1?'The attendant is here.':
        result<0?'Leave a clear path to the table.':'Wait for the attendant to return.');
    }
    if(play.kind==='take'){
      if(engine._u7_fp_take(play.coin.id))take=play.coin;
    }else if(engine._u7_fp_use(play.id)){
      // Retire the last betting prompt before the dealer's call.
      if(/^Bet \d+ gold/.test($('notice').textContent))notice('');
      refresh=1;
    }
    return;
  }
  if(caineDevice(hover)&&engine._u7_fp_flag(0x1d0)&&mixingFormula(lastScene.objects))
    return notice('Wait for the vial to fill.');
  if(!pickup&&!state.combat&&truthShutter(hover))return notice('Look for the lever on the west wall.');
  if(fieldWarning(hover))return notice(fieldWarning(hover));
  if(!pickup&&!state.combat&&hover.shape===233)return notice('Step onto the platform');
  if(hover.party&&pickup)return openPack(hover.id);
  // The rescue reminder in 02da has no branch for a child already home.
  if(!pickup&&hover.shape===730&&!state.map&&!state.dungeon&&journal.rikyResting(hover,lastScene.objects))
    return notice('Riky is resting in his cradle.');
  if(hover.downed&&!hover.hostile)
    return notice(relicName(hover)+' is unconscious · '+(state.combat?$('neutralAttack').textContent+' to attack':'C for combat'));
  if(!pickup&&hover.asleep&&!hover.hostile&&!state.combat)
    return notice(hover.npc===150?'The mage is deep in an enchanted sleep.':relicName(hover)+' is asleep · K to wait');
  if(hover.party&&state.combat)return notice('Press R for '+hover.name+'’s inventory.');
  if(!pickup&&dragonAudience(state,hover,engine)){
    const item=packOf().items.find(i=>i.shape===707&&i.slot===3);
    if(!item)return notice('Equip the Black Sword first.');
    release();
    return packAction('use',item.id,-1,item);
  }
  if(!pickup&&hover.actor&&(state.combat||hover.hostile)) {
    if(!hover.hostile)return notice(hover.asleep?relicName(hover)+' is asleep · '+$('neutralAttack').textContent+' to attack':'Leave combat with C to speak.');
    if(canFight()&&fight.begin('use',state,hover))fight.release('use',state,hover);
    return;
  }
  if(pickup&&!state.map&&!state.combat&&hover.shape===718){
    const reward=courageReward(hover,lastScene.objects);
    if(reward){
      release();
      return performRite({verb:'take',on:reward});
    }
  }
  if(!state.combat&&workshopVictim(hover)&&inspecting===hover.id){
    const crystal=pickup&&sceneCrystal(hover,lastScene.objects);
    inspecting=0;
    if(crystal){
      const dx=crystal.x-state.x,dz=crystal.y-state.y;
      pointCamera(Math.atan2(dx,-dz),0,{range:Math.hypot(dx,dz),height:1.38,item:crystal.id});
      notice('Crystal ball · '+round(Math.hypot(dx,dz))+' tiles');
    }
    return;
  }
  if(pickup&&!state.combat&&hover.sign?.text&&penumbraPlaque(hover))return openPack(0,null,hover);
  const product=pickup&&!state.combat&&textilePickup(hover);
  if(product)return performRite({verb:'take',on:product});
  if(pickup&&!hover.movable){notice('You cannot carry that.');return;}
  release();
  const gateway=!pickup&&!state.combat&&blackGateState(hover,lastScene);
  if(gateway){
    if(gateway!=='open')return notice('The Gate is protected.');
    const wand=questTool(771);
    if(wand)return packAction('use',wand.id,-1,wand);
    return notice(engine._u7_fp_party_has(771,-1,-1)?
      'Move the wand into your own inventory first.':'Walk through the Gate to leave Britannia.');
  }
  const lab=!pickup&&labAtTarget();
  const rite=!pickup&&riteAtTarget(true);
  if(rite&&!rite.craft)return performRite(rite,held);
  const socket=!pickup&&offeringAtTarget();
  if(socket){
    if(socket.filled)return notice(socket.name+' already in place');
    if(socket.occupied){
      if(engine._u7_fp_take(socket.occupied.id))take=socket.occupied;
      return;
    }
    const pack=packOf();
    for(const member of [pack,...pack.party.filter(p=>p.id).map(p=>packOf(p.id))]){
      const items=possessions(member?.items??[]).map(row=>row.item);
      if(member===pack&&[981,726,955].includes(socket.shape))items.push(...(pack.shared??[]));
      const item=placeOffering(socket,items,engine._u7_fp_place);
      if(item){placementPending=item;return;}
    }
    if(!engine._u7_fp_party_has(socket.shape,socket.frame,-1))return notice(socket.name+' needed');
    if(socket.hint)return notice('Move closer and leave the '+(socket.shape===726?'floor beside the Core':'top of the Core')+' clear.');
    return notice(socket.shape===604?'Stand beside the mark and leave it clear.':'Move closer to the pedestal with the '+socket.name.toLowerCase()+'.');
  }
  if(lab){
    if(lab.count===4&&!lab.wrong){
      engine._u7_fp_use(lab.burner.id);
      refresh=1;
    }else{
      const pack=packOf();
      const items=[pack,...pack.party.filter(p=>p.id).map(p=>packOf(p.id))]
        .flatMap(member=>possessions(member?.items??[]).map(row=>row.item));
      const {item,error}=fitBottle(lab,items,(...args)=>engine._u7_fp_place(...args,0),state);
      if(item)placementPending=item;
      else notice(error);
    }
    return;
  }
  // Penumbra's five clues are static on read. The offering trigger is
  // separate. Leave other plaques' scripted interactions intact.
  if(!pickup&&!state.combat&&hover.sign?.text&&(!hover.sign.plaque||penumbraPlaque(hover))) {
    readingSign=readingSign?0:hover.id;
    return;
  }
  if(!pickup&&!state.combat&&markedStone(hover)){
    pauseForMenu();
    deskViewer=openStoneDialog({stones:[hover],atlas,onClose(){
      deskViewer=null;
      returnToWorld();
    }});
    return;
  }
  if(!pickup&&!state.combat&&stationeryDetail(hover))return examineStationery(hover,stationeryDetail(hover));
  if(!pickup&&!state.combat&&(sawmillVictim(hover)||hearthStatus(hover))){
    inspecting=inspecting===hover.id?0:hover.id;
    if(inspecting&&sawmillVictim(hover))journal.examinedVictim(sawmillVictim(hover));
    return;
  }
  if(pickup||takeOnUse(hover)&&!state.combat) {
    if(engine._u7_fp_take(hover.id))take=hover;
  } else {
    const post=gateConversation(state,hover),speakerId=post?.speaker?.id;
    if(post&&!speakerId)return notice('No guard is at the gate.');
    dialogue.targetId=speakerId??(hover.actor?hover.id:null);
    const used=engine._u7_fp_use(hover.id,speakerId??0);
    // This fixed picture has no inventory. Offer the nearby crystal
    // after sending the original use event to the game.
    if(used&&!state.combat&&workshopVictim(hover))inspecting=hover.id;
    if(used&&hover.shape===788&&hover.x===2183&&hover.y===1954)shutterUntil=performance.now()+1800;
    // Preserve the full native activation, including the cow's party barks.
    if(used&&canGreet(state,hover,view.clearTo))view.greet(hover,elapsed);
    if(used&&hover.shape===840)carpetUse={since:elapsed};
    tryingLock=!!(used&&!post&&hover.locked&&!state.combat&&!(hover.shape===798&&hover.quality===1));
    usingOrb=!!used&&hover.shape===785;
    usingWool=!!used&&hover.shape===653;
  }
  refresh=performance.now()+200;
}
function gameKeyDown(event) {
  if((host||guest)&&event.code==='F7'&&!returning){
    event.preventDefault();
    event.stopImmediatePropagation();
    if(!event.repeat)multiplayer.toggleVoice();
    return;
  }
  if(multiplayer.active||returning)return;
  if(crewPicker)return crewPicker.keydown(event);
  if(gatePicker)return gatePicker.keydown(event);
  if((host||guest)&&event.code==='F6'){
    event.stopImmediatePropagation();event.preventDefault();
    if(event.repeat)return;
    if($('atlas').open&&!$('openCrew').hidden)return $('openCrew').click();
    return openCrew();
  }
  if((host||guest)&&event.code==='KeyO'&&$('atlas').open&&!$('openPlayerGate').hidden){
    event.stopImmediatePropagation();event.preventDefault();
    if(!event.repeat)$('openPlayerGate').click();
    return;
  }
  if(remote.owned){
    event.preventDefault();
    event.stopImmediatePropagation();
    return;
  }
  if(guest){
    if(event.metaKey||event.altKey)return;
    if(remote.active)return remote.key(event);
    if(company.key(event))return;
    if(company.advancing){
      event.preventDefault();
      event.stopImmediatePropagation();
      if(!event.repeat&&event.code==='Escape')company.stop();
      return;
    }
    if(guestBrowsing()){
      event.stopImmediatePropagation();
      if(event.code==='F5'||event.code==='F9')event.preventDefault();
      if($('atlas').open&&!event.repeat&&(event.code==='KeyJ'||event.code==='KeyM')){
        event.preventDefault();
        const nearby=event.code==='KeyJ';
        if(nearby!==$('atlas').classList.contains('local')&&!$('localMap').disabled)
          return atlas.showPage(nearby);
        $('atlas').close();returnToWorld();
      }
      return;
    }
    if(inventory)return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if(event.repeat)return;
    if(event.code==='KeyV'&&ready)return state.ship?view.toggleDeckView():view.togglePerson();
    if(placing){
      if(event.code==='Escape')cancelPlacement();
      else if(event.code==='KeyE')guestPlace();
      return;
    }
    if(event.code==='Escape'||event.code==='KeyH')return multiplayer.open();
    if(state.ship&&event.code==='KeyE')
      return state.ship.pilot===guest.slot?crewAction('stop',state.ship):openCrew();
    if(state.ship&&['KeyG','KeyX','KeyU','KeyB','KeyL','KeyR','KeyK','KeyO'].includes(event.code))
      return notice('Press F6 for crew or disembark first.');
    if(state.ship&&event.code==='KeyQ'&&state.ship.pilot===guest.slot){autoWalk=!autoWalk;return;}
    if(event.code==='KeyE'&&vehiclePart(hover))return crewAction('pilot',hover);
    if(event.code==='KeyB'||event.code==='KeyL')return guestAction(26,event.code==='KeyL');
    if(event.code==='KeyM'&&event.shiftKey){
      showCaveMap=!showCaveMap;
      return notice('Underground map · '+(showCaveMap?'On':'Off'));
    }
    if(event.code==='KeyJ'||event.code==='KeyM')return openAtlas(event.code==='KeyJ');
    if(event.code==='KeyN')return openJournal();
    if(event.code==='KeyO')return openPlayerTravel();
    if(event.code==='KeyK')return openParty();
    if(event.code==='KeyI')return guestAction(22);
    if(event.code==='KeyR')return guestAction(event.shiftKey?3:21);
    if(event.code==='KeyE')return guestAction(20);
    if(event.code==='KeyU')return guestAction(12);
    if(event.code==='KeyG')return guestAction(25);
    if(event.code==='F5'||event.code==='F9')return notice('Only the host can save or load the game.');
    if(event.code==='KeyX')return guestAction(1);
    input.add(event.code);
    return;
  }
  waypointTurn=null;
  if(confirmSpell&&shortcutIndex(event.code)!==confirmSpell.index)confirmSpell=null;
  const code=event.code;
  if(finishers.active){
    event.preventDefault();
    event.stopImmediatePropagation();
    if(!event.repeat&&['Escape','F8','Space'].includes(code))finishers.skip();
    return;
  }
  if(engine.u7Exited||event.metaKey||event.altKey)return;
  if(stonePicker?.open)return stonePicker.keydown(event);
  if(shopDialog)return shopDialog.key(event);
  if($('displayOptions').open){
    if(code==='Escape'&&event.repeat)event.preventDefault();
    event.stopImmediatePropagation();
    return;
  }
  // The desktop player owns its window. Keep movement responsive when
  // the player is holding Ctrl to strike, without intercepting browser keys.
  if(event.ctrlKey&&!(player&&state?.combat&&canFight()&&/^Key[WASD]$/.test(code)))return;
  if(code!=='KeyE')pumping=workFocus=null;
  if(!playing) {
    if($('introMovie').open||$('updates').open)return;
    if(code==='F9'&&!$('loadGame').hidden&&!$('help').open&&!adventure.open){event.preventDefault();openSaves();}
    return;
  }
  if(saves.blocking){event.stopImmediatePropagation();event.preventDefault();return;}
  if(code==='F8'&&cinematics.active&&!paused&&!inventory&&!native){
    event.preventDefault();
    if(!event.repeat)cinematics.skip();
    return;
  }
  if(deskViewer?.open){
    if(code!=='F5'&&code!=='KeyE')return deskViewer.keydown(event);
    event.stopImmediatePropagation();event.preventDefault();
    if(!event.repeat){
      deskViewer.close();
      if(code==='F5')quickSave();
    }
    return;
  }
  if(company.key(event)){
    if(code==='F5'&&!event.repeat)quickSave();
    return;
  }
  if(company.advancing) {
    event.stopImmediatePropagation();event.preventDefault();
    if(!event.repeat&&['Escape','KeyK','F5'].includes(code)){
      company.stop();notice(host?'Everyone is awake':'Wait stopped');
      if(code==='F5')saveWhenReady=true;
    }
    return;
  }
  if(inventory) {
    if(code==='F5'){
      event.stopImmediatePropagation();event.preventDefault();
      if(!event.repeat&&!inventoryAction&&!targeting){closePack();quickSave();}
    }
    return;
  }
  if(paused){
    if($('help').open||$('atlas').open) {
      event.stopImmediatePropagation();
      if(code==='Escape'&&event.repeat)event.preventDefault();
      if(code==='F9'&&$('help').open&&!$('manageSaves').hidden&&!event.repeat){
        event.preventDefault();savesFromHelp();return;
      }
      if(code==='F5'){
        event.preventDefault();
        if(event.repeat)return;
        const panel=$('help').open?$('help'):$('atlas');
        panel.addEventListener('close',()=>{
          if(state?.boarding||carpetUse)saveWhenReady=true;
          else if(dialogue.active||waiting||state?.locked||opening||targeting)
            notice(saveBlocked);
          else quickSave();
        },{once:true});
        panel.close();
        return;
      }
      // close events arrive on a later frame. Resume on the keypress so
      // the next input (often C or a guard) reaches the game immediately.
      if(!event.repeat&&code==='KeyH'&&$('help').open){
        $('help').close();
        returnToWorld();
      }
      if(!event.repeat&&$('atlas').open&&(code==='KeyJ'||code==='KeyM'&&!event.shiftKey)){
        const nearby=code==='KeyJ';
        if(nearby!==$('atlas').classList.contains('local')&&!$('localMap').disabled)
          return atlas.showPage(nearby);
        $('atlas').close();
        returnToWorld();
      }
      if(code==='KeyP'&&$('atlas').open&&!event.repeat&&!$('followRoute').hidden)$('followRoute').click();
    }
    return;
  }
  if(native&&code!=='Tab')return;
  event.stopImmediatePropagation();event.preventDefault();
  if(event.repeat)return;
  if(mouseWalk&&/^(Key[WASDVERZQPGCY]|Space|Escape)$/.test(code))stopMouseWalk();
  // If the browser also drops pointer lock, handle this press only once.
  if(code==='Escape'&&document.pointerLockElement===canvas)mouse.suspend();
  if(/^Key[WASD]$/.test(code))mouse.request();
  if(state?.wizardEye) {
    if(state.vision){
      if(['Escape','Space','Enter','KeyE'].includes(code))engine._u7_fp_continue();
      else if(code.startsWith('Arrow')||code==='KeyZ')input.add(code);
    }else if(code==='Escape'){release();key(27);}
    else if(/^(Key[WASDZ]|Arrow)/.test(code))input.add(code);
    return;
  }
  if(code==='F5'&&(state?.boarding||carpetUse)) {
    saveWhenReady=true;
    notice(state.ship?.carpet||carpetUse?'Saving after the carpet settles.':'Saving once everyone is seated.');
    return;
  }
  if(code==='F5'&&(dialogue.active||waiting||state?.locked||opening)&&!jumping) {
    notice(saveBlocked);
    return;
  }
  if(targeting) {
    if(stoneSpell(aimedSpell))return;
    if(code==='Escape')engine._u7_fp_cancel_target();
    else if(usingOrb&&/^Digit[1-8]$/.test(code))aimOrb(Number(code.slice(-1))-1);
    else if(usingOrb&&code==='KeyP'){
      if(!canNavigate(state))return notice(sextantHint);
      const route=markGate(destination());
      if(route)aimOrb(route.index);
      else notice('No direct gate for this route.');
    }
    else if(!usingOrb&&/^Digit[1-9]$/.test(code)){
      const who=state.companions?.[Number(code.slice(-1))-1];
      const inRange=who?.near||aimedSpell>=0&&who?.spellReach&&Math.hypot(who.dx,who.dy)<=state.targetRange;
      if(!inRange||!engine._u7_fp_target(who.id,0,0))notice('That party member is out of reach.');
    }
    else if(code==='KeyE'||code==='Enter'||code==='Space')chooseTarget();
    else if(code==='KeyR'&&!usingOrb)chooseTarget(true);
    else if(code==='KeyI'&&!usingOrb)openPack();
    else if(code.startsWith('Arrow')||code==='KeyZ')input.add(code);
    return;
  }
  if(state?.recovery&&!dialogue.active&&!waiting){
    if(code==='F9')openSaves();
    else if(code==='KeyH'||code==='Escape')help();
    return;
  }
  if(vehicleRoute?.docking&&(code==='KeyL'||code==='KeyT'&&!state.combat)){
    if(code==='KeyL')release();
    return;
  }
  if(travelling()&&!dialogue.active&&!waiting){
    if(code==='KeyT'&&(!state.combat||travel.active)){
      if(travel.active)travel.stop();
      else travel.start(state);
      showTravel();
      return;
    }
    // Only a deliberate stop or taking over movement interrupts travel.
    // Media keys can arrive from the desktop as "Unidentified".
    if(code==='KeyQ'||code==='KeyP'&&(followingRoute()||quickPending))return release();
    if(/^Key[WASD]$/.test(code)||code==='Escape'||code==='Space'&&!state.ship)release();
  }
  // A second use can replace the native transfer result before the next
  // frame reads it. Leave movement, camera control and queued saves live.
  if(quickPending&&!dialogue.active&&code!=='Escape'){
    if(code==='F5')saveWhenReady=true;
    else if(/^(Key[WASDZ]|Arrow|Shift)/.test(code))input.add(code);
    return;
  }
  if(code==='Tab'){if(!jumping&&!placementPending){cancelPlacement();toggleClassic();}return;}
  if(skipping) {
    if(code==='Escape')stopAdvance();
    return;
  }
  if(placing) {
    if(code==='Escape'||code==='KeyG')return cancelPlacement();
    if(code==='KeyE'||code==='Enter')return confirmPlacement();
    if(!/^(Key[WASDZFIJMHN]|Arrow|Shift|F5$)/.test(code))return;
  }
  if(code==='Escape'&&(readingSign||inspecting)){readingSign=inspecting=0;return;}
  if(opening&&!dialogue.active&&['Space','Enter','KeyE'].includes(code))return advanceOpening();
  if(code==='KeyF'&&!dialogue.active){
    return display.toggle();
  }
  if(dialogue.active) {
    const idx=options.indexOf(event.key.toLowerCase());
    if(['ArrowDown','ArrowRight'].includes(code))highlight(selection+1);
    else if(['ArrowLeft','ArrowUp'].includes(code))highlight(selection-1);
    else if(code==='Space'&&spaceChoice>=0)answer(spaceChoice);
    else if(code==='Enter'||code==='KeyE'&&!engine.fpAnswers.length)answer(selection);
    else if(idx>=0&&idx<engine.fpAnswers.length)answer(idx);
    else if(code==='Escape'){dialogue.voice?.stop();key(27);}
    return;
  }
  if(code==='KeyH'||code==='Escape'&&!waiting&&!state?.locked&&!opening)return help();
  if(code==='F9')return openSaves();
  if(!state?.ready)return;
  let spellState=state;
  const shortcut=shortcutIndex(code);
  if(state.locked) {
    // The spellbook or targeting loop can close between two frames.
    // Use the live mana and lock state for a quick return to casting.
    if(code!=='KeyB'&&code!=='KeyO'&&code!=='KeyL'&&shortcut<0)return;
    spellState=stateFromEngine(0);
    if(!spellState.ready||spellState.locked||spellState.spellPending||spellState.spellbook)return;
  }
  if(placementPending&&code!=='F5')return;
  if(code==='KeyM'&&event.shiftKey){
    showCaveMap=!showCaveMap;
    applyPreferences();
    return notice('Underground map · '+(showCaveMap?'On':'Off'));
  }
  if(code==='Space'&&state.ship?.carpet&&!state.boarding){
    if($('notice').textContent.includes('Hold Space to look down'))notice('');
    input.add(code);
    return;
  }
  if((code==='KeyE'||code==='KeyR'&&canPlayOnArrival())&&(walker.running||planning)&&!state.dungeon&&journal.contact&&!destination()?.channel){
    const request=code==='KeyR'?-144:journal.contact;
    talkOnArrival=talkOnArrival===request?null:request;
    showTravel(arrivalPrompt());
    return;
  }
  if(code!=='KeyE'&&code!=='F5'&&!(code==='KeyR'&&greeting?.npc===144))greeting=null;
  if(host&&code==='KeyE'&&!waiting&&!state.boarding){
    if(state.ship?.pilot!=null)return state.ship.pilot===0?crewAction('stop',state.ship):openCrew();
    if(!state.ship&&vehiclePart(hover))return crewAction('pilot',hover);
  }
  if(state.ship?.pilot>0&&['KeyP','KeyQ','KeyL'].includes(code))return openCrew();
  if(state.ship?.cart&&code==='KeyP')return notice('Use WASD to drive the cart or Q to cruise.');
  if(code==='KeyL'&&state.ship&&!state.ship.carpet&&!state.ship.cart&&!waiting&&!state.boarding)return disembark();
  if(jumping) {
    if(code==='F5')saveWhenReady=true;
    if(/^(Key[WASDZ]|Arrow|Shift)/.test(code))input.add(code);
    return;
  }
  if(state.ship) {
    if(code==='KeyV')return view.toggleDeckView();
    if(code==='KeyL'&&state.ship.carpet)return followRoute(true);
    if(['KeyG','Space','KeyC','KeyR'].includes(code))return notice(state.ship.carpet?'Land with E to go on foot.':'Furl the sails with E to move about the deck.');
  }
  if(code==='KeyV') {
    const mode=view.togglePerson();
    notice(mode==='isometric'?(state.combat?'Isometric · Right mouse to guard · Scroll to zoom':
      'Isometric · Click ground to walk · Hold right mouse to steer · Scroll to zoom'):
      mode==='third'?'Third person · V to switch':'First person · V to switch');
    return;
  }
  if(shortcut>=0)return useShortcut(shortcut,spellState);
  if(code==='KeyL'&&canFight(spellState)){
    const error=castBookmark(engine,spellState);
    if(error)return notice(error);
    release();lastRead=0;
    return;
  }
  if(canFight()&&code==='KeyY')return toggleFocus();
  if(canFight()&&code==='KeyU'&&view.focused)return switchFocus();
  if(code==='KeyU'&&hover?.magicLock&&hover.door&&!state.combat&&canFight()){
    const live=stateFromEngine(0);
    if(!canFight(live)||live.combat||live.spellPending||live.spellbook||directSpell)return;
    const prompt=unlockPrompt(hover,lastScene.objects,spellStatus(engine,unlockMagic));
    if(!prompt.cast)return notice(prompt.hint);
    const error=castShortcut(engine,live,unlockMagic);
    if(error)return notice(error);
    directSpell={id:hover.id,spell:unlockMagic};
    release();lastRead=0;
    return;
  }
  if(code==='KeyU'&&canFight()&&!state.combat&&hover?.npc===150&&hover.asleep&&engine._u7_fp_party_has(340,4,-1))
    return useOnTarget({shape:340,frame:4,target:hover.id});
  if(code==='KeyU'&&!state.ship&&!state.combat&&canFight()&&(textileRecipe(hover)||bakingRecipe(hover))){
    const prompt=riteAtTarget(true);
    if(!prompt)return;
    const {item,label}=prompt;
    if(!item)return notice(label);
    release();
    // Water asks on a later usecode tick. The engine retains and
    // revalidates the exact flour pile through that short delay.
    const delayed=item.shape===810;
    const queued=delayed?engine._u7_fp_use_tool(item.id,hover.id):engine._u7_fp_quick_item(verbs.use,item.id);
    if(!queued)return notice('Finish your current action first.');
    quickPending={verb:'use',name:label,on:delayed?undefined:hover.id,ritual:true};
    if(hover.shape===651||hover.shape===261)quickPending.station=hover;
    refresh=1;
    return;
  }
  if(code==='KeyU'&&canFight()&&hiveTarget(state,hover,view.focused)){
    const gift=carriedSmoke();
    if(gift){
      release();
      return packAction('use',gift.id,-1,gift);
    }
  }
  if(code==='KeyU'&&hover?.pickable&&!state.combat&&!state.ship&&!waiting&&!opening&&!take&&!placementPending){
    if(tryingLock)return;
    if(hover.matchingKey)return interact(false,true);
    release();
    const before=engine._u7_fp_pick_count();
    tryingLock=!!engine._u7_fp_pick_lock(hover.id);
    if(tryingLock)picksBefore=before;
    refresh=1;
    return;
  }
  if(canFight()&&code==='KeyX'){fight.begin(code,state,hover);return;}
  if(canFight()&&code==='KeyT'&&state.combat){fight.raise(code,view.yaw);return;}
  if(code==='Space'&&!waiting&&!opening)return jump();
  if(code==='KeyJ'||code==='KeyM')return openAtlas(code==='KeyJ');
  if(code==='KeyK')return openParty();
  if(code==='KeyN')return openJournal();
  if(code==='KeyP')return followRoute();
  if(code==='KeyO'&&!opening&&!waiting&&!take&&!state.loot){
    if(event.shiftKey&&engine._u7_fp_flag(4)){
      if(state.ship)return notice('Step ashore to use the hourglass.');
      if(state.combat)return notice('Leave combat to call the Time Lord.');
      if(!canFight(spellState)||state.vision)return;
      const glass=findQuestItem(839,packOf)?.item;
      if(!glass)return notice('No one is carrying the enchanted hourglass.');
      release();
      return packAction('use',glass.id,-1,glass);
    }
    if(host&&!event.shiftKey&&hasGateTarget(state))return openPlayerTravel();
    return useOrb(carriedOrb());
  }
  if(code==='KeyQ'&&!opening&&!waiting) {
    steer(null);
    autoWalk=true;
    showTravel(state.ship?state.ship.carpet?'Auto-fly':state.ship.cart?'Auto-drive':'Auto-sail':'Auto-walk');
    lastStep=elapsed;
    return;
  }
  if(code==='KeyG'&&!waiting&&!opening&&!take){
    // Keep the deliberate attack modifier away from browser shortcuts.
    // G still moves loose objects, including while a weapon is drawn.
    if(!player&&state.combat&&canFight()&&!hover?.movable){
      input.add(code);
      return;
    }
    return beginPlacement(hover,true);
  }
  if(code==='KeyE'||code==='KeyR')return interact(code==='KeyR',code==='KeyE');
  if(code==='KeyI')return openPack();
  if(code==='KeyB')return engine._u7_fp_has_book()?key(98):notice('No one in the party is carrying a spellbook.');
  if(code==='F5') {
    cancelPlacement();
    return quickSave();
  }
  if(code==='KeyC'){
    release();
    if(!state.combat)requestCombat();
    else key(99);
    return;
  }
  if(code==='Escape'){release();key(27);return;}
  input.add(code);
}
window.addEventListener('keydown',gameKeyDown,true);
window.addEventListener('keyup',event=>{
  if(multiplayer.active)return;
  if(event.code==='KeyE')pumping=null;
  input.delete(event.code);
  if(event.code==='KeyX'||event.code==='KeyT'){
    if(canFight())fight.release(event.code,state,hover);
    else fight.cancel();
  }
  if(playing&&!native&&!paused)event.stopImmediatePropagation();
},true);
function canMouseWalk(){
  const available=guest?ready&&!guestBrowsing()&&!inventory&&!remote.active&&!multiplayer.active&&!placing&&
    !guest.pending&&!state.follow&&!state.locked&&!state.paused:canFight();
  return mouse.active&&view?.isometric&&view.reticle&&available&&!state.combat&&!state.vision&&
    !state.boarding&&!state.loot&&!document.hidden&&!cinematics.active&&!input.has('KeyZ')&&
    !input.has('KeyW')&&!input.has('KeyA')&&!input.has('KeyS')&&!input.has('KeyD');
}
function stopMouseWalk(){
  if(!mouseWalk)return;
  mouseWalk=null;
  steer(null);
  stopMovement();
}
const sprintHeld=()=>input.has('ShiftLeft')||input.has('ShiftRight');
function walkToPointer(){
  if(state.map)return notice('Use WASD or hold the right mouse button to walk on this map.');
  const goal=view.walkTarget(state);
  if(!goal){
    if(view.walkBearing!=null)notice('Choose open ground or move closer.');
    return;
  }
  if(goal.x===state.x&&goal.y===state.y&&goal.z===state.z)return;
  const steps=walker.groundPath(state,goal);
  if(!steps)return notice('No clear path there.');
  pumping=workFocus=greeting=waypointTurn=null;
  // A click commits to the displayed pace. Looking at another tile
  // changes direction and pace only while holding the right button.
  mouseWalk={steps,goal,pace:sprintHeld()?1:view.reticle.pace,from:state,since:elapsed};
}
let combatClick=false;
const mouse=mouseLook(canvas,{
  desktop:window.ultimaRelativeMouse?player:undefined,
  // Some browsers consume Esc to unlock the pointer before it reaches the game.
  escape:()=>gameKeyDown(new KeyboardEvent('keydown',{code:'Escape',key:'Escape'})),
  dragStart(button){if(button===0)fight.cancelPress('left');},
  enabled:()=>playing&&ready&&!multiplayer.active&&!guestBrowsing()&&!returning&&!inventory&&!paused&&!native&&!reading()&&!engine.u7Exited&&!skipping&&!company.advancing&&$('failure').hidden,
  turn(dx,dy) {
    if(finishers.active||!dx&&!dy)return;
    waypointTurn=null;
    pumping=workFocus=null;
    greeting=null;
    manualLook=elapsed+2.3;
    // Steering the arrow never turns the camera. Aiming on the road
    // must not opt out of the next scripted discovery shot.
    dialogue.lookAround=!view.reticle||inConversation();
    const speed=Number($('speed').value)*.00022*(input.has('KeyZ')?.53:1);
    view.look(dx*speed,dy*speed*(!view.reticle&&$('invert').checked?-1:1));
  },
  click(event) {
    if(remote.owned)return;
    if(guest&&remote.active)return remote.advance(event.shiftKey);
    if(guest)return placing?guestPlace():guestAction(hover?.hostile?1:20);
    if(state?.vision)return engine._u7_fp_continue();
    if(followingRoute()&&!canMouseWalk()){release();return;}
    if(combatClick){
      combatClick=false;
      if(!mouse.active&&canFight())mouse.start(event);
      return;
    }
    if(dialogue.active)return continuePage();
    if(opening)return advanceOpening();
    if(mouse.active||placing||targeting&&usingOrb){
      if(travelling()&&canMouseWalk())release();
      stopMouseWalk();
      return interact(false,false,true);
    }
    mouse.start(event);
    notice('Mouse look on · Esc for menu');
  },
  release
});
// Check once per frame, after any follow-up panel has had time to open.
function updateMouse(){
  if(ready)mouse.update(state?.ready&&!opening&&!inConversation()&&!numbers.open&&!state.recovery&&
    (targeting||state.wizardEye||!openingItem&&!waiting&&!state.locked&&!state.gump&&!state.dialog));
}
// Pointer lock delivers ordinary mouse events even when no pointer events
// are dispatched. Listen for the release outside the canvas as well.
canvas.addEventListener('mousedown',event=>{
  confirmSpell=null;
  if(event.button===2&&canMouseWalk()){
    if(travelling())release();
    stopMouseWalk();
    pumping=workFocus=greeting=waypointTurn=null;
    mouseWalk={held:true};
    return;
  }
  if(event.button===0||event.button===1)stopMouseWalk();
  if(event.button===1&&canFight()){event.preventDefault();return toggleFocus();}
  if(event.button===0)combatClick=false;
  if(!canFight()||!state.combat&&!(mouse.active&&hover?.hostile))return;
  if(event.button===0) {
    combatClick=true;
    if(!player&&event.ctrlKey&&hover?.actor&&!hover.hostile&&!hover.party){
      notice('Release Ctrl. Hold G and click to attack.');
      return;
    }
    const force=hover?.actor&&!player?input.has('KeyG'):event.ctrlKey;
    fight.begin('left',state,hover,force);
  } else if(event.button===2&&state.combat)fight.raise('right',view.yaw);
},true);
window.addEventListener('mouseup',event=>{
  if(event.button!==0&&event.button!==2)return;
  if(event.button===2&&mouseWalk?.held)stopMouseWalk();
  if(canFight())fight.release(event.button===0?'left':'right',state,hover);
  else fight.cancel();
},true);
canvas.addEventListener('pointercancel',()=>{stopMouseWalk();fight.cancel();});
function switchFocus(){
  if(!view.switchFocus(state))return notice('No other enemy in sight.');
  fight.cancel();
  hover=null;
}
window.addEventListener('blur',()=>{pumping=workFocus=null;freeMouse();stopAdvance();openingLines.clear();});
// Chrome handles Ctrl+W before the game can consume the movement key.
// Give the player a chance to stay if they close the tab during a fight.
window.addEventListener('beforeunload',event=>{
  if(!playing||guest||engine.u7Exited||!state?.combat)return;
  event.preventDefault();
  event.returnValue=true;
});
canvas.addEventListener('wheel',event=>{
  if(finishers.active)return event.preventDefault();
  if(targeting&&usingOrb)return turnOrb(event);
  if(view?.focused&&canFight()&&!event.ctrlKey&&!event.metaKey){
    event.preventDefault();
    if(elapsed>=nextSwitch){switchFocus();nextSwitch=elapsed+.24;}
    return;
  }
  if(view?.reticle&&!paused&&!placing&&!targeting&&!event.ctrlKey&&!event.metaKey){
    event.preventDefault();
    view.zoomIsometric(Math.sign(event.deltaY));
    return;
  }
  if(!placing||paused||event.ctrlKey||event.metaKey)return;
  event.preventDefault();
  view.nudgePlacement(-Math.sign(event.deltaY));
},{passive:false});
let nextSwitch=0;
canvas.oncontextmenu=e=>e.preventDefault();
engine.canvas.oncontextmenu=e=>e.preventDefault();
const axis=(a,b)=>Number(input.has(a))-Number(input.has(b));
function mouseMovement(run){
  if(mouseWalk.held){
    const bearing=view.walkBearing;
    if(bearing==null){steer(null);return [0,0,0,0];}
    return [...steer(state,bearing),run||view.reticle.pace,0];
  }
  // Keep a click fixed in world space while the camera follows the
  // Avatar. Only advance after Exult confirms the expected tile.
  const at=p=>p.x===state.x&&p.y===state.y&&p.z===state.z;
  const {steps,goal,from}=mouseWalk;
  if(!at(from)){
    if(!at(steps[0])||at(goal)){mouseWalk=null;return [0,0,0,0];}
    steps.shift();
    mouseWalk.from=state;
    mouseWalk.since=elapsed;
    // A passerby or a closing door can change the next step mid-walk.
    const next=steps[0];
    if(engine._u7_fp_footing(next.x,next.y,state.z)!==next.z)
      mouseWalk.steps=walker.groundPath(state,goal);
  }
  if(!mouseWalk.steps||elapsed-mouseWalk.since>.8){
    mouseWalk=null;
    notice('Path blocked.');
    return [0,0,0,0];
  }
  const next=mouseWalk.steps[0];
  return [next.x-state.x,next.y-state.y,run||mouseWalk.pace,0,1+state.x+4096*state.y];
}
function movement(jumping=false) {
  const run=Number(sprintHeld());
  if(mouseWalk)return mouseMovement(run);
  if(routeStep)return [routeStep.dx,routeStep.dy,routeStep.slow?0:run,Number(!!routeStep.maneuver)];
  const forward=autoWalk?1:axis('KeyW','KeyS'),right=axis('KeyD','KeyA');
  if(state.ship){
    if(state.ship.pilot>0)return [0,0,0,0];
    const {dx,dy,maneuver,stride}=helm.move(state,view.yaw,forward,right,lastScene);
    return [dx,dy,run,Number(maneuver),0,stride];
  }
  // A deliberate lock keeps W aimed at the foe and A/D circling it.
  const heading=view.focused?view.yaw:view.heading;
  const angle=round((heading+Math.atan2(right,forward))*4/PI)*PI/4;
  const step=autoWalk?steer(state,view.yaw):forward||right?[round(sin(angle)),round(-cos(angle))]:[0,0];
  if(!jumping&&!autoWalk&&!view.focused&&forward===1&&!right){
    const align=boardingStep(state,lastScene,...step,engine._u7_fp_footing);
    if(align)return [...align,0,0,1+state.x+4096*state.y];
  }
  const approach=!jumping&&!!view.focused&&!autoWalk&&forward===1&&!right&&!state.ranged;
  const [x,y]=approach?
    approachStep(state,view.focused,step,engine._u7_fp_footing):step;
  return [x,y,run,Number(approach)];
}
function jump() {
  if(take||state.loot)return;
  const [x,y,run]=movement(true);
  const hop=!x&&!y&&!run&&loftHop(state,lastScene?.objects,view.yaw);
  const result=engine._u7_fp_jump(x,hop?-1:y,run);
  if(result<0)notice(jumpErrors[-result]);
  if(result!==1)return;
  fight.cancel();
  if(jumpErrors.includes($('notice').textContent))$('notice').textContent='';
  jumping=true;
  stopMovement();
  hover=null;
}
function control(dt) {
  if(mouseWalk&&!canMouseWalk())stopMouseWalk();
  if(!state||state.recovery||native||paused||inventory||company.advancing||!state.wizardEye&&!targeting&&(state.locked||waiting))return;
  const turnTime=dt*(input.has('KeyZ')?.4:1);
  view.look(axis('ArrowRight','ArrowLeft')*turnTime*1.9,axis('ArrowDown','ArrowUp')*turnTime*1.25);
  if(state.vision)return;
  if(targeting||jumping||openingItem&&travelling())return;
  if(waypointTurn!=null&&dt>0){
    if(state.combat||state.locked||elapsed<manualLook)waypointTurn=null;
    else{
      const turn=travelTurn(waypointTurn-view.yaw,dt,{arriving:true});
      view.faceRoute(turn,dt,false,0,state);
      if(Math.abs(turn)<.0001)waypointTurn=null;
    }
  }
  if(!canNavigate(state)&&(planning||walker.running||vehicleRoute&&!vehicleRoute.local&&!vehicleRoute.docking)){
    release();
    return notice(sextantHint);
  }
  if(walker.running||vehicleRoute){
    if([...input].some(code=>code.startsWith('Arrow')||code==='KeyZ'))manualLook=elapsed+2.3;
    const next=vehicleRoute?vehicleRoute.update(state,elapsed,vehicleRoute.docking?lastScene:lastScene?.objects):
      walker.update(state,destination(),elapsed,journal.routeQuest);
    if(next?.replan||next?.fork){followRoute(false,talkOnArrival,next);return;}
    if(!next||next.message){
      const fastWalk=travel.active&&!state.ship;
      const requested=talkOnArrival,contact=state.dungeon||destination()?.channel?null:journal.contact;
      let doorId;
      release();
      if(next?.turn==null&&next?.range===0)focusExhibit(destination());
      if(next?.turn!=null){
        const aim=doorwayAim(state,lastScene?.objects,next);
        doorId=aim.doorId;
        const person=next.door||next.winch||next.bank?null:contact;
        const stop=next.door||next.winch||next.bank?null:destination();
        const keeper=keeperTarget(stop);
        const focus=next.door||next.winch||person||keeper||studyTarget(stop);
        if(!focusExhibit(stop)){
          // A last-moment detour can leave the pin well off to one side.
          // Keep precise interaction targets ready for immediate use.
          if(fastWalk&&!focus&&!next.bank&&next.range>0)waypointTurn=aim.turn;
          else pointCamera(aim.turn,dt,{range:focus?aim.range:0,npc:person,winch:next.winch,keeper});
        }
      }
      if(next?.turn!=null&&!next.door&&!next.winch&&!next.bank&&contact){
        greeting={npc:contact,until:elapsed+3.5};
        if(requested&&Math.abs(requested)===contact){
          const person=state.objects.find(o=>isContact(o,contact));
          if(person&&!person.hostile&&person.hp>0&&person.z<state.skipLift&&walker.arrived(state,person)){
            hover=person;
            if(requested===-144){
              const play=towerPrompt();
              if(play?.key==='R')useOnTarget(play);
              else notice('Check the music box and Seance before playing.');
            }else interact();
            return;
          }
        }
      }
      const landing=next?.arrived&&landingHint(state,lastScene,engine._u7_fp_footing);
      if(landing)notice(landing+' · L to disembark');
      else if(next?.message&&next.message!==journal.caveLeg?.instruction)notice(next.message,doorId);
      return;
    }
    routeStep=next;
    if(next.survey)refresh=1;
    if(vehicleRoute?.docking&&travelLabel!==vehicleRoute.label)showTravel(vehicleRoute.label);
    if(next.sliding&&performance.now()-lastWorld>360)refresh=1;
    if(vehicleRoute&&next.approach)showTravel('Lining up · '+next.approach+(next.approach===1?' tile':' tiles'));
    if(elapsed>=manualLook&&next.bearing!=null)pointCamera(next.bearing,dt);
  }
  if(autoWalk&&elapsed-lastStep>1.2){
    if(travel.active)notice('Path blocked · Travel stopped');
    release();
  }
  const direction=movement();
  state.running=direction[2]>0;
  state.slowWalk=direction[2]<0;
  // Bind a checked cave, gangplank or final landing step to its starting tile.
  // Ordinary manual controls stay continuous.
  if(routeStep&&(state.dungeon&&walker.running||vehicleRoute?.docking&&!state.ship||
      state.ship?.carpet&&routeStep.slow))
    direction.push(1+state.x+4096*state.y);
  const signature=direction.join();
  if(signature!==lastMovement) {
    engine._u7_fp_move(...direction);lastMovement=signature;
  }
}

let compassHeading;
const marks=Array.from({length:72},(_,i)=>{
  const label=i%9===0;
  const el=document.createElement(label?'span':'i');
  if(label)el.textContent=['N','NE','E','SE','S','SW','W','NW'][i/9];
  $('scale').append(el);return el;
});
// The title fades to transparent, but until it is hidden it still
// suppresses tracked objectives. The opening uses this same banner.
function showPlace(name) {
  const panel=$('place');
  panel.querySelector('strong').textContent=name;
  panel.hidden=false;
  for(const animation of panel.getAnimations()){animation.cancel();animation.play();}
  clearTimeout(arrivalTimer);
  arrivalTimer=setTimeout(()=>panel.hidden=true,5000);
}
let seanceSurvey,boardingHint,lockSurvey,lockId,lockPrompt;
// The meters live for the whole session. Searching the entire document
// for them on every frame is expensive in the DirectX player's DOM.
const healthMeter=$('vitals').querySelector('.hp'),manaMeter=$('vitals').querySelector('.mp');
function setMeter(el,label,value,max){
  if(el.getAttribute('aria-label')===label)return;
  const fraction=Math.max(0,Math.min(100,value/Math.max(1,max)*100));
  el.style.setProperty('--fraction',fraction+'%');
  el.setAttribute('aria-label',label);
}
function setHudText(el,text){
  if(el.textContent!==text)el.textContent=text;
}
function setHudClass(el,name,enabled){
  // Happy DOM writes the class attribute even on a forced no-op toggle.
  if(el.classList.contains(name)!==!!enabled)el.classList.toggle(name,!!enabled);
}
function dialoguePortraits(){
  const speech=$('speech');
  const faces=!speech.hidden&&!skipping&&view.conversationFaces;
  if(!faces&&!speech.classList.contains('overhead'))return;
  const replying=faces&&dialogue.choosing;
  setHudClass(speech,'overhead',faces);
  setHudClass(speech,'replying',replying);
  const speaker=$('speakerPortrait'),avatar=$('avatarPortrait');
  const hideSpeaker=!faces?.model||!drawPortrait(speaker,faces.model,faces.actor,dialogue.face);
  const hideAvatar=!replying||!drawPortrait(avatar,faces.avatar,state.hero,0);
  if(replying)setHudText($('respondent'),state.hero.name||'Avatar');
  if(speaker.hidden!==hideSpeaker||avatar.hidden!==hideAvatar){
    speaker.hidden=hideSpeaker;
    avatar.hidden=hideAvatar;
    window.invalidateOverlay?.();
  }
}
function compass(){
  const degrees=(view.heading*180/PI%360+360)%360;
  if(degrees!==compassHeading)marks.forEach((mark,i)=>{
    const angle=(i*5-degrees+540)%360-180;
    const hidden=Math.abs(angle)>56;
    if(mark.hidden!==hidden)mark.hidden=hidden;
    if(!hidden)mark.style.left=50+angle*.93+'%';
  });
  compassHeading=degrees;
  return degrees;
}
function pointMarker(marker,info,degrees){
  const offset=(info.bearing*180/PI-degrees+540)%360-180;
  const left=50+Math.max(-39,Math.min(39,offset*.93))+'%';
  if(marker.style.left!==left)marker.style.left=left;
  setHudText(marker,offset<-42?'‹':offset>42?'›':'◆');
}
function hud() {
  if(host)multiplayer.labels(view,state);
  const conversing=inConversation();
  dialoguePortraits();
  showRecovery($('recovery'),waiting||conversing||targeting?null:state.recovery,hasRecovery&&canLoad(),state);
  // Casting briefly locks the actor during the incantation. Keep the
  // combat display steady while the spell plays, including at low FPS.
  const casting=castId>=0&&!waiting&&!state.gump;
  const locked=state.locked&&!casting;
  caveDial(state,view.heading,showCaveMap&&!locked&&!intro&&!opening&&!targeting&&!conversing&&
    !placing&&!waiting&&!state.loot&&!state.spellbook&&!company.advancing);
  shortcuts.update(elapsed,!locked&&!targeting&&!placing&&!opening&&!conversing&&
    !state.ship&&!state.wizardEye&&!company.advancing&&!state.loot&&!state.spellbook,state.combat);
  $('next').toggleAttribute('hidden',!opening||!!conversing||!!skipping);
  const overlay=$('hud');
  // A moving pointer need not change the name or action of the target.
  const reticle=$('reticle'),point=view.reticle;
  const left=point?point.x.toFixed(3)+'%':'',top=point?point.y.toFixed(3)+'%':'';
  if(reticle.style.left!==left||reticle.style.top!==top){
    const sight=$('fightSight');
    reticle.style.left=sight.style.left=left;
    reticle.style.top=sight.style.top=top;
  }
  showWalkArrow(reticle,state.combat?null:point,sprintHeld());
  setHudClass(overlay,'cinematic',cinematics.active||intro||quake?.opening||conversing||locked&&!targeting&&!state.wizardEye);
  setHudClass(overlay,'wizard-eye',state.wizardEye);
  setHudClass(overlay,'crystal-vision',state.vision);
  const degrees=compass();
  const town=placeAt(state),name=localPlace(state,town);
  if(!state.vision&&region!==name) {
    if(region&&!state.locked&&name!=='Britannia'&&name!=='Underground')showPlace(name);
    region=name;
  }
  const dest=destination(),info=route(state,dest);
  if(info?.arrived&&!state.ship)info.arrived=walker.arrived(state,dest);
  const marker=$('marker'),guidance=$('guidance');
  const contact=$('questContact'),who=!state.dungeon&&!dest?.channel&&journal.contact;
  // A follower can cross the reticle while a moving witness finishes
  // a step. If the speaker leaves, let the player follow without
  // accidentally using a shopkeeper's stock or a lab instrument.
  if(greeting){
    if(who!==greeting.npc||!info||state.locked||
        state.combat||placing||targeting||info.distance>7)greeting=null;
    else{
      const person=state.objects.find(o=>isContact(o,who));
      const action=arrivalAction(person,hover,view.contactPosition(who,state,true),
        person&&view.canApproach(state,person,who));
      // Do not switch speakers under a stationary reticle just because
      // a companion caught up. Movement or mouse look still releases it.
      if(elapsed>=greeting.until&&!(action==='talk'&&(hover?.party||hover===person)))greeting=null;
      else{
        greeting.follow=action==='follow'?dest.name:null;
        if(action==='talk')hover=person;
        else if(greeting.follow)hover=null;
      }
    }
  }
  // Up close the point above a witness's head can leave the screen.
  // Keep a marker over the reticle only when we can actually talk to
  // that witness, never through a wall or on a different character.
  const pin=who&&info&&!state.locked&&!state.combat&&!placing&&!targeting&&
    (view.contactPosition(who,state)||
      (info.distance<=2&&isContact(hover,who)&&{x:64,y:39}));
  contact.toggleAttribute('hidden',!pin);
  if(pin){
    contact.style.left=pin.x+'%';
    // Keep the head marker clear of the compass and route text even
    // at conversation distance and on short screens.
    contact.style.top=Math.abs(pin.x-50)<18?'max(calc(4vh + 118px), '+pin.y+'%)':pin.y+'%';
  }
  const crossing=state.ship||targeting||placing||state.combat?'':crossingLabel(state);
  const message=spanCue&&elapsed<spanCue.until?bridgeMessage(spanCue,state):'';
  if(!message)spanCue=null;
  const cue=!crossing&&!info&&!state.combat&&!state.locked&&!targeting&&!placing?message:'';
  marker.toggleAttribute('hidden',!info||!!crossing||!!info.arrived);
  guidance.toggleAttribute('hidden',!info&&!crossing&&!cue);
  setHudClass(guidance,'span',cue);
  if(cue)setHudText(guidance,cue);
  if(crossing){
    setHudText(guidance,crossing+(dest?.channel&&crossing.includes('Shore to')&&!dest.focus?' · P Disembark':''));
  }else if(info){
    pointMarker(marker,info,degrees);
    const walking=routeStep&&!vehicleRoute;
    const tiles=walking?routeStep.remaining:info.distance;
    const distance=tiles+(tiles===1?' tile':' tiles')+(walking?' on foot':'');
    let directions=dest.name+' · '+(info.arrived&&!walking?'Arrived':distance);
    if(!state.ship&&!state.combat&&!targeting&&!placing&&!state.dungeon&&
       (journal.carpet.detour||town==='New Magincia'||town==='Moonglow'||town==='Yew'&&journal.contact===173)){
      const connection=markGate(dest);
      if((connection?.via||connection?.optional)&&!engine._u7_fp_flag(4)&&engine._u7_fp_party_has(785,-1,-1))
        directions+=' · O for '+connection.name+' gate';
    }
    setHudText(guidance,directions);
    if(info.arrived&&autoWalk)release();
  }
  setHudText($('location'),name+'  ·  '+String(state.hour).padStart(2,'0')+'∶'+String(state.minute).padStart(2,'0'));
  setMeter(healthMeter,'Health '+state.hp+' / '+state.maxHp,state.hp,state.maxHp);
  setMeter(manaMeter,'Mana '+state.mana+' / '+state.maxMana,state.mana,state.maxMana);
  setHudClass(manaMeter,'recovering',state.manaPeriod);
  if(state.manaPeriod){
    const charging=(state.mana+state.manaProgress/state.manaPeriod)/state.maxMana*100+'%';
    if(manaMeter.style.getPropertyValue('--charging')!==charging)manaMeter.style.setProperty('--charging',charging);
  }
  if(manaMeter.dataset.mana!==String(state.mana))manaMeter.dataset.mana=String(state.mana);
  const warning=$('generatorWarning');
  warning.toggleAttribute('hidden',state.generatorCharge==null);
  if(!warning.hidden&&warning.style.getPropertyValue('--charge')!==state.generatorCharge+'%')
    warning.style.setProperty('--charge',state.generatorCharge+'%');
  const fire=view.flights.fireThreat(state,elapsed);
  state.incomingFire=fire?.source;
  state.jumpFire=fire?.jump;
  state.wallArrows=view.flights.arrowSource(state);
  state.deathBolt=view.flights.boltSource(state);
  updateCombat(state,view.heading,targeting||!!placing,fight.charge,hover,sound,Number($('volume').value),view.focused);
  const orb=targeting&&usingOrb,gate=orb&&orbAim();
  const gateRoute=orb&&markGate(dest);
  if(orb)pickedOrb=null;
  orbCompass(orb,orb&&heardMessage(),gate,gateRoute);
  view.previewGate(gate,state,elapsed);
  // The generator scripts deliberately leave the party at the entrance.
  // Keep real health warnings but avoid five redundant Away labels.
  company.update(state,targeting&&!orb,!!engine._u7_fp_flag(0x39));
  if(readingSign!==hover?.id||targeting||state.combat)readingSign=0;
  if(inspecting!==hover?.id||targeting||placing||state.combat||state.locked)inspecting=0;
  const inspection=inspecting&&(workshopVictim(hover)?'Alagner':
    sawmillDetail(hover,lastScene?.objects??[])||hearthStatus(state.objects.find(o=>o.id===inspecting)??hover));
  if(!targeting&&!placing&&(hover?.shape===292||host&&!hover||journal.carpet.detour&&info?.distance<=9))
    hover=boardingTile(state,lastScene.objects,hover,!!journal.carpet.detour)??hover;
  if(!targeting&&!placing&&hover?.shape===718)
    hover=pedestalRing(state,hover,lastScene.objects,view.canApproach)??hover;
  if(!targeting&&!placing&&!state.combat&&hover)
    hover=bakeryTarget(hover,lastScene.objects);
  const ground=state.checkGround?landingStatus(state.ship):'';
  const landing=!vehicleRoute?.docking&&landingHint(state,lastScene,engine._u7_fp_footing);
  const table=!placing&&!targeting&&!state.combat&&!hover?.actor&&view.games.action;
  const nextBet=gamePrompt(table,state.objects,()=>engine._u7_fp_attendant(0),state.hour,gameResult.playing(table?.game));
  const play=tablePrompt=wager(nextBet,state,elapsed);
  const carpetDanger=carpetWarning(state,hover)||(!ground&&state.ship?.landable&&!clearGround(state.ship)?'Poisonous ground · L to find clear ground':'');
  const tooFar=(hover?.hostile||state.combat&&(hover?.asleep||hover?.downed))&&beyondReach(state,hover,input.has('KeyZ'));
  const animalInReach=!targeting&&!placing&&canGreet(state,hover,view.clearTo);
  const listening=!targeting&&!placing&&wispToCall(state,hover,who);
  const hive=!targeting&&!placing&&hiveTarget(state,hover,view.focused)&&engine._u7_fp_party_has(769,-1,-1);
  const cell=targeting||placing?null:atCell(state,lastScene?.objects,hover,view);
  const post=targeting||placing?null:gateConversation(state,hover);
  const audience=!targeting&&!placing&&dragonAudience(state,hover,engine);
  const lab=!targeting&&!placing&&labAtTarget();
  const tower=!targeting&&!placing&&towerPrompt();
  const pouring=!targeting&&!placing&&!state.combat&&caineDevice(hover)&&engine._u7_fp_flag(0x1d0)&&mixingFormula(lastScene.objects);
  const rite=!targeting&&!placing&&riteAtTarget();
  const socket=!targeting&&!placing&&offeringAtTarget();
  const awaken=hover?.npc===150&&hover.asleep&&!state.combat&&engine._u7_fp_party_has(340,4,-1);
  const carried=socket&&!socket.filled&&engine._u7_fp_party_has(socket.shape,socket.frame,-1);
  const gateway=!placing&&!state.combat&&blackGateState(hover,lastScene);
  const hasWand=gateway==='open'&&engine._u7_fp_party_has(771,-1,-1);
  // The blast reaches five tiles along each axis from the rock's anchor.
  const blastRisk=targeting&&state.blackrockRange&&hover?.shape===914&&
    Math.max(Math.abs(hover.x-state.x),Math.abs(hover.y-state.y))<=5;
  const winch=!state.combat&&bridgeAction(hover,lastScene.objects);
  const deck=!state.combat&&deckHint(hover,lastScene.objects);
  const keyReady=!state.combat&&hover?.matchingKey;
  if(hover?.magicLock&&hover.door&&!targeting&&!placing&&!state.combat&&!state.ship&&!view.focused){
    if(lockSurvey!==lastWorld||lockId!==hover.id||!lockPrompt){
      lockSurvey=lastWorld;lockId=hover.id;
      lockPrompt=unlockPrompt(hover,lastScene.objects,spellStatus(engine,unlockMagic));
    }
  }else lockPrompt=null;
  const hop=!targeting&&!placing&&loftHop(state,lastScene?.objects,view.yaw);
  const spikes=!targeting&&!placing&&(!hover||hover.shape===756)&&
    spikeJump(state,lastScene?.spikes,view.yaw,engine._u7_fp_footing);
  const boatman=!state.combat&&!targeting&&!placing&&ferryman(hover);
  if(boatman&&!engine._u7_fp_flag(0x1b3)){
    if(seanceSurvey!==lastWorld||!boardingHint){
      seanceSurvey=lastWorld;
      boardingHint=seancePrompt(spellStatus(engine,38));
    }
  }else boardingHint='';
  const spirit=hover?.name==='ghost'&&isContact(hover,who)&&dest?.name;
  const usable=!!hover&&!placing&&!targeting&&!state.combat&&!hover.actor&&canUse(hover,state);
  const label=[post?.speaker?.id,post?.speaker?.name,cell?.speaker.id,cell?.speaker.name,cell?.gate.id,cell?.gate.matchingKey,hover?.id,hover?.name,spirit,winch,usable,hover?.shape,!hover?.actor&&hover?.frame,hover?.quality,hover?.schedule,hover?.asleep,hover?.z,hover?.theft,hover?.locked,hover?.magicLock,keyReady,hover?.pickable,hover?.party,hover?.hostile,state.combat,targeting,readingSign,view.focused,view.screened,hover?.obstructed,tooFar,
    inspection,deck,hop,animalInReach,socket?.filled,socket?.occupied?.id,socket?.hint,carried,gateway,hasWand,usingWand,lab?.count,lab?.wrong,rite?.label,rite?.hint,audience,listening?.id,hive,hover?.fleeing,hover?.downed,hover?.incapacitated,placing?.item.id,hover?.result,view.support?.id,view.blocker?.id,hover?.x,hover?.y,boardingHint,lockPrompt?.hint,
    spikes,pouring,awaken,rite?.result?.id,tower?.label,tower?.hint,state.ship?.id,state.ship?.pilot,state.ship?.blocked,state.ship?.landable,state.boarding,carpetDanger,view.deckView,autoWalk,!!vehicleRoute,vehicleRoute?.local,!!dest,state.wizardEye,aimedSpell,state.targetRange,view.gateAhead,orb,gate?.bearing,gateRoute?.index,orb&&state.hp<=3,greeting?.follow].join();
  const prompt=label+ground+(play?.label||'')+landing+!!vehicleRoute?.docking+!!blastRisk;
  if(prompt===lastTarget)return;
  lastTarget=prompt;
  const box=$('target');box.replaceChildren();
  box.classList.toggle('enclosedPrism',hover?.shape===968&&hover.frame===1&&!targeting&&!placing&&!state.combat);
  box.classList.toggle('gameTable',!!play);
  box.classList.toggle('signPrompt',!!hover?.sign&&!targeting&&!state.combat);
  box.classList.toggle('readingSign',!!readingSign);
  box.classList.toggle('placing',!!placing||orb);
  const sailing=!!state.ship&&!targeting;
  box.classList.toggle('sailing',sailing);
  reticle.hidden=sailing||!!state.wizardEye;
  if(vehicleRoute?.docking)return;
  if(state.wizardEye) {
    const viewer=fireVision(state)?'Castle of Fire':state.map===0&&state.x===2892&&state.y===1420?'Orrery viewer':'Crystal ball';
    box.textContent=state.vision?viewer+'  ·  Drag to look  ·  Hold Z to zoom  ·  E to return':
      'Wizard Eye  ·  WASD to move  ·  Esc to return';
    return;
  }
  if(host&&!sailing&&!targeting&&!placing&&vehiclePart(hover)){
    box.textContent='E · Board or pilot   F6 · Crew';
    return;
  }
  if(sailing) {
    if(state.ship.pilot>0){
      box.textContent='Passenger · F6 Crew · V Change view';
      return;
    }
    const flying=state.ship.carpet;
    if(flying&&state.boarding){
      box.textContent=state.ship.descending?'Landing…':'Taking flight…';
      return;
    }
    const cruise=flying?'Auto-fly':state.ship.cart?'Auto-drive':'Auto-sail';
    const camera=flying||state.ship.cart?view.deckView?'Chase view':'Seat view':view.deckView?'Ship view':'Deck view';
    const controls=ground?(vehicleRoute?[[vehicleRoute.local?'L':'P','Stop']]:[['WASD','Steer']]):
      vehicleRoute?[[vehicleRoute.local?'L':'P','Stop'],['Shift','Speed'],['V',camera]]:
      flying?[['WASD','Steer'],['Shift','Speed'],['Q',autoWalk?'Stop':cruise],['V',camera]]:
      [['W','Steer'],['ASD','Maneuver'],['Q',autoWalk?'Stop':cruise],['V',camera]];
    if(flying)controls.push(['Space',ground?'Release to return':'Look down']);
    if(landing&&!state.ship.cart)controls.push(['L','Disembark']);
    if(host)controls.push(['F6','Crew']);
    if(ground){
      const status=document.createElement('strong');
      status.textContent=ground;
      box.append(status,document.createElement('br'));
    }
    if(!vehicleRoute){
      if(dest&&!ground&&!state.ship.cart)controls.push(['P',flying?'Fly to pin':'Sail to pin']);
      controls.push(flying&&!state.ship.landable?['L','Find ground']:['E',flying?'Land':state.ship.cart?'Stop cart':'Furl sails']);
    }
    for(const [code,action] of controls) {
      const key=document.createElement('kbd');key.textContent=code;
      const group=document.createElement('span');
      group.append(key,' '+action);
      box.append(group);
    }
    if(carpetDanger){
      const warning=document.createElement('em');
      warning.textContent=carpetDanger;
      box.append(document.createElement('br'),warning);
    }
    return;
  }
  if(placing) {
    const title=document.createElement('strong');
    title.textContent=relicName(placing.item).replace(/^./,c=>c.toUpperCase());
    box.append(title);
    if(placing.item.theft) {
      const warning=document.createElement('em');
      warning.textContent=' · Theft risk';
      box.append(warning);
    }
    const top=view.support,blocker=view.blocker;
    if(hover&&top&&top.h>0&&top.name&&!/floor|stairs|dais/i.test(top.name)) {
      const row=document.createElement('small');
      row.textContent=top.name;
      if(top.w>1&&top.d>1) {
        const dx=hover.x-top.x+(top.w-1)/2,dy=hover.y-top.y+(top.d-1)/2;
        const area=(dy<0?'north':dy>0?'south':'')+(dx<0?'west':dx>0?'east':'');
        row.textContent+=' · '+(area||'center');
      }
      const edge=loftPlacement(placing.item,top,hover);
      if(top.w>1||top.d>1)row.textContent+=' · '+(edge||'Scroll to adjust');
      box.append(row);
    }
    const desc=document.createElement('div');
    if(hover?.result===1) {
      const e=document.createElement('kbd');e.textContent='E';
      desc.append(e,' or click to place');
    } else {
      const hint=document.createElement(hover?'em':'span');
      hint.textContent=hover?(errors[-hover.result]||errors[5]).replace(/\.$/,''):
        blocker?'Step to the side of '+(blocker.name||'this person'):'Aim at a nearby surface';
      desc.append(hint);
    }
    const esc=document.createElement('kbd');esc.textContent='Esc';
    desc.append(' · ',esc,' Cancel');
    box.append(desc);
    return;
  }
  if(targeting) {
    if(orb)return orbPrompt(box,gate,state.hp,gateRoute);
    if(usingWand&&gateway==='open'){
      const use=document.createElement('kbd'),cancel=document.createElement('kbd');
      use.textContent='E';cancel.textContent='Esc';
      box.append(use,' Destroy the Black Gate · ',cancel,' Cancel');
      return;
    }
    if(blastRisk){
      const warning=document.createElement('em');
      warning.textContent='You’re within the blast radius';
      box.append(warning,document.createElement('br'));
    }
    if(aimedSpell>=0){
      const range=state.targetRange?' · Range '+state.targetRange+' tiles':'';
      box.append(spells[aimedSpell][0]+range,document.createElement('br'));
    }
    for(const [code,description] of [['E',hover?relicName(hover):'Choose target'],['R','Self'],['I','Item'],['Esc','Cancel']]){
      const k=document.createElement('kbd');k.textContent=code;
      box.append(k,' '+description+'  ');
    }
    return;
  }
  if(play){
    if(play.kind!=='hint'){
      const key=document.createElement('kbd');key.textContent='E';box.append(key,' ');
    }
    box.append(play.label);
    return;
  }
  if(gateway){
    if(gateway!=='open'){box.textContent='The Black Gate · Protected';return;}
    if(hasWand){
      const key=document.createElement('kbd');key.textContent='E';
      box.append(key,' Ready Rudyom’s Wand',document.createElement('br'));
    }
    box.append('Walk through to leave Britannia');
    return;
  }
  if(cell){
    const talk=document.createElement('kbd');talk.textContent='E';
    const name=cell.speaker.npc===69&&journal.prisonRoute?'Weston':relicName(cell.speaker);
    box.append(talk,' Talk through bars · '+name);
    if(cell.gate.door){
      const gate=document.createElement('kbd');gate.textContent='R';
      box.append(document.createElement('br'),gate,cell.gate.matchingKey?' Unlock door':' Try locked door');
    }
    return;
  }
  if(listening&&carriedWhistle()){
    const key=document.createElement('kbd');key.textContent='E';
    box.append(key,' Call Wisp · Use whistle');
    return;
  }
  if(tower){
    const key=document.createElement('kbd');key.textContent='E';
    if(tower.key==='E'){
      box.append(key,' '+tower.label);
      if(hover?.shape===748)box.append(document.createElement('br'),'Well of Souls');
    }else{
      box.append(key,greeting?.follow?' Follow and talk to Rowena':' Talk to '+(who===144?'Rowena':relicName(hover)),document.createElement('br'));
      if(tower.hint)box.append(tower.hint);
      else{
        const play=document.createElement('kbd');play.textContent='R';
        box.append(play,' '+tower.label);
      }
    }
    return;
  }
  if(hop){
    const key=document.createElement('kbd');key.textContent='Space';
    box.append(key,' '+hop);
    if(hover)box.append(document.createElement('br'));
  }
  if(greeting?.follow){
    const key=document.createElement('kbd');key.textContent='E';
    box.append(key,' Follow and talk to '+greeting.follow);
    return;
  }
  if(spikes){
    box.textContent='Caltrops · Running jump';
    box.append(document.createElement('br'));
    for(const key of ['Shift','W','Space']){
      const k=document.createElement('kbd');k.textContent=key;
      box.append(k);
    }
    return;
  }
  if(!hover){
    if(view.gateAhead)box.textContent='Walk through the moongate';
    return;
  }
  function smokeHint(){
    if(!hive||!carriedSmoke())return;
    const use=document.createElement('kbd');use.textContent='U';
    box.append(document.createElement('br'),use,' Use smoke');
  }
  if(fieldWarning(hover)){
    box.textContent=fieldWarning(hover);
    return;
  }
  if(hover.party&&state.combat){
    const key=document.createElement('kbd');key.textContent='R';
    box.append(key,' Inventory · '+hover.name);
    return;
  }
  if(audience){
    const key=document.createElement('kbd');key.textContent='E';
    box.append(key,' Speak to Arcadion',document.createElement('br'),hover.name);
    return;
  }
  if(hover.downed&&!hover.hostile){
    const key=document.createElement('kbd');
    key.textContent=state.combat?$('neutralAttack').textContent:'C';
    box.append(relicName(hover)+' · Unconscious',document.createElement('br'),key,state.combat?' Attack':' Combat');
    if(state.combat&&(tooFar||hover.obstructed))
      box.append(document.createElement('br'),tooFar?'Move closer':'Obstructed · Sidestep');
    return;
  }
  if(hover.actor&&!hover.party&&(hover.hostile||state.combat)){
    const key=document.createElement('kbd');
    if(hover.hostile&&state.combat){
      key.textContent='Y';
      box.append(key,view.focused?' Unlock · ':' Lock on · ',relicName(hover));
      const hint=tooFar&&view.focused&&!state.ranged?'Move closer · W':
        view.screened?'Ally in the way · Sidestep':hover.obstructed?'Obstructed · Sidestep':tooFar?'Move closer':
        hover.shape===381&&hover.npc===149&&!state.ranged&&state.difficulty===1?'Hold X to strike through the scales':
        hover.shape===529&&!state.ranged&&state.difficulty<2?'Hold X for a heavy strike to prevent splitting':'';
      if(hint)box.append(document.createElement('br'),hint+(view.focused&&hover.obstructed?' or U to switch':''));
    }else{
      if(hover.asleep&&!hover.hostile)box.append(relicName(hover)+' · Asleep');
      else{
        key.textContent=hover.hostile?'Click':'C';
        box.append(key,hover.hostile?' Strike ':greetingAnimal(hover)?' Leave combat to greet ':' Leave combat to talk to ',relicName(hover));
      }
      if(hover.hostile){
        const lock=document.createElement('kbd');
        lock.textContent='Y';
        box.append('  ',lock,' Lock on');
      }else if(hover.hp>0&&!hover.body){
        const attack=document.createElement('kbd');
        attack.textContent=$('neutralAttack').textContent;
        box.append(document.createElement('br'),attack,' Attack');
        if(hover.asleep&&(tooFar||hover.obstructed))
          box.append(document.createElement('br'),tooFar?'Move closer':'Obstructed · Sidestep');
      }
    }
    if(hover.downed)box.append(document.createElement('br'),'Unconscious · X to strike');
    else if(hover.incapacitated)box.append(document.createElement('br'),'Incapacitated · X to strike');
    else if(hover.fleeing)box.append(document.createElement('br'),'Fleeing');
    else smokeHint();
    return;
  }
  if(hover.asleep&&!state.combat){
    if(hover.npc===150) {
      box.textContent='Mage · Enchanted sleep';
      if(awaken){
        const key=document.createElement('kbd');key.textContent='U';
        box.append(document.createElement('br'),key,' Use potion of awakening');
      }
      return;
    }
    const key=document.createElement('kbd');key.textContent='K';
    box.append(relicName(hover)+' · Asleep',document.createElement('br'),key,' Wait');
    if(hover.party){
      const pack=document.createElement('kbd');pack.textContent='R';
      box.append('  ',pack,' Inventory');
    }else if(hover.hp>0&&!hover.body){
      const combat=document.createElement('kbd');combat.textContent='C';
      box.append('  ',combat,' Combat');
    }
    return;
  }
  if(hover.shape===233&&!state.combat) {
    box.textContent='Step onto the platform';
    return;
  }
  if(hover.sign&&!state.combat) {
    const {kind,text,crossing}=hover.sign;
    const noun=crossing?.length>1?'Street signs':kind;
    const badge=document.createElement('kbd');badge.textContent='E';
    const offer=()=>{
      if(!penumbraPlaque(hover))return;
      const r=document.createElement('kbd');r.textContent='R';
      box.append('  ',r,' Place an item');
    };
    if(!readingSign) {
      box.append(badge,' Read '+noun.toLowerCase());
      offer();
      return;
    }
    const title=document.createElement('div');
    title.textContent=noun;
    box.append(title);
    for(const line of crossing?.length?crossing:[{text}]) {
      const row=document.createElement('p');
      if(line.axis) {
        const axis=document.createElement('span');
        axis.textContent=line.axis;
        row.append(axis);
      }
      row.append(line.text);
      box.append(row);
    }
    box.append(badge,' Close');
    offer();
    return;
  }
  if(post&&!post.speaker){
    box.textContent='No guard is at the gate.';
    return;
  }
  const action=interactionVerb(hover,state.combat,!!post,lastScene?.objects,usable);
  if(action==='Greet'&&!animalInReach){
    box.textContent=relicName(hover)+' · Move closer';
    return;
  }
  const badge=document.createElement('kbd');badge.textContent='E';
  if(post){
    const name=post.speaker.name==='noble'?'the noble':relicName(post.speaker);
    box.append(badge,' '+action+' '+(hover.door?name+' through the bars':'guard'));
    return;
  }
  if(!state.combat&&workshopVictim(hover)){
    if(!inspection)box.append(badge,' Examine Alagner’s body');
    else{
      box.append('Alagner’s body',document.createElement('br'),badge,' Close');
      if(sceneCrystal(hover,lastScene.objects)){
        const face=document.createElement('kbd');face.textContent='R';
        box.append('  ',face,' Look toward crystal ball');
      }
    }
    return;
  }
  if(rite&&!rite.craft){
    if(rite.verb)box.append(badge,' ');
    box.append(rite.label);
    if(rite.hint)box.append(document.createElement('br'),rite.hint);
    return;
  }
  if(winch){
    box.append(badge,' '+winch+' · Winch');
    return;
  }
  if(!state.combat){
    if(!state.map&&castleMirror(hover)){box.append(badge,' Speak to the mirror');return;}
    const keeper=shrineFigure(hover);
    if(keeper){box.append(badge,' Speak to the Shrine of '+keeper.name);return;}
    if(truthShutter(hover)){box.textContent='Iron shutter · Operated by a lever';return;}
    if(truthLever(hover)){box.append(badge,' Pull lever');return;}
    if(courageLever(hover)){box.append(badge,hover.frame&1?' Reset lever':' Pull lever');return;}
  }
  if(deck){
    box.textContent=deck;
    return;
  }
  if(hover.shape===1021&&!state.combat){
    box.append(badge,' Speak through the time barrier');
    return;
  }
  if(socket){
    if(socket.occupied&&!socket.filled)box.append(badge,' Take '+relicName(socket.occupied));
    else if(carried)box.append(badge,' '+(socket.hint||'Place '+socket.name.toLowerCase()));
    else box.append(socket.name+(socket.filled?' in place':' needed'));
    return;
  }
  if(pouring){
    box.append('Distilling · Wait for the vial to fill');
    return;
  }
  if(lab){
    box.append(badge,lab.wrong?' Check bottles':lab.count===4?' Light burner':' Fit a bottle · '+lab.count+' / 4');
    return;
  }
  const shipVerb=!state.combat&&shipAction(hover);
  if(boatman){
    box.append(badge,' Talk to the Ferryman');
    if(boardingHint){
      box.append(document.createElement('br'));
      if(/^[LB] /.test(boardingHint)){
        const cast=document.createElement('kbd');cast.textContent=boardingHint[0];
        box.append(cast,boardingHint.slice(1));
      }else box.append(boardingHint);
    }
    return;
  }
  if(!state.combat&&shoreHorn(hover)){
    box.append(badge,' Blow ferry horn');
    return;
  }
  if(shipVerb){
    box.append(badge,' '+shipVerb);
    if(carpetDanger){
      const warning=document.createElement('em');
      warning.textContent=carpetDanger;
      box.append(document.createElement('br'),warning);
    }
    return;
  }
  const targetName=gateThrone(hover)?'throne':
    spirit||golemName(hover.golemFace,engine)||relicName(hover)||'object';
  if(inspection)box.append(targetName+' · '+inspection,document.createElement('br'),badge,' Close');
  else if(!state.combat&&hover.shape===798&&hover.quality===1)box.append(badge,' Break seal on Batlin’s package');
  else if(!action)box.append(targetName);
  else box.append(badge,' '+action+' '+targetName+(hover.magicLock?' · Magically locked':keyReady?' · Key in pack':hover.locked&&!/locked/i.test(hover.name)?' · Locked':'')+
    (action==='Take'&&hover.theft?' · theft risk':''));
  smokeHint();
  if(rite?.result){
    const key=document.createElement('kbd');key.textContent='R';
    box.append(document.createElement('br'),key,' Take '+relicName(rite.result));
  }
  if(rite?.craft&&(!rite.result||rite.item)){
    box.append(document.createElement('br'));
    if(rite.item){
      const use=document.createElement('kbd');use.textContent='U';
      box.append(use,' ');
    }
    box.append(rite.label);
  }
  if(lockPrompt){
    box.append(document.createElement('br'));
    if(lockPrompt.cast){
      const key=document.createElement('kbd');key.textContent='U';
      box.append(key,' ');
    }
    box.append(lockPrompt.hint);
  }else if(hover.pickable&&!state.combat&&!keyReady){
    const count=engine._u7_fp_pick_count();
    const pick=document.createElement('kbd');pick.textContent='U';
    if(count)box.append(document.createElement('br'),pick,' Try lockpick · '+count+' left');
    else box.append(document.createElement('br'),'No lockpicks in your pack');
  }
  if(hover.party&&!state.combat) {
    const r=document.createElement('kbd');r.textContent='R';
    box.append(document.createElement('br'),r,' Inventory');
  } else if(hover.movable&&!hover.party) {
    const take=document.createElement(hover.theft?'em':'span');
    if(action!=='Take') {
      const r=document.createElement('kbd');r.textContent='R';
      take.append(r,hover.shape===730?' Pick up  ':' Take  ');
    }
    const g=document.createElement('kbd');g.textContent='G';
    take.append(g,' Move');
    if(hover.theft&&action!=='Take')take.append(' · theft risk');
    box.append(document.createElement('br'),take);
  }
}
let revision;
function sample(now,light) {
  if(elapsed-castAt>1)castId=-1;
  if(!light.ready||light.dead||light.hp<=0||light.vision||light.gump)interruptBrowsing();
  if(state?.wizardEye!==light.wizardEye){release();refresh=1;}
  if(placing&&(!light.ready||light.locked||light.loot||light.gump||light.map!==state?.map))cancelPlacement();
  if(!light.ready){
    if(host)stopOverhearing();
    if(travel.active)release();
    if(opening)stopAdvance(true);
    placementPending=null;state=null;lastScene=null;jumping=saveWhenReady=false;
    return;
  }
  host?.identify(light.objects);
  if(host)updatePlayers(light);
  nameTrialDragon(light,engine);
  presentCastleMage(light,engine);
  const restored=revision!==light.revision;
  if(restored||light.recovery)atlasAfterMap=false;
  if(restored||light.combat||light.locked)enteringCombatUntil=0;
  light.recovery=recoveryStage(light,restored?null:state?.recovery);
  if(light.recovery&&!state?.recovery){
    interruptBrowsing();
    saveWhenReady=openAfterCheckpoint=false;
    hasRecovery=light.recovery==='down'&&saves.entries().length>0;
    menuCursor();
    cancelPlacement();
  }
  if(restored){
    if(host)stopOverhearing();
    stopQuake();
    arriving=false;
    directSpell=null;
    clothWork=null;
    pumping=workFocus=null;
    cagePending=null;
    quickPending=null;
    meals.reset();
    confirmSpell=null;
    shortcuts.restore(saves.shortcuts());
    statement=pendingPage=null;
    cinematics.restore(saves.pose(),journal.talks,journal.carpet.parked);
    carpetUse=crossing=null;
    walker.reset();
    journal.reset();
    atlas.resetSurvey();
    if(revision!=null){
      release();cancelPlacement();stopAdvance(true);
      openingLines.clear();
      dialogue.voice?.stop();
      clearTimeout(barkTimer);clearTimeout(arrivalTimer);
      dialogue.bark=false;clearGuardian();$('place').hidden=true;
      hover=take=placementPending=plaquePose=state=lastScene=null;
      aimedSpell=castId=-1;tryingLock=saveWhenReady=intro=usingOrb=usingWand=usingWool=false;
      picksBefore=undefined;
      clearLockFeedback();
      readingSign=inspecting=0;lastTarget=region='';dialogue.targetId=null;
      updateCombat(light,view.yaw,true);
      view.reset();
    }
    view.restoreCombat(saves.pose());
    revision=light.revision;
  }
  journal.observeTravel(light,lastScene?.objects);
  jumping=!!light.jump;
  const passage=!light.recovery&&!state?.recovery&&(caveCrossing(state,light)||storeCrossing(state,light));
  if(passage){
    // Let the normal damage check and scenery refresh run before the
    // walker replans from a confirmed landing. Any other warp cancels.
    if(walker?.running&&!walker.crossed(light))release();
    if(!reducedMotion.matches)
      document.querySelector('.vignette').animate([
        {backgroundColor:'#06152cc9',boxShadow:'inset 0 0 14vh #68c5fc70'},
        {backgroundColor:'transparent',boxShadow:'inset 0 0 14vh transparent'}
      ],{duration:520,easing:'ease-out'});
    if(passage==='repelled')notice('The Sphere’s moongate sent you back');
    else if(!$('notice').textContent)notice('You’ve been teleported');
  }
  if(crossing){
    const result=crossing(light,elapsed);
    if(result)notice(result);
    if(result!==null)crossing=null;
  }
  // During the walk to the seats the native carpet script has no
  // active captain. Defer a quicksave without trapping a player who
  // needs to walk away or defend the party during boarding.
  if(carpetUse){
    const age=elapsed-carpetUse.since;
    if(light.ship||light.combat||age>18||age>.6&&light.hero?.schedule!==16)carpetUse=null;
    else if(!carpetUse.seating&&light.hero?.schedule===16){
      carpetUse.seating=true;
      if(!saveWhenReady)notice('Boarding · Waiting for the party to take their seats');
    }else if(age>9&&!carpetUse.retry){
      carpetUse.retry=true;
      notice('Still waiting for the party · Aim at the rug and press E to retry');
    }
  }
  if(host&&light.waitHours&&!state?.waitHours){
    interruptBrowsing();
    release();
  }
  const result=company.tick(light,!!host);
  if(result){refresh=1;notice(result);light.rested=!light.waitReason;}
  if(light.boarding&&!state?.boarding){
    if(light.ship?.carpet)notice(light.ship.descending?'Landing…':'Taking flight…');
    else notice('Boarding · Waiting for the party to take their seats');
  }
  if(state?.boarding&&!light.boarding&&(light.ship||state.ship?.carpet))notice('');
  const boarding=lastScene?.ship?.id!==light.ship?.id;
  if(boarding&&!(vehicleRoute?.furling&&!light.ship))release();
  if(reachedNoise(state,light)&&!engine._u7_fp_flag(5)){
    release();
    notice('The noise hurts · Step back or press forward again');
  }
  if(light.ship?.blocked&&!state?.ship?.blocked&&!vehicleRoute?.sailing) {
    if(autoWalk)release();
    notice(light.ship.carpet?'Flight blocked · Change course':light.ship.cart?'Cart blocked · Change course':'Passage blocked · Change course or furl the sails');
  }
  const shifts=spans.update(light);
  if(view.games.sample(light))refresh=1;
  const payout=gameResult(light,now);
  if(payout)notice(payout);
  if(restored||!insideCube(light)||light.wizardEye||light.vision||light.recovery)spanCue=null;
  if(shifts){
    light.spanSound=shifts[0];
    spanCue=shifts[0].distance<=16?{...shifts[0],until:elapsed+4}:null;
    refresh=1;
  }
  const changed=!lastScene||boarding||lastScene.map!==light.map||lastScene.dungeon!==light.dungeon||
    Math.max(Math.abs(lastScene.x-light.x),Math.abs(lastScene.y-light.y))>=8;
  // The fast snapshot drops a dead actor before the next scenery poll.
  // Read its new container while the downed model is still in the scene.
  if(light.lastFallenBody!==state?.lastFallenBody)refresh=1;
  // The ritual removes the solid Core mid-conversation. Refresh its
  // surroundings on the transition even while the player is locked.
  if(state?.objects.some(o=>o.shape===990)!==light.objects.some(o=>o.shape===990))refresh=1;
  // The forge appears in two waves while input and normal scenery
  // polling are suspended. Show the well and anvil on the actual cast.
  if(light.locked&&light.x===2192&&light.y===1530&&
      state?.objects.some(o=>o.shape===991)!==light.objects.some(o=>o.shape===991))refresh=1;
  // A brother's body and his living form occupy the same spot. Show
  // the handoff on the tick that the original script changes the cast.
  if(light.x>=2460&&light.x<=2512&&light.y>=1710&&light.y<=1760&&
      state?.objects.filter(o=>o.golemFace).length!==light.objects.filter(o=>o.golemFace).length)refresh=1;
  // Sample a committed placement before the journal compares carried
  // objects to the room. Otherwise a mounted prism can look lost for a tick.
  const placed=placementPending&&light.transfer===1;
  if(Math.abs(light.x-2728)<13&&Math.abs(light.y-1393)<13&&
      state?.objects.find(penumbraPlaque)?.quality!==light.objects.find(penumbraPlaque)?.quality)refresh=1;
  // The initial transfer and its delayed reaction can be several ticks
  // apart. A failed guess never opens a tablet.
  if(plaquePose){
    if(light.locked||waiting)plaquePose.until=elapsed+1;
    if(elapsed>plaquePose.until||light.x!==plaquePose.x||light.y!==plaquePose.y)plaquePose=null;
  }
  // Only the detailed snapshot includes the five stages of the
  // storeroom shutter. Sample briefly while its switch is moving.
  if(now-lastWorld>150&&(now<shutterUntil||cinematics.survey(light,lastScene?.objects??[],engine._u7_fp_flag)))refresh=1;
  // Products appear at the end of a scripted walk. Refresh the floor
  // when control returns, even if the player hasn't moved the camera.
  const tookThread=take?.shape===654&&light.take===take.id;
  if(tookThread)refresh=1;
  if(clothWork&&!clothWork.result){
    if(light.locked)clothWork.until=elapsed+2;
    else if(state?.locked||now-lastWorld>650)refresh=1;
  }
  // The normal world poll can miss every intermediate fill level.
  if(!changed&&Math.abs(light.x-296)<16&&Math.abs(light.y-1480)<16&&now-lastWorld>130&&
      engine._u7_fp_flag(0x1d0)&&mixingFormula(lastScene.objects))refresh=1;
  // The crop and the book are part of the room geometry. Refresh at
  // the end of a cut and on the page turn that the reader just made.
  if(light.objects.some(o=>{
    if(!o.work||o.schedule!==6&&o.schedule!==21)return false;
    const old=state?.objects.find(p=>p.id===o.id)?.work;
    return o.schedule===6?old?.phase==='cut'&&!!old.crop&&!o.work.crop:
      old?.book?.frame!==o.work.book?.frame;
  }))refresh=1;
  if(changed||placed||view.mechanismsChanged(light.objects,light)||refresh&&now>=refresh||(!light.locked&&now-lastWorld>2400)){
    lastScene=sceneSnapshot(engine);
    lastScene.cells=engine.fpGround;
    lastScene.spikes=lastScene.objects.filter(o=>o.shape===756&&!o.actor);
    for(const o of lastScene.objects)if(o.shape===949&&winchSelected(o,engine._u7_fp_flag))o.engaged=1;
    view.rebuild(lastScene,shifts,elapsed);
    // A crystal ball shows a scene stored elsewhere on the map. The
    // party hasn't explored that area or learned a route through it.
    if(!lastScene.vision){
      walker.survey(lastScene.objects);
      atlas.survey(lastScene);
    }
    lastWorld=now;refresh=0;
  }
  // Sitting down directly in the wheel's chair also turns the view.
  if(!clothWork&&!restored&&(light.hero?.frame&15)===10&&(state?.hero?.frame&15)!==10){
    const wheel=light.objects.find(o=>atWheel(o,light));
    if(wheel)workFocus={on:wheel,until:elapsed+.9};
  }
  if(clothWork){
    const {on,existing,result}=clothWork;
    const station=light.objects.find(o=>o.id===on.id);
    if(light.combat||light.recovery||!station)clothWork=null;
    else{
      // Follow once the walk reaches the wheel. The chair locks input,
      // but a standing spinner can walk away or turn the view at any time.
      if(!clothWork.spinning&&!result&&atWheel(on,light)&&!targeting&&
          ((light.hero?.frame&15)===10||station.frame!==on.frame)){
        clothWork.spinning=true;
        clothWork.until=elapsed+5;
        workFocus={on,until:elapsed+3};
      }
      const made=textileOutput(on,lastScene.objects,existing);
      if(result&&made?.id!==result.id)clothWork=null;
      else if(!result&&made&&!light.locked){
        clothWork.result=made;
        clothWork.until=elapsed+15;
        // Only collect a new spindle after the script spent our wool.
        // The normal take action still checks reach and carrying capacity.
        if(atWheel(on,light)&&clothWork.wool>woolCount()&&canFight(light)&&!light.loot&&!travelling()&&
            engine._u7_fp_take(made.id))take={...made,spun:true};
        else notice(on.shape===651?'Thread beside the wheel · Aim at the wheel and press R to take it.':
          'Ready · '+relicName(made)+' · R to take');
      }else if(elapsed>clothWork.until){
        if(!result&&!waiting&&!inventory)notice(on.shape===651&&clothWork.wool===woolCount()?
          'No wool used. Clear a path to the spinning wheel and try again.':'Check the work area and try again when it’s clear.');
        clothWork=null;
      }
    }
  }
  if(light.dungeon)journal.caves.walk(light);
  if(restored)view.restorePose(saves.pose(),light);
  // An in-game restart can bring back the arrival without reloading the
  // page. Re-arm clicks for that world, even if the renderer is ready.
  if(restored){
    firstTime=elapsed;
    unlockedAt=0;
    intro=!!light.locked&&light.x===1079&&light.y===2214&&light.day===0;
    opening=intro&&!engine.fpAnswers.length;
    $('skip').hidden=!opening;
    if(intro)showPlace('Trinsic');
    else $('place').hidden=true;
    if(opening)menuCursor();
  }
  if(!ready){
    ready=true;
    $('title').hidden=true;$('hud').hidden=false;
    engine.canvas.focus({preventScroll:true});
  }
  if(!light.locked||dialogue.active)intro=false;
  // The script briefly returns control before the mayor arrives.
  if(opening) {
    if(light.locked||waiting)unlockedAt=0;
    else if(!unlockedAt)unlockedAt=now;
    else if(now-unlockedAt>10000)stopAdvance(true);
  }
  if(arriving&&!light.locked&&!opening&&!dialogue.active){light.arrival=true;arriving=false;}
  const stepped=state&&(state.x!==light.x||state.y!==light.y);
  if(stepped)lastStep=elapsed;
  if(light.sprintLimited&&!light.combat&&!state?.sprintLimited&&!light.locked&&!$('notice').textContent)
    notice(sprintNotice);
  if(state&&!state.locked&&light.locked){
    const held=crossingDragonDoor(state,light)&&engine._u7_fp_flag(0x2ef)?
      [...input].filter(k=>/^(Key[WASD]|ShiftLeft|ShiftRight)$/.test(k)):[];
    release();
    // control() stays suspended until the engine releases the party.
    // A keyup during the scripted walk still cancels that direction.
    for(const k of held)input.add(k);
  }
  if(!light.map&&Math.abs(light.x-169)<=10&&Math.abs(light.y-1365)<=10){
    light.wellReleased=!!engine._u7_fp_flag(0x1a3);
    light.releaseScene=!restored&&light.wellReleased&&(state?.wellReleased===false||state?.releaseScene);
    if(light.releaseScene&&!light.locked&&!dialogue.active){
      light.releaseScene=false;
      if(!dialogue.lookAround)focusExhibit({name:'Well of Souls',x:167,y:1367});
      view.freeSouls(elapsed);
      cinematics.cue.well++;
      refresh=1;
    }
  }
  if(travelling()||mouseWalk&&!mouseWalk.held){
    const stop=travel.check(light,{before:state,sailing:vehicleRoute?.sailing});
    if(stop){
      release();
      notice(stop.message);
    }
  }
  state=light;
  const hint=galleryHint(light);
  if(hint)showBark(hint.line,hint.npc,hint.shape,hint);
  if(!light.locked&&!light.dialog&&!light.gump&&!opening&&!waiting)
    journal.update(now,light,!!(walker?.running&&!light.dungeon&&journal.routeQuest&&
      (routeStep?.opening&&lastWorld===now||stepped&&(journal.castleRoute||route(light,atlas.destination)?.arrived))));
  questAppearances(light.objects,engine,dialogue);
  // Both reunion scripts set this flag only after the final click wait.
  light.reunited=!light.map&&Math.abs(light.x-228)<90&&Math.abs(light.y-1584)<90&&!!engine._u7_fp_flag(0x1a6);
  if(cagePending){
    const {well,until}=cagePending;
    if(elapsed>until||light.transfer<0||light.map)cagePending=null;
    else if(well?engine._u7_fp_party_has(747,0,-1):engine._u7_fp_flag(0x1af)){
      // An accepted click alone does not mean that the script succeeded.
      cagePending=null;
      view.soulCage(well,elapsed);
      if(well)notice('Soul Cage empowered');
    }
  }
  view.updatePeople(light);
  if(pendingFocus){
    if(!canFight()||elapsed>pendingFocus.until||input.has('KeyZ'))pendingFocus=null;
    else if(light.combat){
      view.focus(light,null,pendingFocus.id);
      pendingFocus=null;
    }
  }
  if(placementPending&&light.transfer) {
    notice(light.transfer===1?(placementPending.wager||'Placed · '+relicName(placementPending)):errors[-light.transfer]||errors[5]);
    placementPending=null;
    if(!placed)refresh=1;
  }
  if(take&&Math.abs(light.take)===take.id) {
    if(take.spun)notice(light.take>0?'Wool spun · Spindle of thread added to inventory (I).':
      (errors[-light.transfer]||'Unable to take thread.')+' Press R at the wheel to collect the thread.');
    else if(light.take>0)notice('Taken · '+relicName(take));
    else if(light.takeExcess>0)notice('Too heavy · Free '+weight(light.takeExcess)+' st in inventory (I)');
    else notice(errors[-light.transfer]||'Unable to take it.');
    if(!tookThread)refresh=1;
    take=null;
  }
  if(tryingLock&&light.keyResult) {
    tryingLock=false;lastTarget='';
    notice(keyMessages[light.keyResult]);refresh=1;
    if(picksBefore!=null){
      const outcome=pickOutcome(light.keyResult,picksBefore,engine._u7_fp_pick_count());
      picksBefore=undefined;
      if(outcome){
        $('notice').dataset.picks=outcome.detail;
        updateBark();
        view.lockFeedback.show(outcome,elapsed);
      }
    }
  }
  if(quickPending&&light.transfer){
    if(quickPending.ritual)refresh=1;
    const {verb,name,traveller,food}=quickPending;
    quickPending=null;
    if(verb==='autoEat'){
      if(light.transfer>0&&!$('notice').textContent)notice(traveller+' ate '+food);
    }
    else if(light.transfer<0)notice(errors[-light.transfer]||errors[1]);
    else if(verb==='fitParty'){
      refresh=1;
      notice(helmetReport(light.companions));
    }
    else if(verb!=='use')notice((verb==='eat'?'Ate':completed[verb])+' · '+name);
    shortcuts.invalidate();
  }
  if(light.transfer||restored)openingItem=false;
  if(light.transfer){tryingLock=usingOrb=usingWand=usingWool=false;picksBefore=undefined;}
  // The 3D answer field still uses Exult's modal slider event loop.
  // Keep that backing panel off screen and focus on the number field.
  const needsNative=!remote.owned&&!light.vision&&!targeting&&!dialogue.active&&!numbers.open&&!!(light.gump||waiting);
  if(inventory&&(needsNative||targeting||dialogue.active))closePack();
  else if(inventoryAction&&light.transfer) {
    if(!localMenu){engine._u7_web_pause(1);paused=true;}
    const result=light.transfer;
    const message=inventoryAction==='fitParty'&&result>0?helmetReport(light.companions):
      result===1?completed[inventoryAction]:result===2?'Some items could not be taken.':errors[-result];
    inventoryAction='';
    inventory.refresh(message,result);
    if(!inventory) {state.loot=0;notice(message);}
    refresh=1;
  }else if(inventory&&!inventoryAction&&!remote.owned&&packWatch?.changed(now))inventory.refresh();
  $('back3d').hidden=!!needsNative;
  $('nativeHint').textContent=needsNative?'Close the game window or finish the selection to return.':'Double-click to use · Right-drag to walk';
  setNative(!!(classic||needsNative));
  panels.update(light,needsNative,classic);
  // Wait until the cloth map closes. A click must never reach both charts.
  if(atlasAfterMap&&!waiting&&!light.locked){
    const nearby=atlasAfterMap==='local';
    atlasAfterMap=false;
    if(!light.gump&&!light.loot&&!light.spellbook)openAtlas(nearby);
  }
  if(light.loot&&!inventory)openPack();
  if(light.spellbook&&!paused&&!native&&!waiting&&!inventory)showSpells(light.spellbook);
  // A rejected F5 belongs to the conversation, not the next playable
  // frame where the arrival autosave may already have succeeded.
  if($('notice').textContent===saveBlocked&&canSave())notice('');
  if($('autoEat').checked&&!vehicleRoute?.docking&&freeForMenu()&&!state.recovery&&!paused&&!native&&!inventory&&!placing&&!saves.busy&&
      !tryingLock&&!usingOrb&&!usingWand&&!openingItem&&!fight.busy&&!document.hidden){
    const meal=meals.tick(light,now);
    if(meal){
      quickPending={verb:'autoEat',...meal};
      // Queueing a meal clears Exult's movement intent. Reissue it even
      // if the next step has the same direction.
      lastMovement='';
    }
  }
}
const worldFrames=renderFrames();
let guestPack;
function closeGuestPack(){
  if(inventory)guest.command({type:'packClosed'});
  inventory?.dismiss();
  inventory=null;
  packWatch=null;
  inventoryAction='';
  guestPack=null;
  if(!remote.active&&!multiplayer.active)engine.canvas.focus({preventScroll:true});
}
function guestPlacement(item,world,single=false){
  if(!item?.movable)return notice('Aim at a loose item to move it.');
  release();
  hover=null;
  placing={item,world,single};
  // Only preview the distance here. Exult on the host checks the actual
  // support, reach, ownership and collision at the instant of placement.
  view.setPlacement(single?{...item,quantity:1}:item,(x,y)=>
    Math.max(Math.abs(x-state.x),Math.abs(y-state.y))<=10?1:-5);
}
function guestPlace(){
  if(!hover||hover.result!==1)return notice('Choose a nearer spot.');
  const {item,world,single}=placing;
  guest.request(world?25:24,item.id,+single,hover.x,hover.y,hover.z);
  cancelPlacement();
}
function guestPackAction(verb,id,arg=-1,item){
  if(verb==='useShared')verb='use';
  if(verb==='use'&&item?.shape===785&&!guestPack?.loot&&hasGateTarget(state)){
    closeGuestPack();
    return openPlayerTravel(()=>guest.request(7,id,arg));
  }
  if(verb==='place'){
    closeGuestPack();
    return guestPlacement(item,false,arg===1);
  }
  if(verb==='drop')arg=(round(view.yaw*4/PI)+8)%8;
  if(!verbs[verb]||!guest.request(verbs[verb],id,arg))return inventory?.refresh('Finish the current action first.',-5);
  if(verb==='use')closeGuestPack();
  else inventoryAction=verb;
}
function guestResult({verb,pack,result,book,spell,bookmark,bed}){
  if(verb===transferVerb)return transferFeedback(result);
  if(verb>=30&&verb<=35)return crewFeedback(result);
  if(verb===29||verb===36)return result===1?undefined:notice(gateError(result,verb===36));
  if(result<-20)return notice(sleepReason(-20-result)||'The group cannot sleep here.');
  if(verb===20&&bed)return openParty(bed);
  if(verb===28)return result===1?undefined:notice('The group cannot sleep yet.');
  if(book&&!state.follow&&!remote.active){
    if(bookmark){
      const learned=book.spells.find(s=>s.id===book.mark);
      if(learned?.ready){
        guest.request(27,book.id,book.mark,book.mark);
        return;
      }
      notice(learned?'Cannot cast that spell now.':'Choose a spell and press F to bookmark it.');
    }
    freeMouse();
    grimoire.show(book,spellWords,true);
    return;
  }
  if(verb===27&&result===1&&spell>=0)view.cast?.(spell,elapsed);
  const message=result<0?errors[-result]||({9:'A lockpick is needed.',10:'The lock held.',
    12:'You are not carrying a spellbook.',13:'Cannot cast that spell.',14:talkBusy})[-result]||'Cannot do that here.':
    result===2?'Some items could not be taken.':completed[inventoryAction]||
    ({21:'Taken',12:'Unlocked',24:'Placed',25:'Placed'})[verb]||'';
  inventoryAction='';
  if(inventory){
    if(pack)guestPack=pack;
    inventory.refresh(message,result);
  }else if(pack&&result>0&&(verb===22||pack.loot)&&!state.follow&&!remote.active){
    freeMouse();
    guestPack=pack;
    const open=pack.loot?openLoot:openInventory;
    packWatch=watchPack(()=>guestPack,nearbyPlayers);
    inventory=open({snapshot:packWatch.snapshot,action:guestPackAction,atlas,
      recipients:packWatch.recipients,bearings:canNavigate(state),signedContract:!!state.flags?.[0x12b],
      advised:!!state.flags?.[0x338]&&!state.flags?.[0x330],
      canUse:(item,parent)=>canUse(item,state,{carried:true,nested:!!parent}),
      close:()=>{
        if(inventoryAction)return;
        if(guestPack?.loot)guest.request(23);
        closeGuestPack();
      }});
  }else if(message)notice(message);
}
function guestAction(action,bookmark=false){
  if(guestBrowsing())return;
  if(!ready||multiplayer.active||remote.active||inventory||guest.pending)return;
  if(state.follow||state.locked||state.paused)return notice('Waiting for the host.');
  if(action===3){
    guest.drive(performance.now(),-1,false,3);
    return;
  }
  if(action===22||action===26){releaseControls();return guest.request(action,0,bookmark?1:-1);}
  if(action===25)return guestPlacement(hover,true);
  if(!hover?.id||hover.host||hover.guest)return notice('Aim at a person or object nearby.');
  if(action===1){
    if(!hover.hostile)return notice('Aim at a nearby enemy to strike.');
    return guestDrive(performance.now(),action,hover.id);
  }
  if(action===21&&!hover.movable)return notice('This cannot be picked up.');
  releaseControls();
  if(action===20&&state.ritualItems?.length&&!state.combat){
    const items=state.ritualItems;
    const socket=coreOffering(hover,lastScene.objects,(shape,frame)=>items.some(i=>i.shape===shape&&i.frame===frame));
    if(placeOffering(socket,items,(id,x,y,z)=>Number(guest.request(24,id,0,x,y,z))))return;
  }
  guest.request(action,hover.id);
}
function guestDrive(now,action,target){
  if(guestBrowsing())return;
  if(state.ship){
    if(state.ship.pilot!==guest.slot||inventory||guest.pending||remote.active||multiplayer.active||state.locked||state.paused)
      return guest.drive(now,-1,false);
    const {dx,dy,maneuver}=helm.move(state,view.yaw,autoWalk?1:axis('KeyW','KeyS'),axis('KeyD','KeyA'),lastScene);
    state.sailingBearing=helm.bearing;
    return guest.drive(now,dx||dy?(round(Math.atan2(dx,-dy)*4/PI)+8)&7:-1,sprintHeld(),0,Number(maneuver));
  }
  if(mouseWalk?.held){
    if(!canMouseWalk())stopMouseWalk();
    else{
      // A held arrow gives the host a direction, never a local path.
      const [dx,dy,pace]=mouseMovement(Number(sprintHeld()));
      const heading=dx||dy?(round(Math.atan2(dx,-dy)*4/PI)+8)&7:-1;
      return guest.drive(now,heading,pace>0,action,target);
    }
  }
  const forward=axis('KeyW','KeyS'),right=axis('KeyD','KeyA');
  const walk=(forward||right)&&!inventory&&!guest.pending&&!remote.active&&!multiplayer.active&&!state.follow&&!state.locked&&!state.paused;
  const heading=walk?(round((view.heading+Math.atan2(right,forward))*4/PI)+8)&7:-1;
  guest.drive(now,heading,sprintHeld(),action,target);
}
function guestCompass(){
  const degrees=compass(),marker=$('marker'),guidance=$('guidance');
  const visible=!remote.active&&!state.locked&&!placing;
  caveDial(state,view.heading,showCaveMap&&visible);
  const dest=visible&&canNavigate(state)&&(state.dungeon?
    caveDestination(state,journal.caves.waypoint,journal.caves):atlas.destination);
  const info=route(state,dest);
  marker.toggleAttribute('hidden',!info||info.arrived);
  guidance.toggleAttribute('hidden',!info);
  if(info){
    pointMarker(marker,info,degrees);
    setHudText(guidance,dest.name+' · '+(info.arrived?'Arrived':info.distance+' tiles'));
  }
}
// The guest renders locally. Only the host runs game scripts and saves.
// Draw the host's live world with a separate camera and local game assets.
function guestFrame(now){
  if(returning)return;
  const dt=Math.max(0,Math.min(.15,(now-lastTick)*.001));
  lastTick=now;
  const update=guest.read();
  if(update){
    const restored=state&&state.revision!==update.light.revision;
    if(guestBrowsing()&&(restored||update.light.prompt||update.light.waitHours||update.light.follow&&!state?.follow)){
      gatePicker?.close();
      crewPicker?.close();
      company.close();
      $('atlas').close();
      journal.interrupt();
    }
    if(restored){
      stopOverhearing();
      guestJournal.reset();
      atlas.resetSurvey();
      journal.caves.load();
    }
    if(state&&(state.revision!==update.light.revision||state.map!==update.light.map||
        Math.max(Math.abs(state.x-update.light.x),Math.abs(state.y-update.light.y))>24))view.reset();
    if(state?.revision!==update.light.revision||update.light.follow||update.light.prompt||update.light.waitHours){
      if(grimoire.open)grimoire.dismiss();
      if(inventory)closeGuestPack();
      if(placing)cancelPlacement();
    }
    if(update.light.waitHours&&!state?.waitHours)releaseControls();
    if(state?.ship?.id!==update.light.ship?.id||state?.ship?.pilot!==update.light.ship?.pilot){
      autoWalk=false;
      releaseControls();
    }
    state=update.light;
    if(restored||state.follow)partyTransfer=null;
    updatePlayers(state);
    for(const batch of update.talks)guestJournal.receive(batch);
    const rested=company.tick(state,true);
    company.update(state,false);
    if(rested)notice(rested);
    guestJournal.observe(state,guest.pending);
    remote.receive(state.prompt);
    if(state.waitHours)atlasAfterMap=false;
    else if(update.receipt)guestResult(update.receipt);
    if(inventory&&!guest.pending&&!inventoryAction){
      if(update.pack)guestPack=update.pack;
      if(update.pack||packWatch.changed(now))inventory.refresh();
    }
    if(atlasAfterMap&&!remote.active&&!guest.pending){
      const nearby=atlasAfterMap==='local';
      atlasAfterMap=false;
      openAtlas(nearby);
    }
    if(update.scene){
      lastScene=update.scene;
      if(!lastScene.vision)atlas.survey(lastScene);
      view.rebuild(lastScene,null,elapsed);
    }
    if(state.dungeon)journal.caves.walk(state);
    view.updatePeople(state);
    setMeter(healthMeter,'Health '+state.hp+' / '+state.maxHp,state.hp,state.maxHp);
    manaMeter.hidden=!state.maxMana;
    if(state.maxMana)setMeter(manaMeter,'Mana '+state.mana+' / '+state.maxMana,state.mana,state.maxMana);
    setHudText($('location'),localPlace(state));
  }
  if(state&&lastScene){
    if(!state.paused)elapsed+=dt;
    guestDrive(now);
    view.look(axis('ArrowRight','ArrowLeft')*dt*1.9,axis('ArrowDown','ArrowUp')*dt*1.25);
    state.sky=climate(state,elapsed,reducedMotion.matches);
    state.rain=state.sky.rain;
    state.wetness=state.sky.wetness;
    hover=view.render(remote.targeting?{...state,locked:false,targeting:true}:state,elapsed,dt,dialogue,0,input.has('KeyZ'));
    if(!remote.active&&!placing&&(!hover||hover.shape===292))hover=boardingTile(state,lastScene.objects,hover)??hover;
    if(!ready&&!view.waitingForCast){
      ready=true;
      $('title').hidden=true;$('hud').hidden=false;
      $('keys').querySelector('[data-help]').lastChild.textContent=' Multiplayer';
      if(!multiplayer.active)engine.canvas.focus({preventScroll:true});
      startup.done(canvas);
    }
    if(ready){
      guestCompass();
      multiplayer.labels(view,state);
      hearNearby(state.nearby);
      const point=view.reticle;
      showWalkArrow($('reticle'),state.combat||remote.active||placing?null:point,sprintHeld());
      canvas.dataset.view=point?'isometric':view.shoulder?'third':'first';
      $('reticle').style.left=point?point.x+'%':'';
      $('reticle').style.top=point?point.y+'%':'';
      setHudClass($('hud'),'cinematic',dialogue.active);
      dialoguePortraits();
      if(dialogue.active&&!dialogue.choosing&&!document.hidden&&dialogue.voice?.pageRead(dialogue.lineId))
        remote.advance();
      setHudText($('bark'),remote.active?'':state.caption);
      const prompt=remote.targeting?'E · Choose target   Shift + E · Self   I · Pack   Esc · Cancel':remote.active?'':
        state.waitHours?'':state.paused?'The host paused the game':state.follow?'Following the host':
        state.locked?'Waiting for the host':placing?'E · Place here   Esc · Cancel':
        state.ship?state.ship.pilot!==guest.slot?'Passenger · F6 Crew · V Change view':
          'WASD Steer · Q Cruise · F6 Crew · E '+(state.ship.carpet?'Land':state.ship.cart?'Stop cart':'Furl sails'):
        vehiclePart(hover)?'E · Board or pilot   F6 · Crew':
        hover?.door?(hover.locked?'E · Try key   U · Pick lock':'E · Use door'):
        hover?.hostile?'Click · Attack '+hover.name:
        !hover?'':hover.host||hover.guest?'I · Give an item to '+hover.name:hover.actor?'E · Talk to '+hover.name:
        'E · '+(hover.container?'Open ':'Use ')+(hover.name||'object')+
          (hover.movable?'   R · Take   G · Move'+(hover.theft?' · theft risk':''):'');
      setHudText($('target'),prompt);
      mouse.update(!guestBrowsing()&&!inventory&&!multiplayer.active&&(!remote.active||remote.targeting));
      sound.update(state,lastScene,state.paused?0:Number($('ambience').value)/100,view.hearthSound,view.heading);
    }
  }
  worldFrames.request(frame);
}
function frame(now,prepared) {
  if(!playing||engine.u7Exited)return;
  try {
    if(guest)return guestFrame(now);
    const worldPaused=!localMenu&&(paused||reading());
    if(!startingHost)host?.update(now,state,lastScene,worldPaused||native||finishers.active,
      dialogue.active?$('line').textContent:'');
    // The journal keeps the speaker between pages. In the opening, hold
    // the quieter mix from the first timed line through the mayor's arrival.
    if(quake?.generator||dialogue.active||journal.speaking||guardianLine||dialogue.bark&&(opening||dialogue.barkSpeaker))engine.fpMusic.duck(true);
    else if(!opening)engine.fpMusic.duck(false);
    const dt=Math.max(0,Math.min(.15,(now-lastTick)*.001));
    lastTick=now;
    if(finishers.active){
      if(host)stopOverhearing();
      prepared=finishers.advance(dt);
      if(!prepared){worldFrames.request(frame);return;}
      refresh=1;
    }
    if(!worldPaused) {
      elapsed+=dt;
      const entering=!canvas.dataset.view;
      // Resolve moving steps more precisely than the idle survey. At 85 Hz
      // a 35 ms poll otherwise lands on alternating third and fourth frames.
      if(prepared||travel.active||jumping||now-lastRead>(state?.moving?16:35)||!state){
        const light=prepared??stateFromEngine(0);
        const avatar=playerActor(light),previous=playerActor(state);
        // Load the head before building the travelling or seated rig.
        // Keep the sampled events across this one asynchronous boundary.
        if(!prepared&&avatar&&avatar.portrait!=='classic'&&
           (revision!==light.revision||avatar.portrait!==previous?.portrait||avatar.female!==previous?.female)){
          loadPortrait(avatar.portrait,!!avatar.female).then(()=>worldFrames.request(t=>frame(t,light)));
          return;
        }
        lastRead=now;
        if(finishers.observe(light,$('cinematicKills').checked&&!reducedMotion.matches)){
          worldFrames.request(frame);
          return;
        }
        sample(now,light);
        if(pendingBed){
          const {id,error}=pendingBed;
          pendingBed=null;
          if(error)notice(sleepReason(error));
          else if(host)openParty(id);
        }
      }
      if(state&&!native&&!paused&&!inventory) {
        if(pendingPage!=null&&!cinematics.vaulting){
          const pending=pendingPage;
          pendingPage=null;
          if(dialogSerial===pending)answer(0,remote.owned);
        }
        // Use Continue only. Space can also select a topic on a reply menu.
        if(dialogue.active&&!dialogue.choosing&&!skipping&&!classic&&!document.hidden&&
           dialogue.voice?.pageRead(dialogue.lineId))continuePage();
        control(dt);
        followStation(dt);
        if(canFight())fight.update(state,view.yaw,hover);
        else fight.cancel();
        // Both the soundscape and the renderer need the same weather,
        // even while spell targeting uses its own unlocked view.
        state.sky=climate(state,elapsed,reducedMotion.matches);
        state.rain=state.sky.rain;
        state.wetness=state.sky.wetness;
        if(quake){
          quake.age=elapsed-quake.start;
          // Hold the wide shot until the script resumes, even at low FPS.
          if(quake.age>=quake.end&&(!quake.opening||!opening||quake.age>8))quake=null;
        }
        state.quake=quake;
        state.opening=opening;
        state.passingTime=travel.active;
        state.checkGround=!!state.ship?.carpet&&!state.boarding&&!state.locked&&input.has('Space');
        const pilot=vehicleRoute?routeStep:helm;
        state.helmOffset=pilot?.offset;
        state.sailingBearing=vehicleRoute&&!state.ship?.carpet?routeStep?.sailingBearing??null:pilot?.bearing;
        if(entering&&!view.waitingForCast)startup.step('Drawing the first frame');
        hover=view.render(targeting?{...state,locked:false,targeting:true}:state,elapsed,dt,dialogue,intro?Math.max(.001,elapsed-firstTime):0,input.has('KeyZ'),fight.charge,routeStep?.steps??mouseWalk?.steps,journal.caveLeg,{
          flag:engine._u7_fp_flag,statement,autoWalk,travelActive:travel.active,walkGoal:mouseWalk?.goal,
          nearby:host?.nearby,
          blocked:!!(skipping||classic||numbers.open||document.hidden||company.advancing)
        });
        if(entering&&view.waitingForCast){
          // Keep the startup cover until the first world frame is drawn.
          worldFrames.request(frame);
          return;
        }
        if(entering)engine.fpMusic.ready();
        const mode=view.reticle?'isometric':view.shoulder?'third':view.thirdPerson||view.isometric?'close':'first';
        if(canvas.dataset.view!==mode)canvas.dataset.view=mode;
        hud();
        if(entering)startup.done(canvas);
        if(travel.active&&!document.hidden&&!planning&&!quickPending&&!waiting&&(autoWalk||routeStep?.dx||routeStep?.dy))
          travel.advance(now,view.strideRemaining);
        if(pumping)workBellows();
        // Capture the first frame on land or aboard the ship, after
        // installing the new camera and finishing any pending action.
        if(saveWhenReady&&canSave()&&!saves.busy&&!state.spellPending){
          saveWhenReady=false;
          quickSave();
        }else if(openAfterCheckpoint&&!saves.busy){
          openAfterCheckpoint=false;
          openSaves();
        }else automaticSave();
      }
    }
    updateMouse();
    if(state){
      if(host)hearNearby(host.nearby);
      sound.update(state,lastScene,paused||native||reading()?0:Number($('ambience').value)/100,view.hearthSound,view.heading,state.spanSound);
      state.spanSound=undefined;
    }
    worldFrames.request(frame);
  } catch(error) {
    if(guest||host){
      stopOverhearing();
      sendMultiplayer({type:'leave'});
    }
    if(guest){
      console.error(error);
      return leaveGuest('Could not draw the host’s world. Returning to the title screen.');
    }
    travel.stop();
    mouse.stop();
    console.error(error);
    engine.fail('The 3D view stopped. '+error.message);
  }
}
engine.onViewReady=()=>{
  if(startup.failed)return;
  scorePlayer.prepare().then(scorePlayer.warmBattle);
  $('start').textContent=engine.resume?'Continue adventure':'Enter Britannia';
  $('loadGame').hidden=!saves.entries().length;
  $('newGame').textContent=engine.resume?'New adventure':'Create character';
  $('newGame').hidden=false;
  installMovies(engine);
  $('loading').hidden=true;$('start').disabled=false;
  startup.ready();
};
engine.fpEnding=success=>{
  stopOverhearing();
  if(host)sendMultiplayer({type:'leave'});
  // Stop polling before Exult tears down the map and actors. Its movie
  // player owns all input until onGameExit has flushed the save volume.
  playing=false;
  stopQuake();
  stopAdvance(true);
  freeMouse();
  sound?.update(null);
  sound?.voice?.stop();
  $('hud').hidden=true;
  $('title').hidden=true;
  $('native').className='open ending';
  engine.canvas.setAttribute('aria-label',success?'Victory sequence':'Departure sequence');
  engine.canvas.focus({preventScroll:true});
};
startup.loaded('interface');
if(engine.play)engine.onViewReady();
$('start').onclick=()=>{
  if(!engine.play||playing||startup.failed)return;
  $('start').disabled=true;$('start').textContent='Entering Britannia…';
  $('loading').hidden=false;$('progress').hidden=true;
  startup.step('Preparing the world');
  // Arm desktop look here. Older players need the title click for browser lock.
  if(player)mouse.start();
  try {
    const scripts=engine.FS.readFile('/blackgate/static/usecode');
    if(guest){
      spellWords=incantations(scripts);
      canUse=readObjectUses(scripts,id=>state?.flags?.[id],()=>{
        const supplies=[];
        function visit(items){for(const i of items){supplies.push(i);if(i.contents)visit(i.contents);}}
        visit(guestPack?.items||[]);
        visit(guestPack?.shared||[]);
        return supplies;
      });
      const surface=terrainReader(engine.FS);
      const signs=readInscriptions(scripts);
      atlas=createGuestAtlas(engine.FS,signs,journal.caves);
      guestJournal=journal.join(atlas);
      sound=createAmbience(engine.FS);
      dialogue.voice=sound.voice;
      view=createView(canvas,surface,signs,doorSwing,engine.FS,null,$('resolution').value);
      view.setFov(Number($('fov').value));
      view.setFixedCamera($('thirdCamera').value==='fixed');
      playing=true;
      startup.step('Waiting for the host · Esc for multiplayer');
      lastTick=performance.now();
      worldFrames.request(frame);
      return;
    }
    installUsecodeFixes(engine.FS,scripts);
    canUse=readObjectUses(scripts,engine._u7_fp_flag,craftSupplies);
    const signs=readInscriptions(scripts);
    spellWords=incantations(scripts);
    const surface=terrainReader(engine.FS);
    caveGuide=createCaveGuide(surface,engine.FS);
    planSailing=(from,to)=>shipRoute(from,to,elapsed,surface,engine.FS,lastScene?.objects);
    startup.step('Starting WebGL 2');
    view=createView(canvas,surface,signs,doorSwing,engine.FS,cinematics,$('resolution').value);
    startup.step('Preparing maps and sound');
    $('difficulty').onchange();
    const roads=createRoads(surface,engine.FS);
    const makeWalker=()=>walkingRoute(roads,(x,y,z)=>engine._u7_fp_footing(x,y,z),
      (from,to)=>view.canApproach(from,to,state?.dungeon||to.toward?null:journal.contact),journal.caves,
      id=>engine._u7_fp_use(id),journal.vehicles);
    walker=makeWalker();
    // Planning replaces a walker's current path. Keep the live walk (and
    // any in-flight search) intact while the atlas previews other routes.
    let preview;
    const mapWalker={arrived:walker.arrived,plan(from,to){
      if(!planning&&!walker.running)return walker.plan(from,to);
      preview??=makeWalker();
      preview.survey(lastScene.objects);
      return preview.plan(from,to);
    }};
    $('atlas').addEventListener('close',()=>{preview?.reset();preview=null;});
    const followFromMap=()=>{
      if(vehicleRoute?.local||vehicleRoute?.docking)release();
      if(!followingRoute())followRoute();
    };
    view.setFov(Number($('fov').value));
    view.setFixedCamera($('thirdCamera').value==='fixed');
    atlas=createAtlas(engine.FS,signs,journal.manualMark,mapWalker,followFromMap,noRoute,journal.caves,journal.carpet,carpetCrossing,planSailing,journal.vehicles);
    journal.connect(atlas);
    sound=createAmbience(engine.FS);
    dialogue.voice=sound.voice;
  }
  catch(error){
    if(guest||host)sendMultiplayer({type:'leave'});
    mouse.stop();
    const reason=error.message||String(error);
    engine.fail((/webgl/i.test(reason)
      ? 'The 3D view needs WebGL 2. Check graphics acceleration and your display driver. '
      : 'Could not prepare the 3D world. ')+reason);
    return;
  }
  playing=true;
  startup.step('Starting the game engine');
  engine.play();
  if(startup.failed)return;
  startup.step('Waiting for the first view of Britannia');
  lastTick=performance.now();worldFrames.request(frame);
};
