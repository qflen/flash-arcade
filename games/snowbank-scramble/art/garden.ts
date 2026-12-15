import { I, V, B, F, A, L, W, T, J, M, Q, D, U, O, H, Y, C, rng, r, d, at, e, ring, p, line, box, gleam } from './pen';

export function sky(moon:boolean){
 let stops=['#231d4c','#292760','#313579','#364487','#35569b','#316da7','#2988b5','#30a4bc','#49c4c8','#7ddccb','#b1ecce','#ffebc1']
 stops.forEach((c,i)=>{r(0,i*15,400,15,c)
 if(i)for(let j=0;j<3;j++)for(let x=0;x<400;x+=2)if(j===1||x%4===j) d(x+(j%2),i*15+j-1,j===0?c:stops[i-1])})
 for(let i=0;i<148;i++){let x=rng(400),y=rng(146),c=[W,L,A,F][rng(4)];if(i%8===0)gleam(x,y,1+rng(2),c);else d(x,y,c)}
 let x=343,y=64
 if(moon){
 ring(x,y,37,37,C,'#81c6ed')
 e(x-3,y-3,33,33,'#fffdd4')
 for(let [a,b,k] of [[22,10,6],[12,22,3],[26,-5,3],[-8,-26,4],[-16,-20,2],[-17,24,6]])e(x+a,y+b,k,k-1,C)
 }
 for(let i=0;i<13;i++){let x=rng(440)-20,y=80+rng(80);for(let j=0;j<5;j++){let a=x+j*10;e(a,y,8+rng(18),1+rng(6),i%2?'#84ddd9':'#a9efdd')}}
 for(let j=0;j<2;j++){
 let col=j?'#365289':'#5188b5'
 for(let i=-45;i<480;i+=34+rng(29)){let y=97+33*j+rng(40)
 p(col,i-63,188,i-26,y+27,i-19,y+23,i,y,i+34,y+40,i+61,191)
 p(j?'#5586b6':'#a1dce4',i-21,y+25,i,y,i+18,y+21,i+3,y+11,i+4,y+18,i-6,y+14)
 }}
 for(let i=-8;i<420;i+=8+rng(11))pine(i,185,18+rng(43),0)
 r(0,178,400,122,A)
}
export function pine(x:number,y:number,h:number,depth=1){
 let [dark,lit,snow,side]=[['#2c5684','#347096','#589aca','#4478a9'],['#193457','#20526b','#76ccea','#4280b4'],[I,T,L,F]][depth]
 r(x-2,y-h+5,5,h,dark)
 for(let j=4;j>=0;j--){
 let a=Math.floor(h*(7+j*4)/100),b=y-h+Math.floor(h*j*.14),k=b+Math.floor(h*.34)
 p(dark,x,b,x-a,k-3,x-a-3,k+1,x-a+4,k,x-a+3,k+3,x,k,x+5,k+2,x+a-3,k,x+a+2,k+1,x+a-2,k-4)
 p(lit,x,b,x-a,k,x-3,k-6,x-2,k-3,x+2,k-10,x+3,k-4,x+a-1,k-3)
 let z=Math.floor(a*.76),f=k-Math.floor(h*.08)
 p(side,x,b,x-z,f,x-2,f-3,x+2,f,x+3,f-3,x+z+1,f+1)
 p(snow,x,b,x-z,f,x-2,f-5,x+1,f-2,x+2,f-6,x+z-1,f-2)
 }
}
export function house(x:number,y:number){
 at(x,y,()=>{
 r(-19,-25,39,25,V);r(-17,-23,32,23,U)
 for(let i=-22;i<0;i+=4)r(-17,i,32,1,D)
 r(7,-47,7,19,I);r(8,-46,4,17,O);box(5,-48,11,4,W,1)
 for(let k=0;k<5;k++)e(11+k*k,-53-k*5,2+k,2,'#b8e7f1')
 p(I,-26,-20,0,-45,26,-20);p(U,-17,-20,0,-38,17,-20)
 line(F,6,-26,-25,-3,-47,20,-25);line(L,5,-26,-27,-3,-49,20,-27);line(W,3,-25,-27,-2,-49,21,-27)
 for(let i of [-14,6]){r(i,-18,11,13,D);r(i+1,-17,9,10,H);r(i+1,-17,8,8,Y);r(i+1,-17,8,4,C);r(i+5,-17,1,11,O);r(i+1,-13,9,1,O);r(i-1,-6,14,2,W)}
 ring(0,-28,4,4,Y,D);r(-1,-30,2,4,C)
 r(-3,-13,8,13,D);d(2,-7,Y)
 })
}
export function garden(moon=false){
 sky(moon)
 for(let x of [1,29,87,302,372,397])pine(x,184,65+rng(49))
 house(52,178);house(338,185)
 for(let i=0;i<13;i++){let x=rng(400),y=181+rng(38);e(x,y,65+rng(60),10,L);e(x-8,y-1,68,9,W)}
 for(let i=-1;i<400;i+=18){
 let y=179+rng(6)
 r(i,y,13,39,B);r(i+2,y,8,39,'#706095');r(i+3,y,2,38,'#9f86a3');box(i-1,y-2,15,7,A);box(i,y-3,13,5,W)
 }
 r(0,197,400,7,B);r(0,197,400,2,F)
 for(let x=-2;x<=402;x+=8){let y=205+rng(15);e(x,y,17,9,A);e(x,y-2,16,8,L)}
 r(0,216,400,90,L)
 for(let i=0;i<72;i++)e(rng(400),220+rng(80),rng(22),1,rng(2)?A:W)
 for(let x of [0,399])pine(x,211,144,2)
}

export function sprout(x:number,y:number,s=1) {
 at(x,y,()=>{
 line(I,3,-1,-4,-1,4)
 p(I,1,0,-6,-1,-8,-7,-3,-7,1,-4,4,-8,9,-8,7,-2)
 p(Q,0,-2,-5,-2,-6,-6,-3,-6)
 p(M,1,-1,4,-6,7,-7,6,-3)
 r(0,-2,1,5,J)
 ring(0,4,5,4,O);e(0,3,4,2,Y);r(-3,2,2,2,C)
 },false,s)
}
export function snow(x:number,y:number,w:number){
 let h=Math.floor(w*.24)
 for(let [dx,dy,k] of [[0,0,1],[-.6,.1,.6],[.65,.18,.47],[-.25,-.42,.49]]){
 let a=x+Math.round(w*dx),b=y+Math.round(h*dy),f=Math.round(w*k),z=Math.round(h*k)
 e(a,b,f,z+3,F);e(a,b-1,f,z+2,A);e(a,b-2,f,z+1,L);e(a-1,b-4,f-1,z,W)
 }}
export function edgeGarden(clear=false){
 for(let x of [-15,25,71,318,365,406])snow(x,285+rng(17),45)
 for(let k of [0,1])at(k?(clear?455:400):0,300,()=>{
 for(let i=0;i<6;i++){
 let x=i*12,y=-24+rng(18)
 p(I,x+6,4,x-16,y-9,x-3,y-6,x-6,y-16,x+5,y-12,x+8,y-4,x+18,y-11,x+17,y,x+11,4)
 p(J,x+4,0,x-13,y-7,x,y-3,x-4,y-13,x+4,y-10,x+7,y,x+16,y-8,x+10,1)
 line(M,2,x-1,y-9,x+4,y-2,x+5,-1);line(Q,1,x+9,y,x+14,y-5)
 }
 sprout(22,-23,2);sprout(41,-13);sprout(60,-7)
 },!!k)
}
