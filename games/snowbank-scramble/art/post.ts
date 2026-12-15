import { I, V, B, F, A, L, W, J, D, U, O, H, Y, C, P, S, rng, r, d, at, e, ring, p, line, box, gleam } from './pen';
import { word } from './letters';

export function mailbird(x:number,y:number,mode:string){
 at(x,y,()=>{
 p(I,-5,-8,-27,-21,-22,-11,-28,-11,-11,-2)
 p(B,-10,-10,-23,-17,-18,-10,-22,-10,-9,-5)
 ring(-2,-15,17,15,U,I,2);e(-1,-15,15,13,S);e(1,-11,12,9,C)
 e(5,-17,11,10,P);e(3,-21,10,7,S)
 ring(8,-21,6,6,W);e(10,-21,2,3,I);d(10,-23,W)
 p(I,13,-19,25,-16,15,-11,12,-12);p(Y,14,-17,22,-16,14,-13)
 if(mode==='left'){line(A,2,10,-16,10,-13);r(11,-13,1,1,W)}
 ring(-14,-13,8,6,B);e(-15,-15,6,3,F);r(-18,-13,5,1,A)
 box(-14,-34,28,10,I,4);box(-12,-33,25,8,B,3);r(-11,-31,22,2,F)
 box(-12,-27,32,4,I,1);r(-10,-26,27,1,V)
 ring(5,-29,3,3,O);e(5,-30,2,2,Y);d(4,-31,W)
 if(mode==='search'){
 for(let i of [11,19]){ring(i,-21,5,6,D);e(i,-21,4,5,Y);e(i+1,-21,3,4,B);line(L,1,i-1,-20,i+2,-23)}
 }else if(mode==='party'){
 box(19,-14,20,13,I,1);r(20,-13,18,11,C);line(O,1,20,-13,29,-6,37,-13);r(28,-8,3,3,P)
 }else if(mode==='win'){line(I,1,19,-15,28,-17);line(P,3,26,-18,31,-20,34,-18,32,-16)}
 for(let k of [-8,3])for(let j of [0,3]){r(k+j,-4,3,6,I);r(k+j+1,-3,1,4,H)}
 },mode==='left')
}
export function letter(){
 const cream='#fff3ce',pale='#ffdf9f',tan='#d3956a'
 for(let q of [I,O])line(q,q===I?4:1,-1,19,75,39,160,46,259,45,320,38,400,13)
 box(38,41,324,194,I,4);box(40,43,320,189,U);box(41,43,318,187,tan)
 box(42,43,316,184,cream)
 for(let x=49,i=0;x<350;x+=10,i++)for(let y of [46,219])p(i%2?P:J,x,y+5,x+3,y,x+10,y,x+7,y+5)
 for(let y=54,i=0;y<214;y+=10,i++)for(let x of [45,350])p(i%2?J:P,x,y+3,x+5,y,x+5,y+7,x,y+10)
 r(54,54,292,162,pale);r(55,55,290,160,cream)
 for(let i=0;i<220;i++)r(56+rng(286),56+rng(157),1+rng(2),1,pale)
 for(let x of [72,321]){
 box(x-6,27,13,31,I);r(x-5,29,10,27,U);r(x-4,29,7,26,H);r(x-3,30,2,23,Y);r(x-5,39,10,3,D);ring(x,40,3,3,F);d(x-1,39,W)
 }
}
export function paid(x:number,y:number){
 ring(x,y,17,17,'#fff3ce',O);ring(x,y,14,14,'#fff3ce',O)
 for(let j of [-1,0,1])line(O,1,x-34,y+j*4,x-28,y-2+j*4,x-21,y+j*4,x-13,y-1+j*4)
 for(let k of [-1,1]){line(O,2,x-k*6,y-6,x+k*5,y+5);r(x-1,y-10,2,20,O);r(x-9,y-1,19,2,O);r(x-6,y+k*4,3,2,O);r(x+4,y+k*4,3,2,O)}
}
export function star(x:number,y:number,won=true){
 at(x,y,()=>{
 p(I,0,-18,6,-7,18,-5,10,4,12,16,0,11,-12,16,-10,4,-18,-5,-6,-7)
 p(won?O:V,0,-14,5,-5,14,-4,8,3,9,13,0,9,-9,13,-8,3,-14,-4,-5,-5)
 p(won?Y:F,0,-14,5,-5,14,-4,6,2,8,9,0,6,-8,9,-6,2,-14,-4,-5,-5)
 p(won?C:A,0,-14,0,0,-13,-4,-4,-5)
 p(won?H:B,0,0,14,-4,6,2,8,9)
 if(won)gleam(-5,-5,3)
 })
}

export function stamp(grade: number, x: number, y: number) {
  if (x > 0) { x -= 6; }
  const ink = ['#9a2346', '#a8562a', '#145469'][3 - grade] ?? '#6d4b63';
  box(x - 32, y - 18, 64, 36, ink, 1);
  box(x - 30, y - 16, 60, 32, ink, 1);
  r(x - 28, y - 14, 56, 28, ink);
  r(x - 27, y - 13, 54, 26, '#fff8e4');
  for (let i = 0; i < 26; i++) {
    const sx = x - 26 + rng(52), sy = y - 12 + rng(24);
    r(sx, sy, 1, 1, ink);
  }
  if (grade) word(`GRADE ${['C', 'B', 'A'][grade - 1]}`, x, y - 9, 1, ink, 0, 1);
  else word('UNRANKED', x, y - 9, 1, ink, 0, 1);
  word('SNOWBANK', x, y + 2, 1, ink, 0, 1);
  r(x - 18, y + 7, 36, 1, ink);
}
