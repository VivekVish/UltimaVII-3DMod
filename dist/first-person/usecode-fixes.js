// Tseramed offers both the player's name and the title "Avatar". With
// the default name Exult merges the answers, so declining to lie becomes
// impossible. Give only the title a distinct menu key in both encounters.
// Growing the string table keeps all existing strings and code-relative
// jumps intact. Parentheses aren't allowed in the player's name.
function rangerTitle(record,code,operands){
  const label=new TextEncoder().encode('Avatar (my title)\0');
  const dataSize=record[4]|record[5]<<8;
  const out=new Uint8Array(record.length+label.length);
  out.set(record.subarray(0,6+dataSize));
  out.set(label,6+dataSize);
  out.set(record.subarray(6+dataSize),6+dataSize+label.length);
  const words=new DataView(out.buffer);
  words.setUint16(2,out.length-4,true);
  words.setUint16(4,dataSize+label.length,true);
  // pushs for add_answer, comparison and remove_answer, respectively.
  for(const offset of operands)words.setUint16(code+label.length+offset+1,dataSize,true);
  return out;
}

// Only the printed-reference checks are skipped. Finnigan still evaluates
// the murder report and Batlin still requires the missions and ceremony.
// Offsets are relative to each function's first instruction.
const referenceChecks=new Map([
  [0x886,[0,0x2eb]],         // Both password offers and the later request return true.
  [0x84f,[0x2d3,0x2d7]],    // Omit Batlin's introduction to the two book questions.
  [0x41a,[0x06c,0x076]],    // Older failed saves can finish by speaking to Batlin.
  [0x852,[0,0x265]]          // Original success code clears confusion and flag 0x38.
]);
const patchedFunctions=new Set([0x40a,0x434,0x8f2,0x948,...referenceChecks.keys()]);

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
      const bytes=offsets?rangerTitle(source,code-start,offsets):new Uint8Array(source);
      records.set(id,bytes);
      if(referenceChecks.has(id)){
        // Replace one three-byte instruction with a relative jump. Leave
        // the original reward, dialogue and inventory branches in place.
        const [from,to]=referenceChecks.get(id);
        const distance=to-(from+3);
        bytes.set([0x06,distance&255,distance>>8],code-start+from);
      }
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
