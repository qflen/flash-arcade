import { A, B, C, D, F, H, I, L, M, N, O, Q, T, U, W, Y, at, box, d, e, gleam, line, p, r, ring, rng } from './pen';
import { bed, fence } from './sprites';
import { cols, plots } from '../sim/plots';
import { sprout } from './garden';

export const X = (i: number) => 32 + (i % cols) * 24;
export const Ypos = (i: number) => 53 + Math.floor(i / cols) * 24;

export function beanPoles() {
  for (const side of [1,-1]) box(-6*side-1,6,3,+12,I);
  for (const x of [-7,7]) {
    r(x-1,6,3,12,I); r(x,6,1,11,O);
  }
  line(I,3,-10,-7,10,-7);
  line(O,1,-9,-6,9,-6);
  for (const [x,y] of [[-8,-9],[-3,-10],[3,-9],[8,-8],[-6,-4],[-1,-5],[5,-4]]) {
    e(x,y,3,2,T);
    e(x+1,y-1,2,1,M);
    d(x+2,y-2,Q);
  }
  for (let i=-8;i<=8;i+=4) line(D,1,i,-6,i+2,-10);
  box(-11,6,22,7,I);
  r(-9,7,18,4,U);
  box(-10,5,10,4,L);
}

export function barrow() {
  line(I,2,-2,6,-9,12);
  line(O,1,-1,5,-8,11);
  ring(-9,7,5,6,I);
  ring(-9,7,4,5,U);
  ring(-9,7,2,3,H);
  d(-9,7,L);
  p(I,-14,-3,7,-6,7,2,-13,3);
  p(U,-13,-2,6,-5,6,1,-12,2);
  p('#a3554a',-12,-5,4,-5,5,-2,-11,-2);
  p('#d98a52',-12,-4,5,-4,3,0,-11,0);
  line(F,1,-10,-6,6,-6);
  line(L,1,-9,-4,5,-4);
  box(-13,-7,20,4,F); box(-12,-8,18,4,W,1);
  r(-8,-8,7,1,L);
  line(I,2,5,-5,12,-1);
  line(I,2,6,-2,11,2);
}

export function cloche() {
  box(-12,6,24,6,I);
  r(-11,7,23,3,U);
  r(-10,7,20,1,N);
  box(-4,9,15,2,L,1);
  line(I,1,7,5,9,-1);
  e(0,-1,10,11,I);
  e(0,-1,9,10,'#d8eefb');
  e(-1,-2,8,9,A);
  e(4,0,6,7,'#9ccbe6');
  p(T,-3,5,-5,-2,-4,-6,0,-8,3,-5,3,2);
  p(M,0,-6,1,-2,2,-6,3,-3,2,2);
  e(-1,-2,3,2,Q);
  ring(0,-12,3,3,Y);
  ring(0,-12,3,2,C);
  line(W,2,-6,-4,-4,-7,-1,-8);
  gleam(5,-3,2);
}

export function allotment(level: number) {
  fence();
  r(20,41,360,240,'#c9d2e4');
  for(let y=42;y<281;y+=24) {
    r(20,y+2,360,20,'#dbe4ef');
    for(let x=20;x<380;x+=8) r(x,y+2+((x/8)%3),4,1,'#e8f0f8');
    for(let x=21;x<375;) {
      const w=Math.min(6+rng(26),378-x), t=y+rng(2);
      for(let i=0;i<w-3;){
        const j=x+i, k=t+13+rng(4), len=Math.min(3+rng(7),w-i-1);
        r(j,k,len,1,'#a9949a');
        r(j+1,k+1,len-2,1,'#bfa9a8');
        r(j,k-1,len,1,'#e6eef7');
        i+=len+2+rng(4);
      }
      r(x,t+9,w,3,'#cdd8e6');
      r(x,t+8,w,1,'#eef6fb');
      x+=w;
    }
    for(let i=0;i<10;i++) {
      const x=34+rng(333);
      e(x,y+2,7+rng(8),4,'#d6e0ee');
      r(x-3,y+9+rng(10),rng(4)+1,1,'#bcc8dd');
      r(x+3,y+8+rng(11),2,1,W);
    }
    for(let j=0;j<5;j++){
      const x=24+rng(350);
      line('#8f9690',1,x-2,y,x,y+2,x+2,y-1);
      d(x+1,y,W);
    }
  }
  r(20,41,360,3,'#a5abc9');r(20,41,2,240,'#a5abc9');
  for(const [i,c] of [...plots[level].cells].entries()){
    const x=X(i), y=Ypos(i);
    if('#tcw'.includes(c)){
      box(x-11,y+6,23,9,'#a2a4c1',4);
      if(c==='#')bed(x,y);
      else at(x,y,c==='t'?beanPoles:c==='w'?barrow:cloche);
    }
  }
}

export function drift(variant:number) {
  const lumps = [[-6,2,7],[-3,-2,6],[3,-3-variant,7],[7,1,6],[1,3,8],[-1,-5,5]];
  for(const [offset,c] of [[3,'#5d88bd'],[2,B],[1,F],[0,A],[-2,L],[-4,W]] as const)
    for(const [x,y,k] of lumps)e(16+x,16+y+offset,k,k-3,c);
  for(const [x,y] of [[10,13],[18,8],[14,16],[21,15]])r(x,y,2,1,L);
  e(6,22,3,2,F); e(6,21,2,1,L);
  e(25,23,2,1,A); d(24,22,W);
  r(12,20,3,1,'#96c6e6');
}

export function find(x:number,y:number,wave:number) {
  if(!wave) sprout(x,y);
  else at(x,y,()=>{
    ring(0,2,5,6,O);
    e(-1,2,3,4,H);r(-3,1,2,3,C);
    ring(0,-3,7,3,D);e(0,-4,5,2,U);r(-3,-5,3,1,N);
    line(I,2,-1,-6,1,-9,3,-9);d(1,-8,H);
  });
}
