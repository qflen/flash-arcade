import { I, K, V, B, A, L, W, T, J, M, Q, D, U, O, H, Y, C, R, P, S, N, g, rng, r, at, e, ring, p, line, gleam } from './pen';
import { snow } from './garden';

export function paw(x:number,y:number,mirror:boolean,fur:string){
 at(x,y,()=>{
 ring(0,0,18,14,fur,I,2);e(2,2,14,11,U);e(3,0,14,10,S)
 for(let i=-1;i<=1;i++){
 let a=i*10,b=i===0?1:-2
 ring(a,b,6,7,N,D)
 p(I,a-6,b,a+6,b-1,a+7,b+6,a+4,b+15,a+1,b+18,a-4,b+13,a-6,b+6)
 p('#eab79a',a-4,b,a+5,b,a+4,b+7,a+1,b+15,a-3,b+9)
 p(W,a-4,b,a+4,b,a+1,b+13,a-3,b+8)
 r(a-3,b,6,2,C)
 }
 },mirror)
}
export function flapper(){
 g.save();g.beginPath();g.rect(-60,-80,120,66);g.clip()
 ring(-4,-19,43,33,T,I,2);e(-7,-23,38,27,J);e(-9,-26,34,22,M)
 g.restore()
 line(I,2,-45,-14,38,-14)
 line(T,3,-29,-17,22,-17,35,-20)
 line(Q,1,-29,-18,20,-18,34,-21)
 line(Q,2,-33,-36,-25,-42,-18,-44,-10,-45)
 ring(-38,-4,12,25,O,I,2);e(-39,-5,9,21,N);e(-40,-8,7,17,C)
 for(let i=0;i<8;i++){e(-47+rng(4),-19+i*5,2,3,C);r(-44+rng(7),-17+i*4,2,2,N)}
 line(I,10,-42,-31,-10,-39,29,-31);line(U,6,-41,-29,-8,-37,29,-29)
 for(let [x,y,a] of [[26,-32,14],[-6,-36,18]]){
 ring(x,y,a,15,O,I,2);e(x,y-1,a-2,12,Y);e(x,y-1,a-4,10,U)
 ring(x,y-2,a-5,9,T,D);e(x,y-3,a-7,6,B);e(x-2,y-5,a-9,4,J)
 p(A,x-8,y+1,x-1,y-9,x+5,y-9,x-4,y+2);line(L,1,x-1,y+4,x+7,y-7)
 gleam(x-5,y-6,2,W);r(x-4,y+11,7,1,C)
 }
}
export function wool(){
 g.save();g.beginPath();g.rect(-60,-80,120,66);g.clip()
 ring(-6,-20,43,32,R,I,2);e(-8,-24,39,26,P);e(-16,-31,28,17,S)
 p(R,-42,-17,-33,-42,-18,-49,-22,-42,-28,-32,-27,-21)
 for(let j=0;j<2;j++)for(let i=0;i<11;i++){let x=-40+i*6,y=-36+j*4+Math.round((x+16)**2/142);line(j?P:Y,2,x,y,x+2,y+2,x+4,y)}
 g.restore()
 for(let k=0;k<3;k++)line([I,R,P][k],16-k*4,-53+k*2,-15+2*k,-25+k*2,-24+2*k,1+2*k,-28+2*k,24+2*k,-26+2*k)
 for(let i=0;i<13;i++){
 let x=-50+i*7,y=-23+Math.round((x-4)**2*.0036)
 line(i%3?R:S,2,x,y,x+2,y+9)
 }
 line(N,1,-48,-12,-18,-21,5,-24,33,-22)
 for(let [x,y] of [[-29,-50],[-22,-56],[-14,-53],[-13,-46],[-21,-42],[-30,-44]])ring(x,y,8,8,A,I,2)
 e(-22,-51,13,11,L);e(-24,-53,10,8,W)
 for(let i=0;i<9;i++)e(-31+rng(16),-57+rng(12),4,3,W)
}
export function mole(x:number,y:number,b:boolean,mood='bold'){
 at(x,y,()=>{
 const fur=b?'#8e4945':'#48406d',dark=b?D:'#302748',light=b?'#c67047':'#79679a',scarf=b?'#7c3c97':H
 ring(-6,36,42,40,dark,I,2)
 p(I,-34,31,-56,49,-72,45,-68,36,-75,29,-51,28,-38,21)
 p(scarf,-36,29,-55,47,-69,44,-66,36,-71,31,-50,30,-39,23)
 line(b?S:Y,4,-62,31,-60,43)
 ring(-2,28,44,15,b?V:O,I,2);e(-3,25,41,14,scarf);e(-6,24,38,12,b?'#c256ae':Y)
 for(let i=-3;i<=3;i++){let k=i*11;line(scarf,3,k,30-Math.floor(k*k/175),k-2,35-Math.floor(k*k/175))}
 ring(-1,0,42,33,dark,I,2);e(0,-3,39,31,fur)
 p(I,-35,-6,-47,4,-41,5,-48,14,-39,13,-42,20,-29,24,-21,21)
 p(fur,-34,-7,-43,2,-36,2,-44,11,-34,9,-38,17,-22,22,-13,7)
 p(light,-34,9,-22,3,-26,8,-13,5,-21,12,-18,13,-30,16,-26,12)
 e(15,14,25,16,I);e(15,13,23,15,'#e18d77');e(13,11,22,15,N)
 if(mood==='sad')line(D,2,10,22,15,19,22,21)
 else{
  p(I,-5,12,5,17,21,16,28,14,24,22,16,27,9,26,2,21)
  e(13,23,5,2,P);r(16,16,5,5,W);r(22,15,3,5,C)
 }
 for(let [xx,yy,a] of [[29,-5,9],[1,-5,13]]){
 ring(xx,yy,a,12,A,I,2);e(xx+1,yy-2,a-3,9,W)
 let px=xx+(b?0:4)
 if(mood==='sad')px-=3
 e(px,yy+1,4,7,K);r(px-2,yy-3,3,3,W)
 }
 if(mood==='sad'){line(I,3,-11,-8,4,-15);line(I,3,26,-16,35,-10);ring(-5,8,3,4,A,B);e(-6,7,1,2,W)}
 else if(!b){p(K,-14,-22,6,-16,13,-10,10,-7,-8,-14);line(K,3,26,-13,34,-18)}
 else{line(I,3,-8,-17,-4,-20,4,-19);line(I,3,24,-19,31,-18)}
 p(I,4,13,12,4,31,-2,49,1,46,12,29,17,16,18)
 p(N,2,13,13,5,35,-1,46,3,44,11,27,16,14,16)
 e(15,9,10,5,'#ffddac')
 ring(42,4,13,10,R,I,2);e(42,2,11,7,P);e(41,0,9,5,S);e(39,-2,4,2,W)
 r(47,3,4,2,U)
 for(let [xx,yy] of [[14,9],[18,12],[23,8]])r(xx,yy,2,2,O)
 for(let j=0;j<3;j++)line(I,1,9,10+j*2,-17-j*3,8+j*7)
 if(b)flapper();else wool()
 snow(-3,62,53)
 paw(-33,39,true,fur);paw(36,34,false,fur)
 },!!b)
}
export function sound(x:number,y:number){
 p(I,x-10,y-4,x-6,y-4,x+1,y-10,x+1,y+11,x-6,y+5,x-10,y+5)
 p(W,x-8,y-2,x-5,y-2,x-1,y-6,x-1,y+7,x-5,y+3,x-8,y+3)
 for(let n of [3,6]){line(I,4,x+n,y-n-2,x+n+3,y-1,x+n,y+n);line(A,2,x+n+1,y-n-1,x+n+4,y,x+n+1,y+n+1)}
}
export function icon(){
 r(0,0,102,102,M);e(76,40,64,65,Q);gleam(89,15,6)
 mole(43,64,false)
 g.imageSmoothingEnabled=false
 g.drawImage(g.canvas,0,0,64,64)
}
