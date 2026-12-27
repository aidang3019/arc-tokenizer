'use strict';

const pick = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const player = pick('#player');
const play = pick('#play');
const chapters = all('.chapters button');

function showCover(visible) {
  player.controls = !visible;
  play.hidden = !visible;
  if (visible) chapters.forEach(button => button.removeAttribute('aria-current'));
}

function watch(button) {
  const start = Number(button.dataset.start);
  showCover(false);
  player.onloadedmetadata = null;
  if (player.readyState >= 1) player.currentTime = start;
  else player.onloadedmetadata = () => { player.currentTime = start; };
  if (button === play) player.focus({ preventScroll: true });
  if (player.getBoundingClientRect().top < -5) {
    player.scrollIntoView({block: 'center', behavior: motion.matches ? 'instant' : 'smooth'});
  }
  player.play().catch(error => {
    if (error.name !== 'AbortError') player.controls = true;
  });
}

showCover(true);
pick('.chapters').hidden = false;
all('[data-start]').forEach(button => button.onclick = () => watch(button));
player.addEventListener('ended', () => {
  // Reload the poster and let a new play start from the beginning.
  player.onloadedmetadata = null;
  player.load();
  showCover(true);
});
player.ontimeupdate = () => {
  if (!play.hidden) return;
  const active = chapters.filter(button => player.currentTime >= Number(button.dataset.start) - 0.05).pop();
  chapters.forEach(button => {
    if (button === active) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
};
all('video').forEach(video => video.addEventListener('play', () => {
  all('video').forEach(other => { if (other !== video) other.pause(); });
}));

all('.clip').forEach(clip => {
  const button = clip.querySelector('button');
  const video = clip.querySelector('video');
  function showPoster(visible) {
    button.hidden = !visible;
    video.controls = !visible;
  }
  showPoster(true);
  button.onclick = () => {
    showPoster(false);
    video.focus({preventScroll: true});
    video.play().catch(() => { video.controls = true; });
  };
  video.onplay = () => showPoster(false);
  video.onended = () => {
    video.load();
    showPoster(true);
  };
});

// Illustrative 10 cm path. The slow reach takes twice as long per waypoint in ARC.
const tracks = all('.route svg').map(svg => {
  const path = svg.querySelector('path');
  const dots = Array.from(svg.querySelectorAll('g'), group => ({
    dot: group.querySelector('circle'), bar: group.querySelector('rect')
  }));
  return {path, pathLen: path.getTotalLength(), dots};
});
let value=1,raf=0;
function drawMotion(f){
  tracks.forEach(({path,pathLen,dots},line)=>{
    const part=line===0?(1+f)/8:1/4;
    dots.forEach(({dot,bar},j)=>{
      const point=path.getPointAtLength(pathLen*part*(1+j));
      dot.setAttribute('cx',point.x); dot.setAttribute('cy',point.y);
      const width=24*(line===0?1+f:1);
      bar.setAttribute('width',width);bar.setAttribute('x',point.x-width/2);
    });
  });
}
function spacing(button){
  const target=Number(button.dataset.mode==='arc'), last=value, started=performance.now();
  all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b===button));
  pick('#explain').textContent=target?
    'Both reaches have a waypoint every 2.5 cm. At 10 cm/s, each step takes twice as long.':
    'With a target every 0.125 seconds, four steps cover 5 cm in the slower reach and 10 cm in the faster one.';
  cancelAnimationFrame(raf);
  function tick(t){
    const u=motion.matches?1:Math.max(0,Math.min(1,(t-started)/760));
    value=last+(target-last)*u*u*(3-2*u);drawMotion(value);
    if(u<1)raf=requestAnimationFrame(tick);
  }
  tick(started)
}
all('[data-mode]').forEach(b=>b.onclick=()=>spacing(b));
drawMotion(1);

// Both recordings are sampled at 1% intervals of their elapsed time.
const samples=JSON.parse(pick('.measure').dataset.samples);
function updateSample(){
 const n=Number(pick('#elapsed').value);
 pick('#readout').textContent=n+'%';
 all('.measure>div').forEach((line,i)=>{
   const cm=samples[i][n];
   line.querySelector('b').textContent=cm.toFixed(1)+' cm';
   line.style.setProperty('--distance',(cm*2)+'%');
 });
 pick('#elapsed').setAttribute('aria-valuetext',n+'% of elapsed time, reach A '+samples[0][n].toFixed(1)+' cm, reach B '+samples[1][n].toFixed(1)+' cm');
}
pick('#elapsed').oninput=updateSample;
updateSample();
const comparisons={
  coverage:{
    description:'A demonstration frame counts as covered if the robot brings both wrists within 2 cm of their demonstrated positions at the same time. Higher coverage is better.',
    values:[['13.0%','15.6%'],['40.5%','45.7%']],
    detail:'Both policies covered about 18% of the pooled stationery demonstrations. This comparison used 25 trials per policy with different mixes of narrow and wide training speeds.'
  },
  energy:{
    description:'Energy distance measures how well the distribution of wrist positions matches the demonstrations, including how often the robot visits each position. Lower is better.',
    values:[['16.62 mm','11.05 mm'],['22.92 mm','14.04 mm']],
    detail:'On pooled stationery trials, ACT-style chunking had the lower energy distance, 7.45 mm versus 9.03 mm for ARC. The two groups had different mixes of training speeds.'
  }
};
function metric(button){
  const mode=button.dataset.metric, desc=comparisons[mode];
  all('[data-metric]').forEach(b=>b.setAttribute('aria-pressed',b===button));
  pick('#definition').textContent=desc.description;
  pick('#detail').textContent='Maps show local differences by wrist position across 36 rollouts per policy on each task. '+desc.detail;
  all('.figures>div').forEach((fig,i)=>{
    const key=i?'towels':'earbuds';
    fig.querySelector('img').src='assets/'+key+'-'+mode+'.svg';
    fig.querySelector('.readings').innerHTML='<span>ACT-style <b>'+desc.values[i][0]+'</b></span><span>ARC <b>'+desc.values[i][1]+'</b></span>';
  })
}
all('[data-metric]').forEach(button=>button.onclick=()=>metric(button));
metric(pick('[data-metric=coverage]'));
