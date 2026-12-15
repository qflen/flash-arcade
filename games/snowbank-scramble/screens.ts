import type { Status } from '../../net/client/index';
import { A,B,C,D,H,I,L,O,P,S,T,U,Y,at,e,g,gleam,layer,line,mark,r,rng } from './art/pen';
import { emblem, gold, ice, text, word } from './art/letters';
import { edgeGarden, garden, snow, sprout } from './art/garden';
import { mole, sound } from './art/portraits';
import { letter, mailbird, paid, stamp, star } from './art/post';
import { lock, mapTitle, plotMap, stake, stakeStars } from './art/map';
import { worlds } from './sim/plots';
import { plotNumber, time } from './board';
import { rank, type State } from './sim/index';
import { plots } from './sim/plots';

export type Screen = 'splash'|'title'|'online'|'help'|'map'|'waiting'|'lobby'|'play'|'pause'|'results';
export type Mode = 'solo'|'two'|'online'|'practice';
export type Action = 'home'|'online'|'solo'|'two'|'portal'|'help'|'party'|'quickplay'|'copy'|'practice'|
  'pause'|'resume'|'rematch'|'forfeit'|'leave'|'sound'|'map'|'next'|number;
export interface Target { action: Action; label: string; x: number; y: number; w: number; h: number }
export interface View {
  screen: Screen;
  mode: Mode;
  status: Status;
  state: State|null;
  muted: boolean;
  elapsed: number;
  copied: boolean;
  best: number[];
  cursor: number;
  coach: number;
  unlocked: boolean[];
}

function linkText(link:string) {
  const options=[...link.matchAll(/\/(?!\/)/g)].map(m=>m.index+1);
  const half=link.length/2;
  const split=options.sort((a,b)=>Math.abs(a-half)-Math.abs(b-half))[0];
  [link.slice(0,split),link.slice(split)].forEach((str,i)=>{
    const text=layer(6*str.length,7,()=>word(str,3*str.length,0,1,I));
    const width=Math.min(text.width,284);
    g.drawImage(text,200-width/2,182+12*i,width,7);
  });
}

function frame(mode:string) {
  garden(true);
  letter();
  mailbird(190,44,mode);
  if(mode==='party') paid(320,79);
  if(mode==='left') paid(317,129);
  if(mode==='win') for(let i=0;i<40;i++) {
    const x=rng(2)?rng(64):338+rng(62),y=rng(212);
    line([P,Y,C][i%3],2,x,y,x+rng(6)-2,y+3);
  }
  edgeGarden(true);
  mole(mode==='left'?43:50,250,false,mode==='left'?'sad':'bold');
  if(mode==='win'||mode==='book'||mode==='lost') mole(350,248,true,mode==='lost'?'sad':'bold');
  else {
    snow(347,284,40);e(348,280,34,9,'#5c86bf');e(348,278,32,8,I);
    if(mode==='left') {
      for(let i=0;i<5;i++) {
        const x=352+i*10,y=250-i*6+4*(i%2);
        e(x,y,4,3,B);e(x,y+1,4,2,A);r(x-1,y-5,2,2,B);r(x+3,y-4,2,2,B);
      }
    }else word('?',348,241,3,ice,2,2);
  }
}

function illustration() {
  garden();emblem();
  mole(64,210,false);mole(336,216,true);
  for(const x of [8,88,308,382]) snow(x,277,48);
  edgeGarden();
}

export class Screens {
  private poster?: HTMLCanvasElement;
  private sheet?: HTMLCanvasElement;
  private variant = '';
  draw(v: View, focus: number) {
    const targets: Target[]=[];
    function choice(action:Action,label:string,y:number,s=2,x=200) {
      const selected=targets.length===Math.max(0,focus);
      const w=word(label,x,y,s,selected?gold:ice,s,1);
      if(selected) sprout(x-(w>>1)-13,y+3*s);
      targets.push({ action,label,x,y:y+3*s,w:w+18,h:s===1?16:24 });
    }
    const home=()=>choice('home','MAIN MENU',276,1);
    const title=(str:string,bad=false)=>word(str,200,65,str.length>13?2:3,bad?[C,C,S,S,S,P,P]:gold,2,2);
    const body=(str:string,y:number,color=I)=>word(str,200,y,1,color,0,1);
    const { screen, mode, status, state:s } = v;
    const phase=status.phase;
    if(screen==='splash') {
      r(0,0,400,300,I);
      at(195,134,()=>mailbird(0,0,'party'),false,2);
      word('THIMBLEPOST',200,149,3,gold,1,2);
    }else if(screen==='title'||screen==='online') {
      this.poster??=layer(400,300,illustration);
      g.drawImage(this.poster,0,0);
      if(screen==='title'){
        choice('online','PLAY ONLINE',136);
        choice('solo','SOLO',162);
        choice('two','2 PLAYERS',188);
        choice('help','HOW TO PLAY',214);
        choice('portal','MORE GAMES',240);
      }else{
        choice('party','PARTY',148);
        choice('quickplay','QUICKPLAY',183);
        choice('home','BACK',222);
      }
      sound(380,17);
      if(v.muted) line(P,2,368,26,390,7);
      if(focus===targets.length) gleam(363,16,3,Y);
      targets.push({action:'sound',label:'Sound',x:380,y:17,w:32,h:26});
    }else if(screen==='play'){
      targets.push({action:'pause',label:'Menu',x:374,y:14,w:40,h:28});
    }else if(screen==='pause'){
      r(0,0,400,300,'#211937a6');
      word(mode==='online'?'ROUND IS LIVE':'PAUSED',200,62,2,gold,2,1);
      choice('resume','RESUME',102);
      choice('sound',v.muted?'SOUND OFF':'SOUND ON',132);
      if(mode==='online')choice('forfeit','FORFEIT',162);
      else if(mode!=='practice')choice('map','MAP',162);
      choice('leave',mode==='online'?'LEAVE':'MAIN MENU',192);
      word('MOVE - WASD / ARROWS',200,234,1,L,1,1);
      word('SNOW - SPACE / ENTER',200,249,1,L,1,1);
    }else{
      const win=status.result==='won';
      const left=phase==='opponent-left';
      const searching=phase==='searching'||phase==='still-searching';
      const kind=left?'left':phase==='hosting'?'party':searching?'search':screen==='results'?win?'win':'lost':'book';
      if(!this.sheet||this.variant!==kind){
        this.sheet=layer(400,300,()=>frame(kind));
        this.variant=kind;
      }
      g.drawImage(this.sheet,0,0);
      if(screen==='help'){
        title('HOW TO PLAY');
        body('PURL - WASD AND SPACE',94,T);
        body('RUSK - ARROWS AND ENTER',108,T);
        body('WALK OVER BULBS TO DIG THEM UP.',130);
        body('FACE A GAP TO RAISE A SNOWBANK.',144);
        body('FACE SNOW TO BREAK THE WHOLE ROW.',158);
        body('CRABS CHASE. BEETLES SMASH BANKS.',178,U);
        body('DIGGERS BURROW UNDER THE SNOW.',192,U);
        choice('home','BACK',244);
      }else if(screen==='map'){
        const world=plots[v.cursor].world;
        plotMap(v.cursor,v.unlocked,v.best);
        mapTitle(v.cursor,v.best,world);
        plots.forEach((_,i)=>{
          const {x,y}=stake(i);
          targets.push({action:i,label:`Plot ${i+1}`,x,y:y+1,w:26,h:26});
        });
        stakeStars(v.cursor,v.best);
        word(worlds[world].blurb.toUpperCase(),200,266,1,C,1,1);
        const spot=v.cursor, open=v.unlocked[spot];
        r(0,276,400,24,I);r(0,276,400,1,U);
        text(`${plotNumber(spot)} ${plots[spot].name.toUpperCase()}`,12,281,1,open?Y:U,1,1);
        word(`PAR ${time(plots[spot].par)}`,300,281,1,open?C:U,1,1);
        if(!open)lock(238,287);
        choice('home','BACK',290,1,368);
      }else if(screen==='waiting'){
        title('GET READY');
        body('YOUR PARTNER IS PICKING A PLOT.',126);
        body('WASD OR ARROWS TO MOVE',163,U);
        body('SPACE OR ENTER FOR SNOW',179,U);
        choice('leave','LEAVE',245);
      }else if(phase==='hosting'){
        title('PARTY');
        body('WAITING FOR YOUR PARTNER...',99,U);
        word(new URL(status.link!).searchParams.get('room')!,200,118,5,T,0,2,7);
        for(const x of [84,316]){gleam(x,133,4,O);gleam(x-6,126,2,H)}
        body('SEND THIS LINK TO A FRIEND',165,U);
        linkText(status.link!);
        choice('copy',v.copied?'COPIED!':'COPY LINK',244);
        choice('leave','LEAVE PARTY',276,1);
      }else if(searching){
        title('QUICKPLAY');
        body('SEARCHING FOR A PARTNER...',101,U);
        word(time(v.elapsed),200,121,4,T,0,2);
        for(let i=0;i<3;i++)mark(260+i*14,142-i*6,'o.o.o .ooo. .ooo.',{o:[O,U,D][(i+v.elapsed)%3]});
        if(phase==='still-searching'){
          body('PLAY SOLO WHILE YOU WAIT!',165);
          body('WE WILL KEEP LOOKING.',184,U);
          choice('practice','PLAY SOLO',244);
          choice('leave','CANCEL',276,1);
        }else{
          body('MOVE WITH WASD OR ARROWS',166,U);
          body('SPACE OR ENTER FOR SNOW',183,U);
          choice('leave','CANCEL',244);
        }
      }else if(left){
        title('PARTNER LEFT',true);
        body('THE ROUND HAS ENDED.',111,U);
        word(`PLOT ${plotNumber(s?.level??0)}`,200,133,2,T,0,1);
        body('TRY AGAIN WITH A NEW PARTNER',169);
        body('OR PLAY ON YOUR OWN.',184);
        choice('quickplay','FIND PARTNER',244);
        choice('solo','SOLO',276,1,164);choice('home','MENU',276,1,236);
      }else if(screen==='results'&&s){
        title(win?'PLOT CLEARED!':status.result==='forfeit'?'FORFEIT':s.hearts?'TIME UP!':'CAUGHT!',!win);
        const grade=win?rank(s):0;
        star(155,123,grade>=1);star(200,116,grade>=2);star(245,123,grade===3);
        body(`PLOT ${plotNumber(s.level)}   TIME ${time(Math.floor(s.tick/10))}`,151,U);
        stamp(win?grade:0,306,124);
        if(mode==='online'){
          body(status.voted?'WAITING FOR YOUR PARTNER...':status.opponentVoted?'YOUR PARTNER WANTS A REMATCH!':'PLAY ANOTHER ROUND?',174);
          body('SWAP MOLES FOR THE NEXT ROUND.',190,T);
          if(!status.voted) choice('rematch','REMATCH',244);
          home();
        }else{
          body('BONUS STARS FOR FULL HEARTS',173);
          body(`AND A TIME OF ${time(plots[s.level].par)} OR LESS.`,190);
          if(win && s.level+1<plots.length)choice('next','NEXT PLOT',244);
          else choice('rematch','RETRY',244);
          choice('map','MAP',276,1,159);
          choice('home','MENU',276,1,241);
        }
      }else{
        title(phase==='error'?'NO CONNECTION':phase==='connecting'?'CONNECTING':'RECONNECTING');
        body(phase==='error'?'CHECK THE ROOM OR TRY AGAIN.':phase==='opponent-disconnected'?'WAITING FOR YOUR PARTNER...':'PLEASE WAIT...',140);
        choice('leave','MAIN MENU',244);
      }
    }
    return targets;
  }
}
