import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
import {openSpellShop} from '../dist/first-person/spell-shop.js';

function browse(t,options={}){
  const window=new Window(),orders=[];
  globalThis.document=window.document;
  t.after(()=>{delete globalThis.document;return window.happyDOM.close();});
  const controller=openSpellShop({
    seller:'Mage',gold:100,offers:[
      {id:25,price:80},{id:9,price:20},{id:8,price:20,owned:true},{id:13,price:10}
    ],
    submit:ids=>orders.push(ids),...options
  });
  const find=selector=>document.querySelector('#spellShop '+selector);
  return {...controller,orders,spell:id=>find('[data-spell="'+id+'"]'),
    buy:find('footer button:last-child'),cancel:find('footer button:first-of-type'),
    bill:()=>Array.from(document.querySelectorAll('#spellShop output span'),el=>el.textContent)};
}

test('basket groups only offered spells and settles once at the quoted prices',t=>{
  const {spell,buy,bill,orders}=browse(t,{avatarGold:30});
  assert.deepEqual(Array.from(document.querySelectorAll('h3'),h=>h.textContent),['First Circle','Third Circle']);
  assert.equal(spell(24),null);
  assert.ok(spell(8).disabled);
  assert.equal(spell(8).querySelector('small').textContent,'Owned');
  spell(8).click();
  assert.ok(buy.disabled);
  spell(9).click();
  assert.equal(spell(9).getAttribute('aria-pressed'),'true');
  assert.deepEqual(bill(),['1 selected · 20 gold','Avatar · 30 gold · 10 left','Party · 100 gold · 80 left']);
  spell(25).click();
  spell(13).click();
  assert.ok(buy.disabled);
  assert.equal(bill().at(-1),'Party · 100 gold · 10 short');
  buy.click();
  assert.deepEqual(orders,[]);
  spell(13).click();
  assert.equal(spell(13).getAttribute('aria-pressed'),'false');
  assert.deepEqual(bill(),['2 selected · 100 gold','Avatar · 30 gold · 0 left','Party · 100 gold · 0 left']);
  assert.ok(!buy.disabled);
  buy.click();
  buy.click();
  assert.deepEqual(orders,[[9,25]]);
  assert.equal(document.querySelector('#spellShop'),null);
});

test('no spellbook permits browsing and cancelling but never checkout',t=>{
  const {spell,buy,cancel,bill,orders}=browse(t,{hasBook:false});
  assert.match(document.querySelector('.spell-requirement').textContent,/spellbook/i);
  spell(25).click();
  assert.deepEqual(bill(),['1 selected · 80 gold','Avatar · 100 gold · 20 left']);
  assert.ok(buy.disabled);
  cancel.click();
  assert.deepEqual(orders,[[]]);
});

test('all spells learned leaves a way back, and engine dismissal sends no reply',t=>{
  const {dismiss,buy,cancel,orders}=browse(t,{offers:[{id:8,price:20,owned:true}]});
  assert.match(document.querySelector('.spell-requirement').textContent,/every spell/);
  assert.equal(document.activeElement,cancel);
  assert.ok(buy.disabled);
  dismiss();
  cancel.click();
  assert.deepEqual(orders,[]);
});
