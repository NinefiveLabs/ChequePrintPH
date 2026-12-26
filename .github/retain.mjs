import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {latest,checkStandard,checkPro,render,ensureStandardLatest,releaseApi} from './sync.mjs';

const repo='NinefiveLabs/ChequePrintPH';
const editions=['standard','pro'];
const files=['README.md','site/index.html','site/zh/index.html'];
const read=path=>readFileSync(path,'utf8');
const parse=path=>JSON.parse(read(path));
const gh=(...args)=>execFileSync('gh',['api',...args],{encoding:'utf8',maxBuffer:32*1024*1024});
const api=path=>JSON.parse(gh('repos/'+repo+'/'+path));
const releases=()=>JSON.parse(gh('--paginate','--slurp','repos/'+repo+'/releases?per_page=100')).flat();
const ref=tag=>api('git/ref/tags/'+tag).object.sha;
const request=url=>execFileSync('curl',['--proto','=https','-fsSL','--retry','2','--max-time','45',url],{maxBuffer:32*1024*1024});
const verify=(edition,r)=>edition==='standard'?checkStandard(r,a=>request(a.browser_download_url)):checkPro(r);
function cmp(a,b){
  const x=a.split('.').map(BigInt),y=b.split('.').map(BigInt);
  for(let i=0;i<3;i++) if(x[i]!==y[i])return x[i]>y[i]?1:-1;
  return 0;
}
export function older(list,edition,keep){
  assert(editions.includes(edition));
  assert.equal(latest(list,edition).id,keep.id);
  return list.filter(r=>{
    const match=/^(standard|pro)-v(\d+\.\d+\.\d+)$/.exec(r.tag_name);
    return match && match[1]===edition && r.draft===false && r.prerelease===false &&
      r.id!==keep.id && cmp(match[2],keep.v)<0;
  });
}
const signature=r=>[r.id,r.tag_name,r.draft,r.prerelease,r.updated_at,r.assets.map(a=>[a.id,a.name,a.size,a.digest])];
export function select(list,previous,check=verify){
  const data={},plans=[],blocked=[];
  for(const edition of editions){
    const keep=latest(list,edition);
    try{
      assert(cmp(keep.v,previous[edition])>=0,'Would roll back published version');
      const result=check(edition,keep);
      assert(!result.proHash || result.proHash!==data.hash,'Identical installer hashes');
      Object.assign(data,result);
      plans.push({edition,keep,old:older(list,edition,keep)});
    }catch(e){
      console.error('Keeping previous '+edition+': '+e.message);
      blocked.push(edition);
      const tag=edition+'-v'+previous[edition];
      const prior=latest(list.filter(r=>r.tag_name===tag),edition);
      Object.assign(data,check(edition,prior));
    }
  }
  assert.notEqual(data.hash,data.proHash);
  return {data,plans,blocked};
}
export function retire(plan,ops){
  const {edition,keep,old}=plan;
  ops.verify(edition,keep);
  for(const target of old){
    const current=ops.list();
    assert.deepEqual(signature(latest(current,edition)),signature(keep),'Latest changed');
    const candidate=older(current,edition,keep).find(x=>x.id===target.id);
    assert(candidate,'Release no longer eligible');
    assert.deepEqual(signature(candidate),signature(target),'Old release changed');
    assert.equal(ops.ref(keep.tag_name),keep.sha,'New tag moved');
    assert.equal(ops.ref(target.tag_name),target.sha,'Old tag moved');
    ops.remove('releases/'+target.id);
    assert.equal(ops.ref(target.tag_name),target.sha,'Old tag moved during removal');
    ops.remove('git/refs/tags/'+target.tag_name);
    console.log('Removed '+target.tag_name);
  }
}
function stage(list,file){
  const previous={};
  for(const edition of editions){
    const versions=new Set([...read('README.md').matchAll(new RegExp('releases/tag/'+edition+'-v(\\d+\\.\\d+\\.\\d+)','g'))].map(m=>m[1]));
    assert.equal(versions.size,1);
    previous[edition]=[...versions][0];
  }
  const state=select(list,previous);
  for(const plan of state.plans){
    for(const r of [plan.keep,...plan.old])r.sha=ref(r.tag_name);
    if(plan.edition==='standard')ensureStandardLatest(list,state.data.std,releaseApi);
  }
  for(const path of files)writeFileSync(path,render(read(path),state.data));
  if(process.env.GITHUB_ACTIONS==='true'){
    const log='CHANGELOG.md';
    let history=read(log);
    const entries=[];
    for(const {keep} of state.plans){
      const marker='<!-- release '+keep.tag_name+' -->';
      if(history.includes(marker))continue;
      const title=keep.tag_name.startsWith('pro-')?'Pro':'Standard';
      const body=(keep.body||'').replace(/^Pro SHA-256:.*$/gm,'').trim();
      if(body)entries.push(marker+'\n## '+title+' V'+keep.v+'\n\n'+body);
    }
    if(entries.length){
      const index=history.indexOf('## ');
      assert(index>0);
      const start=history.lastIndexOf('<!-- release ',index);
      const cut=start<0?index:start;
      writeFileSync(log,history.slice(0,cut)+entries.join('\n\n')+'\n\n'+history.slice(cut));
      execFileSync('git',['add','--',log]);
    }
  }
  writeFileSync(file,JSON.stringify(state));
}
function finish(state){
  // Only proceed after Pages and the repository README agree with this run.
  const remote=api('contents/README.md?ref=main');
  assert.equal(Buffer.from(remote.content,'base64').toString(),read('README.md'));
  for(const path of files)assert.equal(render(read(path),state.data),read(path));
  const failures=[...state.blocked];
  for(const plan of state.plans){
    try{
      retire(plan,{list:releases,ref,
        verify(edition,keep){
          const now=latest(releases(),edition);
          assert.deepEqual(signature(now),signature(keep));
          assert.equal(ref(now.tag_name),keep.sha);
          if(edition==='standard')assert.equal(releaseApi('latest').id,now.id);
          request('https://github.com/'+repo+'/releases/tag/'+now.tag_name);
          const data=verify(edition,now);
          for(const key of Object.keys(data))assert.equal(state.data[key],data[key]);
          console.log('Verified '+keep.tag_name+'; older stable releases: '+plan.old.length);
        },
        remove:path=>gh('-X','DELETE','repos/'+repo+'/'+path)
      });
    }catch(e){console.error(plan.edition,e.message);failures.push(plan.edition);}
  }
  assert.equal(failures.length,0,'Review blocked editions: '+failures.join(', '));
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  assert.equal(process.env.GITHUB_REPOSITORY,repo);
  const [mode,file]=process.argv.slice(2);
  if(mode==='stage')stage(parse(file).flat(),file+'.plan');
  else if(mode==='finish')finish(parse(file+'.plan'));
  else throw Error('Unknown mode');
}
