/** CNIDARIA Connect: serverless dare links and head-to-head comparison.
 * A dare carries only what the sender chose to share (an optional name and their sensor-estimated
 * height) inside the link itself. No account, no server, no personal information required.
 * Comparison follows the existing rule (estimated height with a catch-like landing); it is a
 * friendly, unverified comparison, never a recorded result.
 */
export function encodeDare(dare){
 const bytes = new TextEncoder().encode(JSON.stringify(dare)); let bin = '';
 bytes.forEach(b => bin += String.fromCharCode(b));
 return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeDare(text){
 if(typeof text !== 'string' || !text || text.length > 600 || !/^[A-Za-z0-9_-]+$/.test(text)) return null;
 try{
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  const d = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
  if(!d || d.v !== 1 || d.mode !== 'dare') return null;
  const from = typeof d.from === 'string' ? d.from.trim().slice(0, 40) : '';
  const feet = d.feet === null ? null : Number(d.feet);
  if(feet !== null && !(Number.isFinite(feet) && feet > 0 && feet <= 30)) return null;
  const at = Number(d.at);
  if(!Number.isSafeInteger(at) || at <= 0) return null;
  return {v: 1, mode: 'dare', from, feet: feet === null ? null : Math.round(feet * 10) / 10, at};
 }catch{ return null; }
}
export function headToHead(myFeet, myCatch, dare){
 const mine = Math.round((Number(myFeet) || 0) * 10) / 10;
 if(!dare || dare.feet === null) return myCatch
  ? {outcome: 'answered', headline: 'DARE ANSWERED.', scoreline: 'YOU ' + mine.toFixed(1) + ' FT', line: 'YOU ANSWERED THE DARE · ' + mine.toFixed(1) + ' FT'}
  : {outcome: 'open', headline: 'THE DARE IS STILL OPEN.', scoreline: 'NO CATCH THIS TIME', line: 'THE DARE IS STILL OPEN'};
 const name = (dare.from || 'YOUR FRIEND').toUpperCase(), theirs = dare.feet.toFixed(1) + ' FT';
 if(!myCatch) return {outcome: 'lose', headline: name + ' STILL LEADS.', scoreline: name + ' ' + theirs + ' · NO CATCH FOR YOU', line: name + '\u2019S ' + theirs + ' STILL STANDS'};
 const score = 'YOU ' + mine.toFixed(1) + ' FT · ' + name + ' ' + theirs;
 if(mine > dare.feet) return {outcome: 'win', headline: 'YOU WIN THE DARE.', scoreline: score, line: score + ' — YOU WIN THE DARE'};
 if(mine === dare.feet) return {outcome: 'tie', headline: 'DEAD EVEN.', scoreline: score, line: score + ' — A TIE'};
 return {outcome: 'lose', headline: 'SO CLOSE. ' + name + ' STILL LEADS.', scoreline: score, line: score + ' — ' + name + ' STILL LEADS'};
}

