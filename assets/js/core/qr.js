// ---- A link as a picture that a camera reads: QR code, bytes, error level M, up to 106 letters ----
// The picture is made on the phone, so the link goes to nobody. Gives the rows of dark (true) and light squares.
function qrRows(text){
 const data=[...new TextEncoder().encode(text)],LEVELS=[[26,10,1],[44,16,1],[70,26,1],[100,18,2],[134,24,2],[172,16,4]],v=LEVELS.findIndex(([all,ecc,n])=>data.length+2<=all-ecc*n)+1;
 if(!v)throw Error('Too long for a code');
 const [all,ecc,blocks]=LEVELS[v-1],room=all-ecc*blocks,size=17+4*v,bits=[];
 const put=(value,n)=>{for(let i=n-1;i>=0;i--)bits.push(value>>i&1)};put(4,4);put(data.length,8);data.forEach(b=>put(b,8));
 put(0,Math.min(4,room*8-bits.length));while(bits.length%8)bits.push(0);for(let pad=0xec;bits.length<room*8;pad^=0xec^0x11)put(pad,8);
 const bytes=Array.from({length:room},(_,i)=>parseInt(bits.slice(i*8,i*8+8).join(''),2));
 // Reed-Solomon over GF(256)
 const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=z<<1^(z>>7)*0x11d;z^=(y>>i&1)*x}return z},gen=Array(ecc).fill(0);gen[ecc-1]=1;
 for(let i=0,root=1;i<ecc;i++,root=mul(root,2))for(let j=0;j<ecc;j++){gen[j]=mul(gen[j],root);if(j+1<ecc)gen[j]^=gen[j+1]}
 const parts=[],codes=[],short=Math.floor(room/blocks),long=room%blocks;
 for(let b=0,at=0;b<blocks;b++){const part=bytes.slice(at,at+=short+(b>=blocks-long?1:0)),rest=Array(ecc).fill(0);part.forEach(x=>{const f=x^rest.shift();rest.push(0);gen.forEach((g,i)=>rest[i]^=mul(g,f))});parts.push(part);codes.push(rest)}
 const line=[];for(let i=0;i<=short;i++)parts.forEach(p=>{if(i<p.length)line.push(p[i])});for(let i=0;i<ecc;i++)codes.forEach(c=>line.push(c[i]));
 // the fixed squares
 const dark=Array.from({length:size},()=>Array(size).fill(false)),fixed=Array.from({length:size},()=>Array(size).fill(false)),set=(x,y,on)=>{if(x<0||y<0||x>=size||y>=size)return;dark[y][x]=on;fixed[y][x]=true};
 for(let i=0;i<size;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
 for(const [cx,cy] of [[3,3],[size-4,3],[3,size-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4)}
 if(v>1)for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(size-7+dx,size-7+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
 const format=mask=>{let rem=mask;for(let i=0;i<10;i++)rem=rem<<1^(rem>>9)*0x537;const f=(mask<<10|rem)^0x5412,bit=i=>(f>>i&1)===1; // level M is 00
  for(let i=0;i<=5;i++)set(8,i,bit(i));set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));for(let i=9;i<15;i++)set(14-i,8,bit(i));
  for(let i=0;i<8;i++)set(size-1-i,8,bit(i));for(let i=8;i<15;i++)set(8,size-15+i,bit(i));set(8,size-8,true)};
 format(0);
 let n=0;for(let right=size-1;right>=1;right-=2){if(right===6)right=5;for(let step=0;step<size;step++)for(let j=0;j<2;j++){const x=right-j,up=(right+1&2)===0,y=up?size-1-step:step;if(!fixed[y][x]){dark[y][x]=n<line.length*8&&(line[n>>3]>>7-(n&7)&1)===1;n++}}}
 // the mask that reads best
 const MASKS=[(x,y)=>(x+y)%2,(x,y)=>y%2,x=>x%3,(x,y)=>(x+y)%3,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];
 const turn=m=>{for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(!fixed[y][x]&&MASKS[m](x,y)===0)dark[y][x]=!dark[y][x]};
 const cost=()=>{let sum=0,on=0;const rows=[...dark,...dark.map((_,x)=>dark.map(r=>r[x]))];for(const r of rows){const s=r.map(Number).join('');for(const run of s.match(/0+|1+/g))if(run.length>=5)sum+=run.length-2;sum+=40*((s.match(/(?=10111010000|00001011101)/g)||[]).length)}
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){on+=dark[y][x];if(x&&y&&dark[y][x]===dark[y-1][x]&&dark[y][x]===dark[y][x-1]&&dark[y][x]===dark[y-1][x-1])sum+=3}return sum+10*Math.floor(Math.abs(on/(size*size)-.5)*20)};
 let best=0,least=Infinity;for(let m=0;m<8;m++){turn(m);format(m);const c=cost();if(c<least){least=c;best=m}turn(m)}turn(best);format(best);return dark;
}
function qrPicture(text,label){
 const rows=qrRows(text),n=rows.length+8,svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),back=document.createElementNS(svg.namespaceURI,'rect'),path=document.createElementNS(svg.namespaceURI,'path');
 svg.setAttribute('viewBox','0 0 '+n+' '+n);svg.setAttribute('role','img');svg.setAttribute('aria-label',label);svg.setAttribute('shape-rendering','crispEdges');back.setAttribute('width',n);back.setAttribute('height',n);back.setAttribute('fill','#fff');
 path.setAttribute('d',rows.flatMap((r,y)=>r.map((on,x)=>on?'M'+(x+4)+' '+(y+4)+'h1v1h-1z':'')).join(''));path.setAttribute('fill','#12262b');svg.append(back,path);return svg;
}
