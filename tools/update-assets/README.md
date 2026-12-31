# update-assets

Checks for new JP and EN asset versions, runs the miyu-next updater, uploads new
images and card animations to S3, then commits and pushes the result to the assets
repo. New event art is also committed and pushed to `d4dj-images`.
Windows only. The comment at the top of `update-assets.ps1` lists every option.

```powershell
.\update-assets.ps1
```

## Setting up a computer

1. Put these in the same folder as `d4dj-stuff` (or pass `-BaseDir`):

   | Folder | Needed for |
   | --- | --- |
   | `miyu-next`, with the data repo cloned into `miyu-next\assets` | everything |
   | `d4dj-version-checker` | finding the current version |
   | `miyu-bot` and `d4dj-utils` | card animations |
   | `d4dj-images` | event art (optional) |
   | `generateMusicList` | Google Drive copy (optional, also needs `G:`) |

2. Copy the whole `d4dj-version-checker` folder from a working computer, including
   `config_jp.msgpack` and `config_en.msgpack`. They hold game account logins, so
   copy them privately and never commit them. The script won't start without them,
   because the checker would create new accounts.
3. Install JDK 17, Git, `vgmstream-cli`, `pngquant`, `uv`, FFmpeg and AWS CLI v2.
   `vgmstream` and `pngquant` folders beside `d4dj-stuff` are found automatically.
   Node is only needed for event art, and Python for the Google Drive copy.
4. Sign in to GitHub over SSH, and set up AWS credentials that can write to the bucket.

`-Bucket ''` skips the S3 uploads, so `miyu-bot`, `d4dj-utils`, `uv`, FFmpeg and AWS
aren't needed.

The first run on a new computer is slow: it downloads the audio and video files that
Git ignores.

## Using more than one computer

The script pulls first and pushes when done, so either computer can run it. If you use
`-NoPush` or a push fails, push before switching computers (or run the script again).
Otherwise the other computer repeats the same update, and the two copies need a manual
rebase.
