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
