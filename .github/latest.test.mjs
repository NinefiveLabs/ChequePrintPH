import assert from 'node:assert/strict';
import {ensureStandardLatest} from './sync.mjs';
const list=[
  {id:1,tag_name:'standard-v1.9.9'},
  {id:2,tag_name:'standard-v1.10.0'},
  {id:3,tag_name:'pro-v3.0.0'},
  {id:4,tag_name:'standard-v2.0.0',prerelease:true},
  {id:5,tag_name:'standard-v3.0.0',draft:true}
];
for(const initial of [1,2,3]){
  let id=initial,writes=0;
  function api(path,body){
    if(body){
      assert.deepEqual(body,{make_latest:'true'});
      assert.equal(path,'2');
      id=Number(path);
      writes++;
    }else assert.equal(path,'latest');
    return {id};
  }
  assert.equal(ensureStandardLatest(list,'1.10.0',api),'standard-v1.10.0');
  assert.equal(id,2);
  assert.equal(writes,initial===2?0:1);
}
console.log('Latest selection and Pro regression tests passed');

import {readFileSync} from 'node:fs';
import {proDigest,render} from './sync.mjs';
const hash='a'.repeat(64),proHash='b'.repeat(64);
assert.equal(proDigest({body:'SHA-256: '+proHash.toUpperCase()}),proHash);
assert.throws(()=>proDigest({body:''}));
assert.throws(()=>proDigest({body:'SHA-256: '+hash},proHash));
for(const path of ['README.md','site/index.html','site/zh/index.html']){
  const sample=render(readFileSync(path,'utf8'),{std:'1.10.9',pro:'2.11.8',hash,proHash,size:'123 KiB'});
  assert.deepEqual(sample.match(/\b[a-f0-9]{64}\b/gi),[hash,proHash]);
  assert(sample.includes('ChequePrintPH-Pro-Setup-V2.11.8.exe'));
  assert(!sample.includes('/download/pro-'));
  assert(!sample.includes('V2.7.5'));
}
