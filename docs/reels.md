# Reels

A Reels goes through five stages. The app does the automatic ones in the background, and the team does the rest in **Reels → Abrir**.

| Stage | Who | What happens |
|---|---|---|
| 1. Script | AI | Claude writes the lines with timecodes when the post is generated. |
| 2. Video without audio | App | When the post is approved, the app renders one 9:16 frame per line on the account's colors and joins them into a silent video. |
| 3. Audio | Team or ElevenLabs | Generate the narration with ElevenLabs in the account's voice, or upload a narration you recorded while watching the silent video. Background music is optional. |
| 4. Synced captions | Team | Check when each line appears while listening to the narration, then click **Salvar e gerar o vídeo final**. With ElevenLabs, the times already follow the voice. |
| 5. Final video | App | The app renders the video again with the adjusted timing and mixes the narration with the music, played quietly underneath. |

## Automatic production

With ElevenLabs set up in **Integrações** and a voice chosen for the account, a Reels needs no clicks after approval:

1. Approving renders the video without audio.
2. The narration is generated in the account's voice.
3. The captions are timed from the voice, so that stage is marked done.
4. The final video is rendered.

The team can still open the Reels at any time, adjust the captions or upload another narration, and render again.

Without ElevenLabs, the audio stage waits for someone to upload the narration and confirm the captions. A narration uploaded by hand always waits for that check, because its timing is not known.

The post page and the queue say where each Reels is in production, with a link to it.

At its scheduled time the final video is published as a Reels. If it is not ready yet, publishing waits, and the post says so. The app tries again every 10 minutes, within the 24-hour limit for late posts.

## Narration with ElevenLabs

When ElevenLabs is set up in **Integrações** and the account has a voice, the audio stage shows **Gerar narração com a ElevenLabs**.

- **What is read:** the script lines, in order, with a short pause between them.
- **How it is timed:** the app asks for speech *with timestamps* (`/v1/text-to-speech/{voice_id}/with-timestamps`). Each line of on-screen text starts exactly when the voice starts saying it, so the captions come already synced. The team only checks them and renders the final video.
- **Format:** the narration is saved as MP3 (44.1 kHz, 128 kbps), like an uploaded file. Uploading your own narration later replaces it, and the timing restarts from the script.

**Models:** chosen in **Integrações → ElevenLabs**.

| Model | When to use it |
|---|---|
| `eleven_multilingual_v2` (default) | Stable, natural Portuguese. |
| `eleven_v4` | The most expressive. |
| `eleven_flash_v2_5` | Half the price per character. The app turns on text normalization so numbers are read correctly. |

**Voices:** each account picks its own voice from the voices the API key can use, which are ElevenLabs' premade voices and the account's own. There is a preview to listen to before saving.

**Costs:** ElevenLabs bills per character. A 30-second Reels is about 400 to 600 characters. The **Integrações** page shows the characters used in the current period.

**Errors:**
- A rejected key or an exhausted quota shows on the Reels, with what to do.
- Rate limits and network errors are retried automatically.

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
