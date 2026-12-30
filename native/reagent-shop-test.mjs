import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
import {openReagentShop} from '../dist/first-person/spell-shop.js';

function browse(t,options={}){
  const window=new Window(),orders=[];
  globalThis.document=window.document;
  t.after(()=>{delete globalThis.document;return window.happyDOM.close();});
  const {dismiss,key}=openReagentShop({
    seller:'Mage',gold:100,offers:[
      {frame:4,price:5,owned:137,max:20},{frame:1,price:12,owned:0,max:20},{frame:3,price:25,owned:2,max:20}
    ],
    submit:order=>orders.push(order),...options
  });
  const shop=document.querySelector('#reagentShop');
  function row(frame){
    const el=shop.querySelector('[data-frame="'+frame+'"]'),field=el.querySelector('input');
    const [less,more]=el.querySelectorAll('button');
    return {el,field,less,more,type(value){
      field.value=value;
      field.dispatchEvent(new window.Event('input'));
    }};
  }
  return {dismiss,orders,row,press:(code,repeat=false)=>key(new window.KeyboardEvent('keydown',{code,repeat})),
    buy:shop.querySelector('footer button:last-child'),haggle:shop.querySelector('.reagent-haggle'),
    bill:()=>Array.from(shop.querySelectorAll('output span'),el=>el.textContent)};
}

test('in-party counts and unit prices stay visible while mixed quantities change the bill',t=>{
  const {row,buy,haggle,bill,orders,press}=browse(t,{avatarGold:30});
  const garlic=row(4),moss=row(1);
  assert.equal(haggle,null);
  assert.equal(document.activeElement,garlic.field);
  assert.equal(document.querySelectorAll('[data-frame]').length,3);
  assert.equal(garlic.el.querySelector('.reagent-name').textContent,'Garlic');
  assert.equal(moss.el.querySelector('.reagent-owned').textContent,'0');
  assert.equal(moss.el.querySelector('.reagent-price').textContent,'12 gold');
  assert.ok(garlic.less.disabled&&buy.disabled);
  garlic.more.click();
  press('ArrowUp');
  press('ArrowUp');
  garlic.less.click();
  assert.equal(garlic.field.value,'2');
  assert.equal(garlic.el.querySelector('.reagent-owned').textContent,'137');
  assert.deepEqual(bill(),['2 selected · 10 gold','Avatar · 30 gold · 20 left','Party · 100 gold · 90 left']);
  moss.type('8');
  assert.equal(moss.el.querySelector('.reagent-cost').textContent,'96 gold');
  assert.equal(bill().at(-1),'Party · 100 gold · 6 short');
  assert.ok(buy.disabled);
  buy.click();
  assert.deepEqual(orders,[]);
  moss.field.focus();
  press('ArrowDown');
  assert.deepEqual(bill(),['9 selected · 94 gold','Avatar · 30 gold · 0 left','Party · 100 gold · 6 left']);
  press('Enter');
  assert.equal(document.activeElement,buy);
  assert.deepEqual(orders,[]);
  buy.click();
  buy.click();
  assert.deepEqual(orders,[[{frame:4,quantity:2},{frame:1,quantity:7}]]);
  assert.equal(document.querySelector('#reagentShop'),null);
});

test('invalid quantities block the whole order and review returns to the error',t=>{
  const {row,buy,press,bill,orders}=browse(t);
  const garlic=row(4),moss=row(1);
  garlic.type('20');
  assert.ok(garlic.more.disabled);
  assert.deepEqual(bill(),['20 selected · 100 gold','Avatar · 100 gold · 0 left']);
  for(const amount of ['-1','1.5','','21']){
    moss.type(amount);
    assert.ok(buy.disabled);
    assert.equal(moss.field.getAttribute('aria-invalid'),'true');
    buy.click();
  }
  press('Enter');
  assert.equal(document.activeElement,moss.field);
  moss.type('0');
  assert.ok(!buy.disabled);
  buy.click();
  assert.deepEqual(orders,[[{frame:4,quantity:20}]]);
});

test('only an empty order can return to the original bargaining dialogue',t=>{
  const {row,haggle,orders}=browse(t,{canHaggle:true});
  const {more,less}=row(3);
  more.click();
  assert.ok(haggle.disabled);
  haggle.click();
  assert.deepEqual(orders,[]);
  less.click();
  haggle.click();
  haggle.click();
  assert.deepEqual(orders,['haggle']);
});

test('Escape cancels once and ignores a held key',t=>{
  const {press,row,orders}=browse(t);
  row(4).more.click();
  press('Escape',true);
  assert.deepEqual(orders,[]);
  press('Escape');
  press('Escape');
  assert.deepEqual(orders,[[]]);
});
