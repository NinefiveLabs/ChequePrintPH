import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const base='https://github.com/NinefiveLabs/ChequePrintPH/releases/';
const version=/^([0-9]+)\.([0-9]+)\.([0-9]+)$/;
function latest(list,edition) {
  const stable=list.filter(r=>!r.draft && !r.prerelease && r.tag_name.startsWith(edition+'-v'))
    .map(r=>({...r,v:r.tag_name.slice(edition.length+2)})).filter(r=>version.test(r.v));
  assert(stable.length,'Missing stable '+edition);
  return stable.sort((a,b)=>b.v.localeCompare(a.v,'en',{numeric:true}))[0];
}
function asset(r,name){
  const a=r.assets.find(x=>x.name===name && x.state==='uploaded');
  assert(a && a.size>0 && a.browser_download_url===base+'download/'+r.tag_name+'/'+name,'Missing or invalid '+name);
  return a;
}
function download(a){
  return execFileSync('gh',['api','repos/NinefiveLabs/ChequePrintPH/releases/assets/'+a.id,'-H','Accept: application/octet-stream'],{maxBuffer:256*1024*1024});
}
export function prepare(list,fetchAsset=download){
  const s=latest(list,'standard'), p=latest(list,'pro');
  const exe=asset(s,'ChequePrintPH-Setup-V'+s.v+'.exe'), txt=asset(s,'SHA256.V'+s.v+'.txt');
  const bytes=fetchAsset(exe), notes=fetchAsset(txt);
  assert.equal(bytes.length,exe.size);
  const hash=createHash('sha256').update(bytes).digest('hex');
  if(exe.digest) assert.equal(exe.digest,'sha256:'+hash);
  if(txt.digest) assert.equal(txt.digest,'sha256:'+createHash('sha256').update(notes).digest('hex'));
  const checks=notes.toString().toLowerCase().match(/\b[a-f0-9]{64}\b/g);
  assert.deepEqual(checks,[hash],'SHA-256 mismatch');
  return {std:s.v,pro:p.v,size:(exe.size/1024).toFixed(1)+' KiB',hash};
}
export function render(input,{std,pro,size,hash}){
  let out=input.replace(/(standard-v|Setup-V|SHA256\.V|Standard V|标准版 V|"softwareVersion":")\d+\.\d+\.\d+/g,(_,prefix)=>prefix+std)
    .replace(/(pro-v|Pro V)\d+\.\d+\.\d+/g,(_,prefix)=>prefix+pro)
    .replace(/((?:Standard|Pro)[^\n<>]{0,20}(?:<em>|[|] |\x60)V)\d+\.\d+\.\d+/g,(_,prefix)=>prefix+(prefix.startsWith('Pro')?pro:std))
    .replace(/\b\d+(?:\.\d+)? KiB/g,size).replace(/\b[a-f0-9]{64}\b/gi,hash);
  assert(out.includes('standard-v'+std+'/ChequePrintPH-Setup-V'+std+'.exe'));
  assert(out.includes('standard-v'+std+'/SHA256.V'+std+'.txt'));
  assert(out.includes('tag/pro-v'+pro) && out.includes('tag/standard-v'+std));
  assert(out.includes(hash) && out.includes(size));
  return out;
}
export function ensureStandardLatest(releases, verifiedVersion, api) {
  const standard=latest(releases,'standard');
  assert.equal(standard.v,verifiedVersion);
  assert(Number.isSafeInteger(standard.id) && standard.id>0);
  if(api('latest').id!==standard.id){
    api(String(standard.id),{make_latest:'true'});
    assert.equal(api('latest').id,standard.id,'Latest did not update');
  }
  return standard.tag_name;
}
function releaseApi(resource,body){
  const args=['api','repos/NinefiveLabs/ChequePrintPH/releases/'+resource];
  if(body) args.push('--method','PATCH','--input','-');
  return JSON.parse(execFileSync('gh',args,{input:JSON.stringify(body),encoding:'utf8'}));
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const releases=JSON.parse(readFileSync(process.argv[2])).flat();
  const data=prepare(releases);
  if(process.argv[4]==='--standard-latest'){
    console.log('Verified Latest:',ensureStandardLatest(releases,data.std,releaseApi));
  }
  const site=process.argv[3];
  const changes=['README.md',site+'/index.html',site+'/zh/index.html'].map(path=>{
    const before=readFileSync(path,'utf8');
    return [path,before,render(before,data)];
  });
  for(const [path,before,after] of changes) if(before!==after)writeFileSync(path,after);
  console.log(data);
}
