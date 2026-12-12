const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..','..');const Scene=require(root+'/src/scene.js');
require('@rdkit/rdkit')({locateFile:f=>path.join(path.dirname(require.resolve('@rdkit/rdkit')),f)}).then(R=>{
 const key=JSON.parse(fs.readFileSync(__dirname+'/work/key.json'));const run={1:{},2:{}};
 for(const r of [1,2])for(let b=1;b<=6;b++)Object.assign(run[r],JSON.parse(fs.readFileSync(__dirname+`/work/out/run${r}_b${b}.json`)));
 const can=s=>{try{const w=process.stderr.write;process.stderr.write=()=>true;try{return s?Scene.canonicalSmiles(R,s):null;}finally{process.stderr.write=w;}}catch(e){return null;}};
 for(const e of key){e.v1=can(run[1][e.img]);e.v2=can(run[2][e.img]);e.o1=e.v1===e.want;e.o2=e.v2===e.want;e.raw1=run[1][e.img];e.raw2=run[2][e.img];}
 const c=(f)=>key.filter(f).length;const N=key.length;
 console.log('missing',c(e=>!run[1][e.img]),c(e=>!run[2][e.img]),'invalid smiles',c(e=>run[1][e.img]&&!e.v1),c(e=>run[2][e.img]&&!e.v2));
 console.log('run1',c(e=>e.o1),'run2',c(e=>e.o2),'both',c(e=>e.o1&&e.o2),'either',c(e=>e.o1||e.o2),'of',N,'| same answer in both runs',c(e=>e.v1&&e.v1===e.v2),'same and right',c(e=>e.v1===e.v2&&e.o1),'same and wrong',c(e=>e.v1&&e.v1===e.v2&&!e.o1));
 const tab=(name,f)=>{const s=key.filter(f);console.log(name,'n',s.length,'run1',s.filter(e=>e.o1).length,'run2',s.filter(e=>e.o2).length,'both',s.filter(e=>e.o1&&e.o2).length,'agree',s.filter(e=>e.v1&&e.v1===e.v2).length);};
 tab('page reads (today)',e=>e.ok);tab('page does not read',e=>!e.ok);tab('marked incorrect when drawn',e=>e.flagged);tab('not read and marked',e=>!e.ok&&e.flagged);
 tab('charged',e=>e.charged);tab('neutral',e=>!e.charged);for(const el of ['N','O','Cl','Br'])tab('with '+el,e=>e.het.includes(el));
 console.log('page or vision(both)',c(e=>e.ok||(e.o1&&e.o2)),'page wrong & vision agree&right',c(e=>!e.ok&&e.o1&&e.o2),'page right & vision not both',c(e=>e.ok&&!(e.o1&&e.o2)));
 console.log('--- wrong in at least one run');
 for(const e of key.filter(e=>!(e.o1&&e.o2)))console.log(e.img,e.ok?'P+':'P-',e.flagged?'W':'-',e.want,'| 1:',e.o1?'ok':e.raw1,'| 2:',e.o2?'ok':e.raw2);
 fs.writeFileSync(__dirname+'/work/scored.json',JSON.stringify(key));
});
