// Keep original string offsets, locals and externs. If the new body needs
// a new menu key, append it at the old end of the string table.
function updatedRecord(record,code,body,text){
  const label=new TextEncoder().encode(text?text+'\0':'');
  const dataSize=record[4]|record[5]<<8;
  const out=new Uint8Array(code+label.length+body.length);
  out.set(record.subarray(0,6+dataSize));
  out.set(label,6+dataSize);
  out.set(record.subarray(6+dataSize,code),6+dataSize+label.length);
  out.set(body,code+label.length);
  const words=new DataView(out.buffer);
  words.setUint16(2,out.length-4,true);
  words.setUint16(4,dataSize+label.length,true);
  return out;
}

// Tseramed offers both the player's name and the title "Avatar". With
// the default name Exult merges the answers, so declining to lie becomes
// impossible. Parentheses aren't allowed in the player's name.
function rangerTitle(record,code,operands){
  const body=new Uint8Array(record.subarray(code));
  // pushs for add_answer, comparison and remove_answer, respectively.
  for(const offset of operands)body.set(record.subarray(4,6),offset+1);
  return updatedRecord(record,code,body,'Avatar (my title)');
}

function jump(from,to,opcode=0x06){
  const distance=to-(from+3);
  return [opcode,distance&255,(distance>>8)&255];
}

// Run each addition at the end of the function, then replay the displaced
// whole instructions. All original branch targets keep their offsets.
function insertBefore(body,offset,extra,size=3){
  const start=body.length;
  body.push(...extra,...body.slice(offset,offset+size));
  body.push(...jump(body.length,offset+size));
  body.splice(offset,3,...jump(offset,start));
}

// At quality 9 the plaque has pushed the ordinary ring (640). Build a
// list for the same nearby-item loop used by the hammer and gold clues.
// The script only checks for presence, leaving the actual ring intact.
function penumbraRings(record,code){
  const body=Array.from(record.subarray(code));
  const extra=[295,296,297,298,759]; // wedding, invisibility, protection, regeneration, Ethereal
  insertBefore(body,0x8f,[
    ...extra.flatMap(n=>[0x1f,n&255,n>>8]),
    0x1e,extra.length+1,0 // array before pop into local 2
  ]);
  return updatedRecord(record,code,body);
}

// Lord British normally reaches the earlier murder through job, Britannia,
// friends, Iolo and Trinsic. Offer Finnigan's lead on the opening menu.
function earlierMurder(record,code){
  const body=Array.from(record.subarray(code));
  const topic=[0x1d,record[4],record[5]]; // pushs at the old data size
  insertBefore(body,0x0a5,[
    0x42,0x5b,0, 0x42,0xd1,0, 0x10,0x0e, // heard Finnigan && !referred to Patterson
    0x05,7,0, ...topic, 0x39,5,0,1       // add_answer
  ]);
  // Enter the king's account of the earlier case. Balance its pop_answers
  // at 030e just like the Trinsic submenu, without answering for the player.
  const match=[...topic, 0x07,1,0,7,0, 0x39,7,0,0]; // cmps, push_answers
  insertBefore(body,0x2e0,[...match,...jump(body.length+match.length,0x303)]);
  // Both routes retire the shortcut and offer "ritualistic" and "killer".
  // Only the original "ritualistic" response sets the referral at 0333.
  insertBefore(body,0x312,[...topic, 0x39,6,0,1]); // remove_answer
  return updatedRecord(record,code,body,'murder in Britain');
}

// Beverlea's self-service shop takes payment even after the sextant is
// gone. Use the one ordinary sextant on the table as the stock record.
function beverleaSextant(record,code){
  const body=Array.from(record.subarray(code));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const stock=[0x21,17,0]; // payment result local, unused until 031c
  const menu=body.length;
  body.push(
    ...body.slice(0x118,0x11f), // original add_answer for all seven wares
    0x14,0x14,...push(650),     // mask 0, distance 0, sextant
    0x14,0x14,...push(2),...push(1764),...push(947),0x1e,5,0,
    0x38,0x35,0,4, 0x12,17,0, // find_nearby([947,1764,2,0,0],650,0,0)
    ...stock,0x38,0x42,0,1,...push(2),0x1a, // get_lift != 2 (also true if absent)
    0x05,7,0, ...body.slice(0x337,0x33e)    // remove_answer("sextant")
  );
  body.push(...jump(body.length,0x11f));
  body.splice(0x118,3,...jump(0x118,menu));

  const full=body.length;
  body.push(0x1c,record[4],record[5],0x33,...jump(full+4,0x337));
  // No dialogue or input between the gold check, delivery and original
  // debit. A failed add_party_items leaves both gold and stock in place.
  const sale=[
    ...body.slice(0x30c,0x315),...push(-357),0x38,0x28,0,4, // count party gold
    ...push(20),0x18                                      // >= 20
  ];
  sale.push(...jump(body.length+sale.length,0x32c,0x05)); // original insufficient funds
  sale.push(0x14,0x14,0x14,...push(650),0x13,0x38,0x2c,0,5); // one permanent sextant
  sale.push(...jump(body.length+sale.length,full,0x05));
  sale.push(...stock,0x39,0x6f,0,1); // remove only the display item
  insertBefore(body,0x30b,sale,4); // replay push true and pushi -359
  return updatedRecord(record,code,body,'"Thou hast no room for the sextant. Come back when thou canst carry it."');
}

// Brion takes Addom's crystal before offering the viewer. If the party
// left or had no room, only the handoff survives. In this release 04f8:03ad
// is the sole removal of Addom. remove_npc leaves him alive, waiting and
// off-map, even across saves. A death, a purchase or an offer won't suffice.
function brionViewer(record,code){
  const body=Array.from(record.subarray(code));
  const addom=body.slice(0x3aa,0x3ad); // pushi -164
  const offer=body.slice(0x3b8,0x3bf); // add_answer("want crystal")
  const retry=[
    ...addom, 0x38,0x37,0,1, 0x10,        // !is_dead
    ...addom, 0x38,0x1c,0,1, 0x1f,15,0, 0x22,0x0e, // schedule == wait
    ...addom, 0x38,0xb6,0,1, 0x1f,255,255, 0x22,0x0e, // map == -1
    0x1f,1,0, 0x1f,0x99,0xfe, 0x1f,2,3, 0x1f,0x9b,0xfe,
    0x38,0x28,0,4, 0x10,0x0e,             // no viewer (770/1) in the party
    0x05,offer.length,0, ...offer
  ];
  insertBefore(body,0x70,[
    0x42,0xdd,1, 0x42,6,2, 0x0e,          // offer heard and Addom met
    0x42,0xed,1, 0x10,0x0e,               // no outstanding crystal
    0x42,0xf0,1, 0x10,0x0e,               // viewer not yet awarded
    0x05,retry.length,0, ...retry
  ]);
  return updatedRecord(record,code,body);
}

// Only the Deceit quake at (2758,956) has quality 15. Use 06bd's
// existing party exemption so its six seconds of scripted poses never
// take over walking. Keep the tremor and nearby NPC reactions.
function deceitQuake(record,code){
  const body=Array.from(record.subarray(code));
  insertBefore(body,0x2e,[
    0x3e,0x38,0x14,0,1, 0x44,15,0x22,0x0f // in_party flag OR get_item_quality(item) == 15
  ]);
  return updatedRecord(record,code,body);
}

// The plank checks its own solidity (argument 3), so even surf blocks
// deployment. Test the nearby object (loop local 7). Keep anything resting
// on the plank at lift 1 or 2 from being stranded when it folds back up.
function gangplank(record,code){
  const body=Array.from(record.subarray(code));
  body[0x8a]=7;
  // Before combining the bounds and exclusions, OR is_solid with the
  // object's lift. Reuse the existing position[3] read from local 8.
  insertBefore(body,0x90,[...body.slice(0x68,0x6e),0x0f]);
  return updatedRecord(record,code,body);
}

// All three generators run 0806 once for the four quarters of the shell.
// At five ticks per second, hold the first four cracking frames for three
// ticks each, then let the final three frames burst at full speed. The
// rubble lands on tick 15. Keep the original 03c8 callback after it.
function generatorCollapse(record,code){
  const body=Array.from(record.subarray(code));
  const next=0x4e,delay=0x27,repeat=0x0b;
  const sequence=[next,delay,2,repeat,-3,3,next,next,next];
  // The callback is already on the stack. ARRC pops the first item first.
  body.splice(0x7f,3,...jump(0x7f,body.length));
  for(const op of sequence.reverse())body.push(0x1f,op&255,(op>>8)&255);
  body[0x8a]=sequence.length+2;
  body.push(...jump(body.length,0x89));
  return updatedRecord(record,code,body);
}

// Offsets are relative to each function's first instruction.
const jumps=new Map([
  // Only skip the printed-reference checks. Finnigan still evaluates the
  // murder report and Batlin still requires the missions and ceremony.
  [0x886,[[0,0x2eb]]],         // Both password offers and the later request return true.
  [0x84f,[[0x2d3,0x2d7]]],    // Omit Batlin's introduction to the two book questions.
  [0x41a,[[0x06c,0x076]]],    // Older failed saves can finish by speaking to Batlin.
  [0x852,[[0,0x265]]],         // Original success code clears confusion and flag 0x38.
  // "spells" and "reagents" each open a shop with its own Cancel button.
  // Skip the extra yes/no question before each call.
  [0x418,[[0x0fa,0x10a],[0x11c,0x12c]]], // Nystul
  [0x44a,[[0x0e5,0x0f5],[0x107,0x117]]], // Rudyom
  [0x466,[[0x112,0x122],[0x134,0x144]]]  // Nicodemus
]);
const patchedFunctions=new Set([0x334,0x40a,0x417,0x434,0x4ad,0x4f8,0x622,0x6bd,0x806,0x82c,0x8f2,0x948,...jumps.keys()]);

// Only the 3D tab installs this temporary overlay in MEMFS before
// Exult opens its files. Never write to the installed game or saves.
export function installUsecodeFixes(fs,scripts){
  if(scripts.length!==1521368||fs.readdir('/blackgate').some(name=>name.toLowerCase()==='patch'))return false;
  // FNV-1a of the installed Black Gate USECODE. Never apply offsets to a
  // different release, a translation, or previously edited scripts.
  let hash=0x811c9dc5;
  for(let i=0;i<scripts.length;i++)hash=Math.imul(hash^scripts[i],0x1000193);
  if((hash>>>0)!==0x1ff88314)return false;

  // Copy just the affected records including text, locals and externs.
  // In this release each record starts with a 16-bit ID and body size.
  const word=i=>scripts[i]|scripts[i+1]<<8;
  const records=new Map();
  for(let start=0;start<scripts.length;){
    const id=word(start),end=start+4+word(start+2);
    if(patchedFunctions.has(id)){
      const externs=start+6+word(start+4)+4;
      const code=externs+2+2*word(externs);
      const source=scripts.subarray(start,end);
      const offsets=id===0x40a?[0x270,0x277,0x27f]:id===0x8f2?[0x104,0x12d,0x135]:null;
      const bytes=offsets?rangerTitle(source,code-start,offsets):
        id===0x334?penumbraRings(source,code-start):
        id===0x417?earlierMurder(source,code-start):
        id===0x4ad?beverleaSextant(source,code-start):
        id===0x4f8?brionViewer(source,code-start):
        id===0x6bd?deceitQuake(source,code-start):
        id===0x806?generatorCollapse(source,code-start):
        id===0x82c?gangplank(source,code-start):new Uint8Array(source);
      records.set(id,bytes);
      for(const [from,to] of jumps.get(id)??[]){
        // Replace a three-byte instruction with a relative jump.
        bytes.set(jump(from,to),code-start+from);
      }
      // Beds and bedrolls advance the clock immediately. Start the original
      // fade-in and wake-up sequence after 2 ticks instead of 33 (6.6 s).
      if(id===0x622)bytes[code-start+0x159]=2;
      // Exult docs/usecode_bugs.txt, "Selling flour". The stock script
      // asks for a closed sack AND a butter churn.
      if(id===0x434)bytes[code-start+0x7c]=13;
      if(id===0x948)fixFlourTrade(bytes.subarray(code-start));
    }
    start=end;
  }
  if(records.size!==patchedFunctions.size)return false;
  const patch=new Uint8Array([...records.values()].reduce((n,record)=>n+record.length,0));
  let pos=0;
  for(const bytes of records.values()){
    patch.set(bytes,pos);
    pos+=bytes.length;
  }
  fs.mkdir('/blackgate/patch');
  fs.writeFile('/blackgate/patch/usecode',patch);
  return true;
}

function fixFlourTrade(trade){
  // Keep frame 14. Substitute frame 13 for 15 in the menu, count and
  // removal instructions. Frame 0 is an open sack and cannot be sold.
  trade[0x38]=trade[0xb6]=13;

  // Reject a zero total. Reuse the spent yes/no local for the total so
  // Willy announces both kinds of sack. Preserve all branch targets, the
  // 4-gold calculation and the original payment-before-removal check.
  trade.set([
    0x21,3,0, 0x21,4,0, 0x09, 0x12,2,0, // local 2 = count14 + count13
    0x21,2,0, 0x14, 0x22                 // local 2 == 0
  ],0x4a);
  trade[0x7a]=2; // addsv local 2
}
