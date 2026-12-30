// All the code of the page in one text: index.html and the files it loads, in their order.
const fs=require('fs'),{join}=require('path');
module.exports=()=>{const root=join(__dirname,'..'),html=fs.readFileSync(join(root,'index.html'),'utf8');return [html,...[...html.matchAll(/src="(assets\/[^"?]+)/g)].map(m=>fs.readFileSync(join(root,m[1]),'utf8'))].join('\n')};
