"""Encode the preview at its native 24 fps and check audio and video streams."""
import shutil,subprocess,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
ffmpeg=shutil.which('ffmpeg') or next((root/'work/encode/imageio_ffmpeg/binaries').glob('ffmpeg*.exe'),None)
if not ffmpeg:
 import imageio_ffmpeg
 ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
frames=root/'work/frames'
dest=root/'Lucent_Bay.mp4'
for frame in range(1,241):
 f=frames/('f_%04d.png'%frame)
 assert f.is_file() and f.stat().st_size>20000,f
args=['-hide_banner','-loglevel','warning','-nostdin','-n','-framerate','24','-start_number','1','-i',str(frames/'f_%04d.png'),'-i',str(root/'renders/Surf.wav'),
      '-map','0:v:0','-map','1:a:0','-c:v','libx264','-preset','medium','-crf','15','-pix_fmt','yuv420p',
      '-vf','scale=out_color_matrix=bt709','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
      '-c:a','aac','-b:a','224k','-movflags','+faststart','-metadata','title=Lucent Bay  |  琉光湾',str(dest)]
subprocess.run([ffmpeg]+args,check=True)
subprocess.run([ffmpeg,'-hide_banner','-nostdin','-i',dest,'-v','info','-f','null','-'],check=True)

