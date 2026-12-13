#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
node build.cjs reel.html --record
node studio/capture.cjs cut1 28841 1
node studio/capture.cjs cut2 50227 2
for cut in cut1 cut2; do
 node studio/music.cjs $cut
done
mkdir -p frames
node - <<'JS'
const fs=require('node:fs')
let idx=0
for(let d of ['cut1','cut2']){
 for(let f of fs.readdirSync(d).filter(x=>x.endsWith('.jpg')).sort()){
 let name='frames/'+String(idx++).padStart(4,'0')+'.jpg'
 if(!fs.existsSync(name))fs.linkSync(d+'/'+f,name)
 }
}
console.log(idx+' frames')
JS
cat cut1/mix.raw cut2/mix.raw > soundtrack.raw
dur=$(node -p "require('fs').statSync('soundtrack.raw').size/384000-0.325")
file='WildRing.mp4'
ffmpeg -y -hide_banner -loglevel error -framerate 60 -i frames/%04d.jpg -f f32le -ar 48000 -ac 2 -i soundtrack.raw -vf "scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setsar=1,fade=t=out:st=$dur:d=0.318" -af 'volume=-1.45dB' -c:v libx264 -preset fast -profile:v high -crf 17 -g 120 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 224k -ar 48000 -metadata title='动物拳击 · WILD RING' -movflags +faststart "$file"
ffprobe -v error -show_entries stream=codec_name,duration,nb_frames,width,height,avg_frame_rate -of compact "$file"
