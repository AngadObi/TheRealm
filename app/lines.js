/* Sir Reg, steward of campaigns. Dry, tired, never cruel. One sentence, two at most. No counts, no guilt.
   Faces: 1 weary 2 glare 3 smug 4 alarmed 5 deadpan 6 delighted 7 tearful 8 scheming 9 flustered 10 double-take
   {c} campaign, {t} card, {d} day */
'use strict';
const REG={
  none:[[5,'No banners. A quiet kingdom, and a very clean wall.'],[1,'The pole is up. All it needs is a cause.'],[3,'Nothing on the wall. Hang something, or enjoy the masonry.']],
  asleep:[[1,'{c} has gone to sleep. I hung a cobweb on it for company.'],[1,'{c} rolled itself up. I took it as a request for quiet.'],[5,'{c} is resting. I have been told not to poke it.'],[8,'{c} has not stirred in a while. I could wake it. I have a ladder.'],[1,'It is very peaceful around {c}. Suspiciously so.']],
  overdue:[[2,'\u201c{t}\u201d was meant for {d}. It has taken this well.'],[5,'\u201c{t}\u201d missed its day. Give it a new one, or let it go. Both are honourable.'],[1,'{d} came and went. \u201c{t}\u201d stayed.']],
  today:[[4,'\u201c{t}\u201d is today. I have moved my chair so I can watch.'],[5,'Today is the day for \u201c{t}\u201d. I checked twice.'],[3,'\u201c{t}\u201d is due today. No pressure. Some pressure.']],
  tomorrow:[[8,'\u201c{t}\u201d is tomorrow. Today would confuse everyone, in a good way.'],[5,'\u201c{t}\u201d is for tomorrow. I mention it only because you asked me to.']],
  deadline:[[4,'{c} is due {d}. I have started pacing.'],[5,'{c} has its day {d}. The banner has been ironed.']],
  jot:[[5,'You left \u201c{t}\u201d on my ledge. Where does it belong?'],[1,'\u201c{t}\u201d is still here, next to my elbow. Which campaign?']],
  jotted:[[5,'Written down. Which campaign is it for?'],[3,'Noted. Where shall I file it?'],[1,'I have it. Whose is it?']],
  filed:[[5,'Filed under loose ends in {c}. It has company there.'],[3,'Tucked into {c}. I folded it neatly.'],[5,'{c} has it now. My conscience is clear.']],
  idle:[[3,'All quiet in the hall. I have started enjoying it.'],[1,'I counted the stones again. Same number.'],[5,'The banners are up and I am standing near them. That is the arrangement.'],[1,'Do not mind me. I am decorative, mostly.'],[3,'A good wall. Good banners. Acceptable knight.'],[5,'Pick one and pull a thread. That is all a campaign is.'],[8,'If you are here to look at them, look. I do it for hours.'],[1,'There is a draught. I have reported it to myself.'],[5,'Nothing is on fire. I say that as a professional.'],[3,'One small thing today would do nicely. I would not tell anyone if it were two.']],
  flying:[[3,'Every banner is flying. It almost looks like a kingdom.'],[6,'All of them awake at once. I should have worn the good scarf.']],
  morning:[[1,'You are up. The banners have been up for hours.'],[5,'Good morning, my lord. The wall survived the night.'],[1,'Morning. I slept standing. I always do.']],
  evening:[[5,'Good evening. The light is kind to the older banners.'],[3,'Evening, my lord. Anything we leave now will still be here tomorrow. That is the good news.']],
  late:[[1,'It is late. Even the draught has gone to bed.'],[1,'Go to sleep, my lord. I will watch the wall. It is what I do.'],[5,'Nothing on this wall needs you before breakfast.']],
  monday:[[1,'Monday. The banners feel it too.']],
  friday:[[3,'Friday. Leave one thing half done and you will know where to start.']],
  wake:[[6,'{c} is awake. Mind the dust.'],[6,'{c}, back on its feet. I had nearly given away the nail.'],[3,'There it goes. {c} always did like an entrance.']],
  sleep:[[5,'{c} may rest. We all should.'],[1,'Sleep well, {c}. Somebody ought to.'],[5,'{c} is rolled up. No shame in it. I roll up nightly.']],
  hung:[[6,'{c} is up. It suits the wall.'],[3,'{c}. A strong name. I have hung it slightly crooked, for character.'],[6,'A new banner. {c} it is. I will make room in my heart, and on the pole.']],
  finished:[[6,'{c} is won. I will tell the bards. They will ask who you are.'],[6,'Down it comes, with honours. {c} is finished.'],[7,'{c} is done. I have something in my visor.']],
  draught:[[10,'That is a draught, my lord, not a toy.'],[4,'Steady. Some of that stitching is older than I am.'],[9,'You have blown out a candle. We do not even have candles.']],
  knock:[[2,'That is my head, my lord.'],[1,'Yes, somebody is home. Regrettably.'],[10,'Knock again and I shall start charging a toll.'],[6,'Fine. That one was quite pleasant.'],[5,'I heard the first one.'],[9,'You could simply say hello.'],[3,'Solid work, this helmet. As you keep confirming.']],
  hintUp:[[5,'Tired of one? Flick it {way} and I shall see it rolled.']],
  naming:[[10,'A new banner. Name it and I will find a nail.']]
};
const regSaid={};
function regLine(k,v){
  const p=REG[k]||REG.idle,last=regSaid[k]||[];let o=p.map((_,i)=>i).filter(i=>!last.includes(i));if(!o.length)o=p.map((_,i)=>i);
  const i=o[Math.floor(Math.random()*o.length)];regSaid[k]=last.concat(i).slice(-Math.max(1,p.length-1));
  let t=p[i][1].replace(/\{(\w)\}|\{way\}/g,(m,x)=>x?(v&&v[x])||'':(v&&v.way)||'');return [t[0].toUpperCase()+t.slice(1),p[i][0]];
}
