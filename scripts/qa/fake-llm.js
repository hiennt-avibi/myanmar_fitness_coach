// Dev/QA only: a fake OpenAI-compatible gateway that streams a fixed weekly plan slowly (no paid model call).
// Usage: node scripts/qa/fake-llm.js 8787 20   -> port 8787, ~20 s per answer.
const http = require('node:http');
const port = Number(process.argv[2] || 8787), seconds = Number(process.argv[3] || 20);
// Each move: [id, workSec, restAfterSec]. Varied shapes: 8 moves x 3 rounds, 5 moves x 4 rounds, 4 moves x 3 rounds;
// vid-heel-digs / vid-knee-to-elbow are one-sided clips, so their workSec is per side.
const day = (rounds, moves) => ({ focus: 'full', blocks: [{ rounds, restBetweenRoundsSec: 30, exercises: moves.map(([id, workSec, restAfterSec]) => ({ id, workSec, restAfterSec })) }] });
const plan = { rationale: 'A balanced first week: light cardio to warm up, then short full-body circuits with harder moves kept brief.', rationaleMy: 'ပထမအပတ်ကို ညီမျှအောင် စီစဉ်ထားသည်။ ပေါ့ပါးသော cardio ဖြင့် စပြီး full-body circuit တိုများ လုပ်ပါမည်။', days: [
  day(3, [['vid-heel-digs', 25, 10], ['vid-side-steps', 45, 10], ['vid-sumo-squat', 35, 15], ['curated-knee-push', 30, 15], ['vid-side-crunch', 35, 15], ['vid-front-kicks', 40, 10], ['vid-reverse-crunch', 35, 15], ['vid-v-step', 50, 15]]),
  day(4, [['vid-arm-circles', 45, 10], ['curated-squat', 35, 15], ['vid-knee-to-elbow', 25, 10], ['curated-plank', 30, 20], ['vid-mountain-climbers', 25, 20]]),
  day(3, [['vid-v-step', 50, 10], ['vid-reverse-lunge', 40, 15], ['curated-bird-dog', 25, 15], ['vid-bicycle-crunch', 35, 15]]),
  day(3, [['vid-side-steps', 45, 10], ['vid-sumo-squat', 35, 15], ['vid-heel-digs', 25, 10], ['vid-side-crunch', 35, 15], ['vid-high-knees', 25, 20]]),
  day(3, [['vid-front-kicks', 40, 10], ['curated-squat', 35, 15], ['vid-knee-to-elbow', 25, 10], ['vid-reverse-crunch', 35, 15], ['vid-shadow-boxing', 40, 15]]),
  day(3, [['vid-v-step', 50, 10], ['vid-reverse-lunge', 40, 15], ['curated-bird-dog', 25, 15], ['vid-bicycle-crunch', 35, 15], ['vid-butt-kicks', 30, 20]]) ] };
http.createServer((req, res) => {
  let body = ''; req.on('data', c => body += c); req.on('end', () => {
    let days = 3; try { const m = /Exactly (\d+) days/.exec(JSON.parse(body).messages[0].content); if (m) days = Number(m[1]); } catch { /* default */ }
    const text = JSON.stringify({ ...plan, days: plan.days.slice(0, days) }), parts = text.match(/.{1,24}/gs) ?? [];
    res.writeHead(200, { 'Content-Type': 'text/event-stream' }); let i = 0;
    const tick = () => { if (i >= parts.length) { res.end('data: [DONE]\n\n'); return; } res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: parts[i++] } }] })}\n\n`); setTimeout(tick, (seconds * 1000) / parts.length); };
    setTimeout(tick, 1200);
  });
}).listen(port, '127.0.0.1', () => console.log('fake llm on', port));
