import {matches,category} from '../public/search.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const load=name=>JSON.parse(readFileSync('public/'+name+'.json'));
const brands=load('brands');
assert.ok(brands.length > 0 && new Set(brands.map(b=>b.name)).size===brands.length);
for(const b of brands) for(const alias of b.aliases) assert.ok(matches(b.name,alias,brands),alias);
assert.ok(matches('Кока-Кола','cocacola',brands));
assert.ok(matches('ramstore.com.mk','рамстор',brands));
assert.ok(!matches('мама','A1',brands));
const group=g=>category(g,'2026-12-31','12:00');
const game={start:'2026-12-01',end:'2026-12-31'};
assert.equal(group(game),'active');
assert.equal(group({...game,endTime:'12:00'}),'archive');
assert.equal(group({kind:'result'}),'winners');
assert.equal(group({}),'unknown');
assert.equal(group({end:game.end}),'dated');
const reviewed=load('campaigns'), leads=load('discoveries');
for(const [list,key] of [[reviewed,'id'],[leads,'url']]){
  assert.equal(new Set(list.map(g=>g[key])).size,list.length);
  for(const g of list){
    assert.equal(new URL(g.url).protocol,'https:');
    for(const d of [g.start,g.end].filter(Boolean)) assert.equal(new Date(d).toISOString().slice(0,10),d);
    if(g.start && g.end) assert.ok(g.start<=g.end,g.title);
  }
}
console.log({brands:brands.length,reviewed:reviewed.length,leads:leads.length});

import {rulesDocument} from '../public/search.mjs';
assert.ok(rulesDocument({pageTitle:'Правила за наградна игра'}));
assert.ok(rulesDocument({url:'https://example.mk/Pravila-na-igra.pdf'}));
assert.ok(!rulesDocument({title:'Купи, наздрави, освои!'}));
assert.ok(!rulesDocument({kind:'result',title:'Правила и добитници'}));

import {instant,soon,free,agenda,prizeMatch} from '../public/planner.mjs';
const clock=Date.parse('2027-01-01T12:00Z');
const sample={end:'2027-01-04',endTime:'13:00',drawDate:'2027-01-05'};
assert.equal(instant('2027-07-01','14:00'),Date.parse('2027-07-01T12:00Z'));
assert.ok(soon(sample,clock));
assert.ok(!soon(sample,clock-1));
assert.ok(!soon(sample,clock+72*3600000));
assert.ok(!soon({...sample,kind:'result'},clock));
assert.deepEqual(agenda([sample,{kind:'result',end:sample.end}],clock).map(x=>x.kind),['end','draw']);
assert.ok(free({entry:'Без купување'}));
assert.ok(!free({entry:'Купете производ и испратете сметка'}));
assert.ok(!free({}));
assert.ok(prizeMatch({prizes:[{description:'Патување во Рим'}]},'trip'));

import {receiptFields,containsCode} from '../public/planner.mjs';
assert.deepEqual(receiptFields('БР. 00123 31.12.2026 ВКУПНО 349,50'),{date:'2026-12-31',number:'00123',cost:'349.50'});
assert.ok(containsCode('Код AB-123.', 'ab-123'));
assert.ok(!containsCode('Код XAB-123', 'AB-123'));
assert.ok(!containsCode('Код AB-123', '123'));
assert.ok(!containsCode('Код AB-123', 'AB.123'));
assert.ok(prizeMatch({prize:'Фрижидер'},'home'));

import {aggregate,checkCodes} from '../public/planner.mjs';
const stats=aggregate([[{count:2,cost:20.55,date:'2026-12-31'},{count:3,cost:1.25,date:'2027-01-03',won:'voucher'}]],'2027');
assert.deepEqual(stats,{count:3,spent:1.25,wins:1,receipts:0,games:1,byMonth:{'2027-01':3}});
const winner={winnerHashes:['5994471abb01112afcc18159f6cc74b4f511b99806da59b3caf5a9c173cacfc5']};
assert.deepEqual(await checkCodes([{code:'12345'}],[winner]),[winner]);
assert.deepEqual(await checkCodes([{code:'012345'}],[winner]),[]);
assert.equal(await checkCodes([{code:'12345'}],[]),null);
assert.equal(prizeMatch({prize:'Подарочна картичка од 5000 денари'},'money'),false);
assert.equal(prizeMatch({prize:'Парична награда од 5000 денари'},'money'),true);
import {publisherCards} from '../public/search.mjs';
const awtGame={url:'https://awt.mk/nagradni-igri/nagradna-igra-2/'};
const awtRules={url:'https://awt.mk/media/1564/pravila-za-nagradna-igra-libresse.pdf'};
const permit={url:'https://awt.mk/media/1565/dozvola-za-nagradna-igra-libresse.pdf'};
const resultDoc={...permit,kind:'result'};
assert.deepEqual(publisherCards([awtGame,permit,awtRules,resultDoc]),[{...awtGame,rulesUrl:awtRules.url},resultDoc]);
assert.deepEqual(publisherCards([awtGame]),[awtGame]);
