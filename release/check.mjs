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
