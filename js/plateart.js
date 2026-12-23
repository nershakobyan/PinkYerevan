// How a number plate is written and painted.
export const RX=/^\d\d[A-Z]{2}\d{3}$/;
export const valid=n=>typeof n==='string'&&RX.test(n)&&n.slice(2,4)!=='SS';
export const spaced=n=>n.slice(0,2)+' '+n.slice(2,4)+' '+n.slice(4);
// paint a plate on a canvas
export function paint(q,w,h,n,y=0){const u=h/112;q.fillStyle='#f3f3ee';q.fillRect(0,y,w,h);q.strokeStyle='#1b1c1e';q.lineWidth=5*u;q.strokeRect(5*u,y+5*u,w-10*u,h-10*u);q.fillStyle='#1f3f96';q.fillRect(8*u,y+8*u,54*u,96*u);for(const[k,c]of['#d22630','#4a78e6','#f2a01f'].entries()){q.fillStyle=c;q.fillRect(17*u,y+(20+k*9)*u,36*u,9*u)}q.fillStyle='#fff';q.font=`700 ${26*u}px Arial,sans-serif`;q.textAlign='center';q.fillText('AM',35*u,y+88*u);q.fillStyle='#17181a';q.font=`700 ${80*u}px "Arial Narrow",Arial,sans-serif`;q.fillText(n,(w+62*u)/2-3*u,y+85*u,w-92*u)}
