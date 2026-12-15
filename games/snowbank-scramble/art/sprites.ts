import { I, K, V, B, A, L, W, T, J, M, Q, D, U, O, H, Y, C, R, P, S, N, rng, r, d, at, e, ring, p, line, box } from './pen';

const shade='#7ca7d7'
export function shadow(x:number,y:number,a=10,b=3){e(x,y,a,b,shade);e(x,y,a-3,b-1,'#6687ba')}
export function walker(x:number,y:number,b:boolean){
 shadow(x,y+7)
 at(x,y,()=>{
 const f=b?'#a55242':'#504477',h=b?O:'#8075a3',s=b?'#99348d':H,t=b?'#ff82bb':Y
 p(I,-6,0,-12,-1,-10,2,-12,5,-7,5,-4,3)
 r(-10,1,5,3,s);r(-9,1,1,3,t)
 ring(-4,8,4,2,U);ring(5,7,3,3,U);r(-5,7,4,1,N)
 ring(-1,3,8,5,f);e(2,4,4,2,h)
 ring(-1,1,9,3,s);e(-2,0,7,2,t)
 ring(-1,-4,9,7,f);r(-9,-4,3,2,h)
 ring(4,-3,5,4,I)
 e(2,-3,3,3,W);r(3,-5,2,5,K);d(3,-5,W)
 e(7,-3,1,2,W)
 e(5,0,5,2,N);r(2,1,3,1,D);d(4,1,W)
 ring(10,-2,3,2,P);r(9,-3,2,1,W)
 for(let j=0;j<2;j++)line(I,1,1,0,-4,2*j-1)
 ring(-6,5,4,3,N);for(let i=-8;i<=-4;i+=2)r(i,5,1,3,W)
 r(-10,0,7,3,s);r(-11,0,8,2,t);r(-10,0,2,1,W);r(-3,3,8,2,t)
 ring(8,4,3,2,N);r(8,4,1,2,W);r(10,4,1,2,W)
 if(b){
 box(-10,-14,18,9,I,4);box(-9,-13,16,7,M,3);r(-8,-9,15,2,J);r(-9,-8,16,2,M)
 ring(-8,-5,3,5,C);r(-9,-6,1,4,H)
 for(let i of [-1,6]){ring(i,-11,4,4,Y);e(i,-11,2,2,B);line(L,1,i-2,-10,i,-13);d(i+1,-11,W)}
 }else{
 box(-10,-15,18,10,I,4);box(-9,-14,16,8,P,3);r(-6,-13,6,2,S)
 box(-12,-9,21,5,I,2);line(R,3,-11,-7,5,-8);line(P,2,-11,-7,5,-8);for(let i=-10;i<6;i+=4)r(i,i<0?-7:-8,1,2,S)
 ring(-7,-16,5,5,L);e(-8,-17,3,3,W);r(-5,-15,2,2,A)
 }
 },!!b)
}
export function crab(x:number,y:number){
 shadow(x,y+8)
 at(x,y,()=>{
 for(let j of [-1,1])for(let i=0;i<2;i++){
 line(I,2,j*5,3+i*2,j*(9-i*2),3+i*2,j*(10-i*2),6+i*2);d(j*(9-i*2),3+i*2,'#d251c8')
 }
 ring(0,1,8,6,'#762288');e(0,-1,7,3,'#c336b2')
 for(let b=0;b<2;b++)at(0,0,()=>{
 ring(4,-2,3,4,W);r(2,-3,2,4,I)
 p(I,1,-4,8,-9,7,-4,2,-2)
 line(I,3,5,1,9,1,10,-3)
 ring(10,-4,4,5,'#991b86');e(11,-5,3,3,'#f058ba')
 r(10,-9,2,4,I);r(9,-7,1,2,N);r(12,-7,2,2,W)
 },!!b)
 r(-3,3,7,2,I);d(-2,3,W);d(2,3,W)
 })
}
export function grub(x:number,y:number,flip:boolean){
 shadow(x,y+7)
 at(x,y,()=>{
 for(let i=-7;i<7;i+=5)ring(i,6,2,2,V)
 ring(-2,-1,9,8,D);e(-3,-2,7,6,H);e(-4,-4,5,4,Y)
 for(let i of [-7,-2,3])line(U,1,i,-7,i-2,-3,i-2,2)
 r(-6,-7,4,2,C)
 ring(5,1,6,6,V);e(4,0,5,4,I)
 r(3,0,2,3,Y);r(8,0,2,3,Y)
 line(I,2,6,-4,8,-8,12,-10,11,-5,9,-3);d(10,-7,H)
 r(5,5,2,2,W);r(9,4,1,2,W)
 },flip)
}
export function bed(x:number,y:number){
 at(x,y,()=>{
 box(-12,-5,24,17,I);r(-11,0,22,10,D);r(-10,1,20,8,U);r(-10,2,19,2,O);r(-10,6,19,2,O)
 for(let a of [-9,7]){r(a,1,3,10,D);r(a,1,2,8,O);r(a,4,2,1,N);d(a,8,H)}
 r(-5,5,10,1,D);r(-5,3,5,1,H)
 box(-12,-13,24,17,I,4);box(-11,-12,22,15,T,4)
 for(let i=0;i<11;i++){
 let x=rng(16)-8,y=rng(8)-8
 p(J,x-3,y-1,x+1,y,x+4,y-3,x+3,y+3,x,y+4)
 line(M,1,x-2,y-1,x,y+1,x+3,y-2);d(x+2,y-2,Q)
 }
 for(let i=-7;i<=7;i+=4){
 let y=-10+rng(3)
 e(i,y,3,3,A);e(i,y-1,3,2,L);e(i,y-2,2,1,W)
 }
 line(T,1,-9,1,-3,1,-1,3,5,1)
 })
}
export function post(x:number,y:number){
 at(x,y,()=>{
 box(-8,-7,16,18,I);r(-7,-5,14,14,D);r(-7,-4,11,12,U);r(-6,-4,7,11,O);r(-4,1,1,5,H)
 box(-9,-10,18,10,B,3);box(-8,-11,16,10,A,3);box(-8,-11,16,8,L,3);box(-7,-11,13,6,W,2)
 r(2,-4,2,5,A);r(2,-4,1,4,L)
 })
}
export function lamp(x:number,y:number){
 at(x,y,()=>{
 box(-8,-10,16,19,I,3);r(-6,-6,12,12,U);r(-5,-5,10,10,H);r(-4,-4,8,8,Y);r(-2,-3,4,6,C);r(-1,-2,2,4,W)
 box(-9,-11,18,6,B);box(-9,-12,18,5,L);box(-6,-13,12,4,W)
 r(-6,6,12,1,O);r(-4,8,8,1,D)
 })
}
export function fence(){
 r(0,0,400,300,T)
 for(let i=0;i<360;i++){
 let x=rng(400),y=26+rng(280);if(x>21&&x<379&&y<277&&y>47)continue
 e(x,y,3+rng(6),5,J);line(M,2,x-5,y-2,x,y+1,x+3,y-3)
 }
 for(let y of [35,288]){
 r(0,y-4,400,11,I);r(0,y,400,5,U);r(0,y,400,2,O);r(0,y-3,400,3,L)
 for(let x=8;x<400;x+=24)post(x,y)
 }
 for(let x of [11,389]){
 r(x-4,38,9,248,I);r(x-2,38,6,248,U);r(x-1,38,2,248,O)
 for(let y=53;y<=270;y+=24)post(x,y)
 for(let y of [36,160,288])lamp(x,y)
 }
}
