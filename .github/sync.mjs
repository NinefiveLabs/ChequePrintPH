import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const base='https://github.com/NinefiveLabs/ChequePrintPH/releases/';
const version=/^([0-9]+)\.([0-9]+)\.([0-9]+)$/;
export function latest(list,edition) {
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
// The private executable stays off GitHub. Supply its digest in the public
// Pro release body, or commit only the digest in .github/pro-sha256/Vx.y.z.txt.
export function proDigest(release, stored=''){
  const matches=[...(release.body||'').matchAll(/^\s*(?:Pro\s+)?SHA-?256\s*[:=]\s*`?([a-f0-9]{64})`?\s*$/gim)];
  const values=[stored.trim(), ...matches.map(m=>m[1])].filter(Boolean).map(x=>x.toLowerCase());
  assert(values.length && values.every(v=>/^[a-f0-9]{64}$/.test(v) && v===values[0]),
    'Missing or conflicting SHA-256 for '+release.tag_name);
  return values[0];
}
export function checkStandard(s,fetchAsset=download){
  const exe=asset(s,'ChequePrintPH-Setup-V'+s.v+'.exe'), txt=asset(s,'SHA256.V'+s.v+'.txt');
  const bytes=fetchAsset(exe), notes=fetchAsset(txt);
  assert.equal(bytes.length,exe.size);
  const hash=createHash('sha256').update(bytes).digest('hex');
  if(exe.digest) assert.equal(exe.digest,'sha256:'+hash);
  if(txt.digest) assert.equal(txt.digest,'sha256:'+createHash('sha256').update(notes).digest('hex'));
  const checks=notes.toString().toLowerCase().match(/\b[a-f0-9]{64}\b/g);
  assert.deepEqual(checks,[hash],'SHA-256 mismatch');
  return {std:s.v,size:(exe.size/1024).toFixed(1)+' KiB',hash};
}
export function checkPro(p){
  assert(p.assets.length===0,'Pro must stay private');
  assert(p.body?.trim(),'Missing Pro release notes');
  let stored='';
  try { stored=readFileSync('.github/pro-sha256/V'+p.v+'.txt','utf8'); }
  catch(e){if(e.code!=='ENOENT')throw e;}
  const proHash=proDigest(p,stored);
  return {pro:p.v,proHash};
}
export function prepare(list,fetchAsset=download){
  const standard=checkStandard(latest(list,'standard'),fetchAsset);
  const pro=checkPro(latest(list,'pro'));
  assert.notEqual(standard.hash,pro.proHash,'The installers must have distinct hashes');
  return {...standard,...pro};
}
export function render(input,{std,pro,size,hash,proHash}){
  let out=input.replace(/(standard-v|ChequePrintPH-Setup-V|SHA256\.V|Standard V|标准版 V|"softwareVersion":")\d+\.\d+\.\d+/g,(_,prefix)=>prefix+std)
    .replace(/(pro-v|Pro V|ChequePrintPH-Pro-Setup-V)\d+\.\d+\.\d+/g,(_,prefix)=>prefix+pro)
    .replace(/((?:Standard|Pro)[^\n<>]{0,20}(?:<em>|[|] |\x60)V)\d+\.\d+\.\d+/g,(_,prefix)=>prefix+(prefix.startsWith('Pro')?pro:std))
    .replace(/\b\d+(?:\.\d+)? KiB/g,size);
  for(const [section,digest] of [['verify',hash],['verify-pro',proHash]]){
    const anchor=section==='verify'?'checksum':'pro-checksum';
    const marker=out.includes('<a name="'+anchor+'"></a>')?'<a name="'+anchor+'"></a>':'<details open id="'+section+'">';
    const start=out.indexOf(marker);
    assert(start>=0,'Missing digest section '+section);
    const end=out.indexOf(marker.startsWith('<a ')?'<br>':'</details>',start);
    assert(end>start);
    const block=out.slice(start,end);
    const hits=block.match(/\b[a-f0-9]{64}\b/gi)||[];
    assert.equal(hits.length,1,'Ambiguous SHA-256 section '+section);
    out=out.slice(0,start)+block.replace(hits[0],digest)+out.slice(end);
  }
  assert(out.includes('ChequePrintPH-Pro-Setup-V'+pro+'.exe') && out.includes(proHash));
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
export function releaseApi(resource,body){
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
