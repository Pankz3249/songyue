const fs=require('node:fs'),root=__dirname+'/';
globalThis.LG={};for(const file of ['atelier','tailor'])require(root+file+'.js');
let packed=[];
// 每个顶点存放三个定点坐标、两个 UV 分量、四个关节索引和四个归一化权重。
for(let id=0;id<7;id++){
 const {data,indices,groups}=LG.tailor(id);
 const bin=Buffer.alloc(18*data.length/13);
 for(let b=0,j=0;j<data.length;j+=13,b+=18){
  for(let i=0;i<3;i++)bin.writeInt16LE(Math.round(16*data[j+i]),b+i*2);
  for(let i=0;i<2;i++)bin.writeUInt16LE(Math.round(65535*data[j+3+i]),b+6+i*2);
  let left=255;
  for(let i=0;i<4;i++){
   const n=i===3?left:Math.min(left,Math.round(data[j+9+i]*255));
   bin[b+10+i]=data[j+5+i];bin[b+14+i]=n;left-=n
  }
 }
 const parts=groups.map(g=>{const M=g.part==='body'?70:g.part==='cloth'?24:28;return [M,(g.length+12)/(6*M)]});
 packed.push([parts,bin.toString('base64')]);
}
const studio=fs.readFileSync(root+'studio.js','utf8').split('// SKIN')[0];
if(!studio.includes('LG.studio='))throw Error('无法定位高清纹理');
fs.writeFileSync(root+'studio.js.tmp',studio+'// SKIN · local coordinates ×16, normalized UV, joints and weights\nLG.meshBank='+JSON.stringify(packed)+';\n');
fs.renameSync(root+'studio.js.tmp',root+'studio.js');
console.log('已更新 '+packed.length+' 位角色的网格');
