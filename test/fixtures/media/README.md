# Synthetic browser video fixture

`synthetic-vp8.webm` contains only the FFmpeg `testsrc2` generated pattern; it is not a movie or trailer. It is 2 seconds, 96×54, 10 fps, VP8/yuv420p in a WebM container, without audio. Generated with FFmpeg 9.0.2:

```
ffmpeg -f lavfi -i 'testsrc2=size=96x54:rate=10:duration=2' -an -c:v libvpx -b:v 100k -pix_fmt yuv420p -map_metadata -1 synthetic-vp8.webm
```

The fixture is test-only and is not packaged with the extension.
