# Reels

A Reels goes through five stages. The app does the automatic ones in the background, and the team does the rest in **Reels → Abrir**.

| Stage | Who | What happens |
|---|---|---|
| 1. Script | AI | Claude writes the lines with timecodes when the post is generated. |
| 2. Video without audio | App | When the post is approved, the app renders one 9:16 frame per line on the account's colors and joins them into a silent video. |
| 3. Audio | Team | Upload the narration (required) and background music (optional). Record the narration while watching the silent video. |
| 4. Synced captions | Team | Adjust when each line appears while listening to the narration, then click **Salvar e gerar o vídeo final**. |
| 5. Final video | App | The app renders the video again with the adjusted timing and mixes the narration with the music, played quietly underneath. |

At its scheduled time the final video is published as a Reels. If it is not ready yet, publishing waits, and the post says so. The app tries again every 10 minutes, within the 24-hour limit for late posts.

## Audio files

- **Formats:** MP3, M4A, WAV, OGG or WebM.
- **Limits:** up to 50 MB and 3 minutes per file.
- **Checks:** every file is read with `ffprobe`. A file without a readable audio track is refused.
- **Storage:** files are kept under `STORAGE_DIR` (default `./storage`), never in a public folder. Players in the studio and Instagram use signed links that expire after 2 hours.
- **Who can upload:** editors can upload audio and adjust captions. Approving posts still needs an approver.

## The video

Videos follow Instagram's Reels specification:
- **Image:** MP4 with H.264 High, 1080 × 1920, 30 fps, 4:2:0, closed GOPs, and the `moov` atom at the start (`faststart`).
- **Audio:** AAC at 48 kHz, stereo, 128 kbps.

The video lasts as long as the longest of the narration and the captions, and never less than 3 seconds.

Rendering uses `ffmpeg` and `ffprobe`:
- **Docker:** the image already includes them.
- **Local development:** install them with your package manager (for example `brew install ffmpeg` or `apt install ffmpeg`).

Rendering runs one video at a time, so it does not slow the rest of the app.

## Where the code is

| Path | What it does |
|---|---|
| `src/lib/reels/cues.ts` | Timecodes, cues from the script, and fitting cues to the narration. Unit tested. |
| `src/lib/reels/pipeline.ts` | Rendering with ffmpeg, stage updates, and file records. |
| `src/lib/reels/ffmpeg.ts` | Runs `ffmpeg` and `ffprobe` with argument lists, never through a shell. |
| `src/app/accounts/[handle]/reels/[postId]/` | The production screen, the audio upload route and the actions. |
| `src/app/media/video/[token]/route.ts` | Serves signed audio and video links, with range requests. |
