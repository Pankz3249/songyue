// 可选的离线打包工具。在开发环境装好 sharp 后运行 node mobile-assets.cjs。
// 网页直接读取打包好的 WebP，不依赖 Node 或构建工具。
const sharp=require('sharp'),path=require('node:path');
global.LG={};require('./cast-art.js');
const file=name=>path.join(__dirname,name+'.webp');
const cast=LG.castArt.map(url=>Buffer.from(url.split(',')[1],'base64'));
async function build(){
 const webp=(image,quality)=>image.webp({quality,effort:5,alphaQuality:85,smartSubsample:true});
 const unit=112,rows=[];
 // 前三行并排放四个花色，底部两行放 7 张角色缩略图和牌背、换色牌。
 for(let i=0;i<5;i++){
  const src=file('deck'+i),columns=i===4?2:4;
  rows.push({input:await sharp(src).resize(unit*columns).png().toBuffer(),
   left:unit*(i===4?14:4*i),top:i===4?unit*4.5:0});
  await webp(sharp(src).resize(224*columns),81).toFile(file('mobile-deck'+i))
 }
 for(let i=0;i<cast.length;i++){
  rows.push({input:await sharp(cast[i]).resize(unit*2).png().toBuffer(),left:i*2*unit,top:unit*4.5});
  await webp(sharp(cast[i]).resize(472),84).toFile(file('mobile-cast'+i))
 }
 const sheet=sharp({create:{width:16*unit,height:7.5*unit,channels:4,background:'#00000000'}}).composite(rows);
 await webp(sheet,76).toFile(file('mobile-start'));
 for(const [name,width,q] of [['room',864,73],['room-v',704,73],['stone',1320,78],['rail',1024,72]]){
  await webp(sharp(file(name)).resize(width),q).toFile(file('mobile-'+name))
 }
}
build().catch(e=>{console.error(e);process.exitCode=1});
