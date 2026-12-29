// Dispatch the existing game dialogs. Each uses its own stylesheet's
// geometry, original game art, live DOM controls and original callbacks.
import {paintAdventure} from './ui-adventure.mjs';
import {paintBooks} from './ui-books.mjs';
import {paintCompany} from './ui-company.mjs';
import {paintControls} from './ui-controls.mjs';
import {paintJournal} from './ui-journal.mjs';
import {paintMaps} from './ui-maps.mjs';
import {paintPack} from './ui-pack.mjs';
import {paintPanels} from './ui-panels.mjs';
import {paintSaves} from './ui-saves.mjs';

export function paintDialog(ui){
  const d=ui.dialog;
  if(d.id==='help')return paintControls(ui);
  if(d.id==='adventure')return paintAdventure(ui);
  if(d.id==='company')return paintCompany(ui);
  if(d.id==='saves')return paintSaves(ui);
  if(d.id==='journal')return paintJournal(ui);
  if(d.matches('#atlas,#clothMap'))return paintMaps(ui);
  if(d.matches('.reader,.grimoire'))return paintBooks(ui);
  if(d.matches('.fit-full,.inspect-item,.inventory,.loot-window,.plaque-pack'))return paintPack(ui);
  if(d.matches('#inscription,.number-prompt'))return paintPanels(ui);
  // Future message dialogs should always leave an actionable way back.
  const {W,H,box,button,text,lines,hit}=ui;
  const w=Math.min(W*.95,620),x=(W-w)/2;
  const children=[...d.querySelectorAll('button:not([hidden])')];
  const content=[...d.querySelectorAll('h2,p')].flatMap(el=>lines(el.textContent,w-48,18));
  const height=content.length*26+122,y=(H-height)/2;
  box(0,0,W,H,'#030c12af',null);box(x,y,w,height);
  hit(d,x,y,w,height);
  content.forEach((s,i)=>text(s,W/2,y+36+i*26,18));
  const cell=(w-36)/Math.max(1,children.length);
  children.forEach((el,i)=>button(el,x+20+i*cell,y+height-68,cell-5,44));
}
