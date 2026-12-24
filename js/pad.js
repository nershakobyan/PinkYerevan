// Gamepad: triggers for gas and brake, stick for steering, with rumble.
export const PAD={on:false,th:0,br:0,st:0,hb:0,run:0,mx:0,my:0,lx:0,ly:0,fire:0,aim:0};
const was={},dz=(v,d=.12)=>Math.abs(v)<d?0:(v-Math.sign(v)*d)/(1-d);let gp=null,rt=0;
export function readPad(hit){gp=null;if(!navigator.getGamepads)return;for(const g of navigator.getGamepads())if(g&&g.connected&&g.mapping==='standard'){gp=g;break}if(!gp){PAD.on=false;return}
  const b=i=>gp.buttons[i]?.value||0,x=dz(gp.axes[0]),y=dz(gp.axes[1]);PAD.th=b(7);PAD.br=b(6);PAD.st=-Math.sign(x)*Math.pow(Math.abs(x),1.5);PAD.hb=b(0)>.5?1:0;PAD.run=b(2)>.5?1:0;PAD.mx=x;PAD.my=y;PAD.lx=dz(gp.axes[2]||0,.16);PAD.ly=dz(gp.axes[3]||0,.16);PAD.fire=b(7)>.4;PAD.aim=b(6)>.4;PAD.horn=b(4)>.5||b(12)>.5;
  if(!PAD.on&&(Math.abs(x)+Math.abs(y)+PAD.th+PAD.br>.3||gp.buttons.some(q=>q.pressed)))PAD.on=true;
  for(const[i,n]of[[0,'a'],[1,'b'],[3,'y'],[4,'lb'],[5,'rb'],[8,'map'],[9,'menu'],[12,'up'],[13,'down'],[14,'left'],[15,'right'],[11,'r3']]){const p=gp.buttons[i]?.pressed;if(p&&!was[n]){PAD.on=true;hit(n)}was[n]=p}}
export function rumble(lo,hi,ms=90){const n=performance.now();if(!gp||!PAD.on||n<rt||lo+hi<.04)return;rt=n+ms*.7;try{gp.vibrationActuator?.playEffect?.('dual-rumble',{duration:ms,strongMagnitude:Math.min(1,lo),weakMagnitude:Math.min(1,hi)})?.catch?.(()=>{})}catch{}}
