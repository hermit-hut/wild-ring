#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
node build.cjs reel.html --record
node studio/showcase.cjs highlights
node studio/music.cjs highlights --showcase
dur=$(node -p "require('fs').statSync('highlights/mix.raw').size/384000-0.325")
file='WildRing-Showcase.mp4'
ffmpeg -y -hide_banner -loglevel error -framerate 60 -i highlights/%04d.jpg -f f32le -ar 48000 -ac 2 -i highlights/mix.raw -vf "scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setsar=1,fade=t=out:st=$dur:d=0.318" -af 'volume=-1.45dB' -c:v libx264 -preset veryfast -profile:v high -crf 18 -g 120 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 224k -ar 48000 -metadata title='动物拳击 · 螺旋拳与终极技' -movflags +faststart "$file"
ffprobe -v error -show_entries stream=codec_name,duration,nb_frames,width,height,avg_frame_rate -of compact "$file"
