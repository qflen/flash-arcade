import { A, C, D, F, H, I, L, O, P, S, U, W, Y, box, d, e, g, gleam, layer, line, r, ring, rng } from './art/pen';
import { measure, word } from './art/letters';
import { allotment, drift, find, X, Ypos } from './art/plot';
import { crab, grub, walker } from './art/sprites';
import { DOWN, FIND, LEFT, RIGHT, SNOW, UP, type Actor, type State } from './sim/index';
import { plots } from './sim/plots';
import type { Sound } from './sound';

export const time = (seconds: number) => `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
export const plotNumber = (level: number) => String(level + 1).padStart(2,'0');

function hud(s: State, practice: boolean) {
  const waves = plots[s.level].waves, total = waves[s.wave].length;
  r(0,0,400,28,I); r(0,1,400,24,D); r(0,1,400,2,O); r(0,3,400,2,U); r(0,23,400,2,U);
  for (let i=0;i<65;i++) r(rng(400),5+rng(18),rng(21),1,U);
  for (const x of [4,74,154,230,281,353,395]) {
    r(x-2,2,5,22,D);
    for (const y of [6,20]) ring(x,y,2,2,H);
  }
  word(practice?'SOLO':'PLOT',23,9,1,C,1,1); word(plotNumber(s.level),54,6,2,W,1,1);
  word('WAVE',94,9,1,C,1,1);
  word(`${s.wave+1}/${waves.length}`,130,6,2,W,1,1);
  find(167,14,s.wave);
  word(`${total-s.left}/${total}`,201,6,total>9?1:2,Y,1,1);
  for (let i=0;i<3;i++){
    const x=241+i*14, color=i<s.hearts?P:U;
    ring(x-2,11,3,3,color); ring(x+2,11,3,3,color);
    for(let j=0;j<6;j++)r(x-5+j,12+j,11-2*j,1,color);
    if(i<s.hearts)r(x-3,10,2,2,S);
  }
  word(time(Math.floor(s.tick/10)),317,6,2,W,1,1);
  for (const x of [367,379]) {
    box(x-4,5,10,17,I); r(x-2,7,6,13,H); r(x-2,7,5,11,Y); r(x-2,7,4,2,C);
  }
}

interface Effect { index: number; at: number; kind: 'dig'|'rise'|'smash' }
function burst(effect: Effect, age: number) {
  const x=X(effect.index), y=Ypos(effect.index);
  for(let i=0;i<7;i++){
    const dx=Math.round((i-3)*age/50), dy=Math.round(age*(age-400)/(1800+i%3*800));
    if(effect.kind==='dig') gleam(x+dx,y+dy-i,age<220?2:1,i%2?Y:W);
    else {
      const k=age<250?3:2;
      ring(x+dx,y+dy+i,k,k,L,F); d(x+dx,y+dy+i-1,W);
    }
  }
}

function marker(x:number,y:number,dir:number,color:string) {
  const dx=dir===LEFT?-1:dir===RIGHT?1:0, dy=dir===UP?-1:dir===DOWN?1:0;
  const cx=x+dx*15, cy=y+dy*(dir===UP?23:13);
  for(let i=0;i<4;i++){
    const a=cx+dx*i, b=cy+dy*i, w=4-i;
    line(I,2,a-dy*w,b-dx*w,a+dy*w,b+dx*w);
    line(color,1,a-dy*(w-1),b-dx*(w-1),a+dy*(w-1),b+dx*(w-1));
  }
}

export class Board {
  private background: HTMLCanvasElement;
  private banks = [0,1,2].map(n=>layer(32,32,()=>drift(n)));
  private actors = [false,true].map(b=>layer(32,40,()=>walker(16,24,b)));
  private bugs = [false,true].map(b=>layer(32,32,()=>grub(16,16,b)));
  private hunter = layer(32,32,()=>crab(16,16));
  private ground: Uint8Array;
  private positions: {x:number;y:number}[] = [];
  private effects: Effect[] = [];
  private hearts: number;
  private wave: number;
  private waveStart = 0;
  private last = 0;
  private bar?: HTMLCanvasElement;
  private barKey = '';

  constructor(s: State) {
    this.background=layer(400,300,()=>allotment(s.level));
    this.ground=s.ground.slice();
    this.hearts=s.hearts;
    this.wave=s.wave;
  }
  private update(s:State, now:number, sound:Sound) {
    if(this.wave!==s.wave){this.wave=s.wave;this.waveStart=now}
    if(this.hearts>s.hearts)sound.hurt();
    this.hearts=s.hearts;
    const changed=new Set<Effect['kind']>();
    for(let i=0;i<s.ground.length;i++){
      const before=this.ground[i], after=s.ground[i];
      if(before===after) continue;
      this.ground[i]=after;
      if(!before && after===FIND)continue;
      const kind=before===FIND?'dig':before===SNOW?'smash':'rise';
      const distance=Math.min(...s.players.map(p=>Math.abs(X(i)-32-p.x*24)+Math.abs(Ypos(i)-53-p.y*24)))/24;
      this.effects.push({ index:i, kind, at:now+Math.min(160,distance*20) });
      changed.add(kind);
    }
    if(changed.has('rise'))sound.raise();
    if(changed.has('smash'))sound.smash();
    if(changed.has('dig'))sound.dig();
    this.effects=this.effects.filter(f=>now-f.at<380);
  }
  private follow(a:Actor, i:number, speed:number) {
    const x=32+a.x*24,y=53+a.y*24;
    const pos=this.positions[i]??={x,y};
    const len=Math.hypot(x-pos.x,y-pos.y);
    const amount=len>48||len===0?1:Math.min(1,speed/len);
    pos.x+=(x-pos.x)*amount;
    pos.y+=(y-pos.y)*amount;
    return { x:Math.round(pos.x),y:Math.round(pos.y),moving:len>1 };
  }
  draw(s:State, now:number, sound:Sound, seat:number, two:boolean, practice:boolean) {
    const dt=Math.max(1,Math.min(now-this.last,60));
    this.last=now;
    this.update(s,now,sound);
    g.drawImage(this.background,0,0);
    for(let i=0;i<s.ground.length;i++){
      const x=X(i),y=Ypos(i);
      if(s.ground[i]===SNOW){
        const rise=this.effects.find(f=>f.index===i&&f.kind==='rise');
        const height=rise?Math.round(Math.min(32,Math.max(0,now-rise.at)/5)):32;
        g.drawImage(this.banks[i%3],x-16,y+16-height,32,height);
      }else if(s.ground[i]===FIND){
        e(x,y+6,8,3,'#a57d73');e(x,y+5,6,2,U);
        find(x,y-3+Math.round(Math.sin(now/270+i)),s.wave);
        if((Math.floor(now/200)+i)%8===0)gleam(x+6,y-8,2,W);
      }
    }
    for(const f of this.effects)if(f.kind!=='rise'&&now>=f.at)burst(f,now-f.at);
    s.pests.forEach((a,i)=>{
      const {x,y,moving}=this.follow(a,i+2,dt*(a.kind==='crab'?0.055:0.077));
      const art=a.kind==='crab'?this.hunter:this.bugs[Number(a.dir===LEFT)];
      g.drawImage(art,x-16,y-16-Number(moving&&Math.floor(now/85)%2));
    });
    for(const i of [1-seat,seat]){
      const a=s.players[i];
      if(!a)continue;
      const pos=this.follow(a,i,dt*0.15);
      const x=pos.x, y=pos.y-Number(pos.moving&&Math.floor(now/90)%2)*2;
      if(!a.grace||Math.floor(now/95)%3){
        g.save();
        g.translate(x,y);
        g.scale((a.dir===LEFT || (a.dir!==RIGHT&&i===1))!==(i===1)?-1:1,1);
        g.drawImage(this.actors[i],-16,-24+(a.shovel?2:0));
        g.restore();
      }
      if(two||seat===i)marker(x,y,a.dir,i?A:Y);
      if(s.tick<19&&s.players.length===2)word(two?(i?'RUSK':'PURL'):i===seat?'YOU':'PAL',x,y-31,1,i?L:Y,1,1);
    }
    const key=`${s.wave}:${s.left}:${s.hearts}:${Math.floor(s.tick/10)}`;
    if(!this.bar||key!==this.barKey) {
      this.bar=layer(400,28,()=>hud(s,practice));this.barKey=key;
    }
    g.drawImage(this.bar,0,0);
    const hint=this.waveStart&&now-this.waveStart<1500?'DIG UP THE ACORNS!'
      :s.tick<26?`${two?'FACE AND PRESS':seat?'PRESS ENTER':'PRESS SPACE'} - SNOW`
      :practice&&s.tick%40<20?'SEARCHING FOR A PARTNER...':'';
    if(hint){
      const width=measure(hint);
      r(200-width/2-6,255,width+12,11,I);
      r(200-width/2-6,255,width+12,1,U);
      word(hint,200,257,1,C,0,1);
    }
  }
}
