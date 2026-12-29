// Saves and assets use stable IDs. Only the numbers appear in the picker.
const ids=['classic','black','east-asian','south-asian','eastern-european','latino','native-american'];
export const portraits=Object.freeze(ids.map((id,i)=>({id,label:String(i+1).padStart(2,'0')})));
const known=new Set(ids);
export function portraitId(value){
  return known.has(value)?value:'classic';
}
