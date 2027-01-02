// Dispatch the existing game dialogs. Each uses its own stylesheet's
// geometry, original game art, live DOM controls and original callbacks.
import {paintAdventure} from './ui-adventure.mjs';
import {paintBooks} from './ui-books.mjs';
import {paintCompany} from './ui-company.mjs';
import {paintControls} from './ui-controls.mjs';
import {paintCrew} from './ui-crew.mjs';
import {paintDisplay} from './ui-display.mjs';
import {paintJournal} from './ui-journal.mjs';
import {paintMaps} from './ui-maps.mjs';
import {paintMultiplayer} from './ui-multiplayer.mjs';
import {paintPack} from './ui-pack.mjs';
import {paintPanels} from './ui-panels.mjs';
import {paintSaves} from './ui-saves.mjs';
import {paintShop} from './ui-spell-shop.mjs';
import {paintStones} from './ui-stones.mjs';
import {chrome,gold,ivory,read,clamp} from './ui-chrome.mjs';

function paintUpdates(ui){
  const {W,H,dialog,hit}=ui;
  const {find,rect,label,wrap,gradient,hover,focus}=chrome(ui);
  const install=find('#installUpdate'),link=find('#downloadUpdate'),close=find('#closeUpdates');
  const compact=H<450,w=Math.min(W*.92,490),x=(W-w)/2;
  const pad=compact?12:clamp(16,W*.04,48),size=compact?15:clamp(16,W*.0108,20);
  const rows=wrap(read(find('p')),w-2*pad,size),line=size*(compact?1.4:1.6);
  const head=compact?38:58,linkH=link.hidden?0:38,bh=compact?36:46;
  const installH=install.hidden?0:bh+10;
  const h=pad*2+head+rows.length*line+12+installH+linkH+bh,y=(H-h)/2;
  rect(0,0,W,H,'#030c12af');
  rect(x,y,w,h,gradient(x,y,x+w,y+h,'#16272bf7','#081013fa'),'#bb9455');
  rect(x+5,y+5,w-10,h-10,null,'#a788547a');
  hit(dialog,x,y,w,h);
  label(read(find('h2')),W/2,y+pad+15,compact?23:30,ivory,w-2*pad,'center','',undefined,2);
  rows.forEach((s,i)=>label(s,W/2,y+pad+head+(i+.5)*line,size,'#cdcccc',w-2*pad,'center'));
  const top=y+h-pad-bh;
  function action(el,cy,width,primary){
    const l=(W-width)/2;
    rect(l,cy,width,bh,!el.disabled&&hover(el)?'#594828':primary?'#3e3020':'#0c171bf2',focus(el)?ivory:'#bb9455');
    if(primary||install.hidden)rect(l+4,cy+4,width-8,bh-8,null,'#cfa66859');
    label(read(el).toUpperCase(),W/2,cy+bh/2,14,el.disabled?'#99958d':ivory,width-16,'center','',undefined,2);
    hit(el,l,cy,width,bh);
  }
  if(!install.hidden)action(install,top-linkH-installH,Math.min(258,w-2*pad),true);
  if(!link.hidden){
    const l=W/2-103;
    label(read(link),W/2,top-24,16,hover(link)?'white':gold,194,'center');
    rect(l+16,top-11,174,1,gold);
    if(focus(link))rect(l,top-41,206,34,null,gold);
    hit(link,l,top-41,206,34);
  }
  action(close,top,install.hidden?134:110,false);
}

export function paintDialog(ui){
  const d=ui.dialog;
  if(d.id==='updates')return paintUpdates(ui);
  if(d.id==='help')return paintControls(ui);
  if(d.id==='displayOptions')return paintDisplay(ui);
  if(d.id==='multiplayer')return paintMultiplayer(ui);
  if(d.id==='crew')return paintCrew(ui);
  if(d.id==='adventure')return paintAdventure(ui);
  if(d.id==='company')return paintCompany(ui);
  if(d.id==='saves')return paintSaves(ui);
  if(d.id==='journal')return paintJournal(ui);
  if(d.id==='spellShop'||d.id==='reagentShop')return paintShop(ui);
  if(d.matches('.stone-dialog'))return paintStones(ui);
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
