# Birthday notifications

`notify-birthdays.js` posts tomorrow's (JST) birthdays from `birthday.js` to a Discord webhook.
It runs every day at **12:00 JST (03:00 UTC)**, exactly 12 hours before the birthday starts,
from a cron job on the d4dj-server VM. For example, a December 16 birthday is announced at
12:00 JST on December 15 (22:00 EST on December 14).

The GitHub workflow (`.github/workflows/birthday-notify.yml`) no longer runs on a schedule:
GitHub starts scheduled workflows late, sometimes by hours. Running it by hand from the
Actions tab still works, for testing or to resend.

## One-time setup on the VM

SSH in, then:

```sh
# 1. The VM's clock must be in UTC for the 03:00 cron time to mean 12:00 JST.
timedatectl | grep "Time zone"      # should say UTC (Etc/UTC)

# 2. Get this repo and the Node image.
git clone https://github.com/mirby/d4dj-stuff.git ~/d4dj-stuff
docker pull node:24-alpine

# 3. Save the Discord webhook (same value as the GitHub secret DISCORD_WEBHOOK_URL).
#    Prefixed with a space so it stays out of the shell history.
 echo 'DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...' > ~/.birthday-notify.env
chmod 600 ~/.birthday-notify.env

# 4. Try it without sending anything: should print "No birthdays on ..." or tomorrow's message.
docker run --rm -e DRY_RUN=1 -v ~/d4dj-stuff/tools:/tools:ro node:24-alpine node /tools/notify-birthdays.js

# 5. Add the daily job.
(crontab -l 2>/dev/null; echo '0 3 * * * cd $HOME/d4dj-stuff && git pull -q --ff-only; docker run --rm --env-file $HOME/.birthday-notify.env -v $HOME/d4dj-stuff/tools:/tools:ro node:24-alpine node /tools/notify-birthdays.js >> $HOME/birthday-notify.log 2>&1') | crontab -
crontab -l                          # check it is there once
```

The job pulls this repo first, so birthdays added to `birthday.js` and pushed are picked up
the next day without touching the VM.

## Checking on it

```sh
tail ~/birthday-notify.log          # one line per day: "No birthdays on ..." or "Sent N birthday(s)."
```

To test a specific date without sending: add `-e TEST_DATE=2026-12-16` next to `-e DRY_RUN=1`
in step 4.
