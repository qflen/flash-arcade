
export const I='#211937',K='#16172f',V='#453466',B='#345189',F='#5c86bf',A='#81c6ed',L='#bcf4fc',W='#fafff8',
T='#145469',J='#168186',M='#23b8a2',Q='#8df1c2',D='#532742',U='#893c48',O='#c7633c',H='#fc9e39',Y='#ffdb55',C='#fff4b0',
R='#9a2346',P='#e83649',S='#ff765b',N='#ffbb91'

let seed=781;
export let g: CanvasRenderingContext2D;
export function paint(ctx:CanvasRenderingContext2D,fn:()=>void){
 const old=g,prev=seed;g=ctx;seed=781;g.imageSmoothingEnabled=false;fn();g=old;seed=prev
}
export function layer(w:number,h:number,fn:()=>void){
 const canvas=document.createElement('canvas')
 canvas.width=w; canvas.height=h
 paint(canvas.getContext('2d')!,fn)
 return canvas
}
export function rng(n:number){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(seed/4294967296*n)}
export function r(x:number,y:number,w:number,h:number,c:string){g.fillStyle=c;g.fillRect(Math.floor(x),Math.floor(y),Math.floor(w),Math.floor(h))}
export function d(x:number,y:number,c:string){r(x,y,1,1,c)}
export function at(x:number,y:number,fn:()=>void,flip=false,s=1){g.save();g.translate(x,y);g.scale(flip?-s:s,s);fn();g.restore()}
export function e(x:number,y:number,a:number,b:number,c:string){
 for(let j=-b;j<=b;j++){let i=Math.floor((a+.4)*Math.sqrt(1-(j/(b+.35))**2));r(x-i,y+j,i*2+1,1,c)}
}
export function ring(x:number,y:number,a:number,b:number,c:string,k=I,n=1){e(x,y,a,b,k);e(x,y,a-n,b-n,c)}
export function p(c:string,...v:number[]){
 let lo=500,hi=-500
 for(let i=1;i<v.length;i+=2){lo=Math.min(lo,v[i]);hi=Math.max(hi,v[i])}
 for(let y=lo;y<hi;y++){
 let cuts=[]
 for(let i=0;i<v.length;i+=2){
 let j=(i+2)%v.length,x1=v[i],y1=v[i+1],x2=v[j],y2=v[j+1]
 if(y1<=y&&y2>y||y1>y&&y2<=y) cuts.push(Math.round(x1+(y+.5-y1)*(x2-x1)/(y2-y1)))
 }
 cuts.sort((a,b)=>a-b)
 for(let i=0;i<cuts.length;i+=2)r(cuts[i],y,cuts[i+1]-cuts[i],1,c)
 }
}
export function line(c:string,n:number,...v:number[]){
 for(let i=2;i<v.length;i+=2){
 let a=v[i-2],b=v[i-1],dx=v[i]-a,dy=v[i+1]-b,m=Math.max(1,Math.abs(dx),Math.abs(dy))
 for(let j=0;j<=m;j++)r(Math.round(a+dx*j/m),Math.round(b+dy*j/m),n,n,c)
 }
}
export function box(x:number,y:number,w:number,h:number,c:string,n=2){r(x+n,y,w-2*n,h,c);r(x,y+n,w,h-2*n,c);for(let i=1;i<n;i++){r(x+i,y+n-i,w-i*2,1,c);r(x+i,y+h-1-n+i,w-i*2,1,c)}}
export function gleam(x:number,y:number,n:number,c=W){r(x,y-n,1,2*n+1,c);r(x-n,y,2*n+1,1,c);if(n>=3)r(x-1,y-1,3,3,c)}
export function mark(x:number,y:number,rows:string,pal:Record<string,string>){
 rows.trim().split(/\s+/).forEach((s,j)=>[...s].forEach((v,i)=>{if(pal[v])d(x+i,y+j,pal[v])}))
}
