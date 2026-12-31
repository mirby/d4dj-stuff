<#
First brings the assets repo (miyu-data) up to date with GitHub, so updates someone
else already pushed aren't repeated (see miyu-bot DEPLOY.md, "Publishing").
Then checks each server for a new asset version and, if there is one, runs the asset
updater, commits <server>\ and docs\ to the assets repo and pushes it, then copies new event
art into d4dj-images with tools\copy-event-art.mjs, and commits and pushes that art there.
After any commit it also runs copyToDrive.py from generateMusicList, if the G: drive exists.

  .\update-assets.ps1                 # check jp and en
  .\update-assets.ps1 -Servers jp     # one server
  .\update-assets.ps1 -NoPush         # push nothing; event art is copied but not committed
  .\update-assets.ps1 -Force          # run even if the hash is already committed
  .\update-assets.ps1 -Bucket ''      # skip the S3 uploads (card animations, docs\ sync)

Before committing, it uploads to S3 as in miyu-bot DEPLOY.md: Gradle renders and uploads new
card animations (-PcardArtBucket), then docs\ is synced to the bucket root after a dry run
confirms every upload is under music_jacket/ or ondemand/. If either upload fails, nothing is
committed, and the next run redoes that server.

Pushes are never forced. A push that failed is retried by the next run. Only commits this script
made are pushed: if a repo also has other unpushed commits, it warns and leaves the push to you.

Exit code 0 = nothing failed (updated or already current), 1 = something failed.
Logs go to logs\update-assets-<date>.log next to this script (ignored by Git).

Expects miyu-next, miyu-bot, d4dj-utils and d4dj-version-checker beside the d4dj-stuff checkout
(e.g. all in Documents); -BaseDir changes that folder. See README.md for setting up a computer.
#>
param(
    [string[]]$Servers = @('jp', 'en'),
    [switch]$NoPush,
    [switch]$Force,
    # Folder holding all the checkouts. Defaults to the one that contains d4dj-stuff.
    [string]$BaseDir = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\..')),
    [string]$RepoDir = (Join-Path $BaseDir 'miyu-next'),
    [string]$ImagesDir = (Join-Path $BaseDir 'd4dj-images'),
    [string]$MusicListDir = (Join-Path $BaseDir 'generateMusicList'),
    [string]$CheckerDir = (Join-Path $BaseDir 'd4dj-version-checker'),
    # S3 bucket for card animations (card-art/) and docs\ images. '' skips both uploads.
    [string]$Bucket = 'miyu-data',
    # JDK 17. Defaults to JAVA_HOME, then the newest JDK 17 that IntelliJ downloaded to ~\.jdks.
    [string]$JavaHome = ''
)

$ErrorActionPreference = 'Stop'
$root = $RepoDir
$assets = Join-Path $root 'assets'
$logDir = Join-Path $PSScriptRoot 'logs'
New-Item -ItemType Directory -Force $logDir | Out-Null
$log = Join-Path $logDir ("update-assets-{0:yyyy-MM-dd}.log" -f (Get-Date))

function Write-Log([string]$msg) {
    $line = "{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $msg
    Write-Host $line
    Add-Content -Path $log -Value $line -Encoding utf8
}

if (-not $JavaHome -and -not $env:JAVA_HOME) {
    $JavaHome = Get-ChildItem (Join-Path $HOME '.jdks') -Directory -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match '-17\.' -and (Test-Path (Join-Path $_.FullName 'bin\java.exe')) } |
        Sort-Object { [version]($_.Name -replace '^.*?-(\d+(\.\d+)+).*$', '$1') } |
        Select-Object -Last 1 -ExpandProperty FullName
}
if ($JavaHome) { $env:JAVA_HOME = $JavaHome }

# Song names and arrows in the Python scripts' output: make Python write UTF-8 and read it back as UTF-8.
$env:PYTHONUTF8 = '1'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

# Tools the updater calls must be on PATH (Task Scheduler may not have the user's PATH).
# Also picks up tools installed since this terminal opened (e.g. uv and FFmpeg via winget).
$pathDirs = @((Join-Path $BaseDir 'vgmstream'), (Join-Path $BaseDir 'pngquant'), 'C:\nvm4w\nodejs') +
    ([Environment]::GetEnvironmentVariable('PATH', 'User') -split ';') +
    ([Environment]::GetEnvironmentVariable('PATH', 'Machine') -split ';')
foreach ($dir in $pathDirs) {
    if ($dir -and ($env:PATH -split ';') -notcontains $dir) { $env:PATH = "$env:PATH;$dir" }
}

# Check the setup up front, so a computer that's missing something fails before changing anything.
$problems = @()
$tools = @('git', 'vgmstream-cli', 'pngquant')
if ($Bucket) { $tools += 'uv', 'ffmpeg', 'aws' }  # only needed for the S3 uploads
if (-not $env:JAVA_HOME) { $tools += 'java' }
foreach ($tool in $tools) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { $problems += "$tool is not on PATH" }
}
$needed = @((Join-Path $root 'gradlew.bat'), (Join-Path $assets '.git'), (Join-Path $CheckerDir 'd4dj-version-checker.exe'))
if ($Bucket) { $needed += (Join-Path $root '..\miyu-bot\publish_card_art.py'), (Join-Path $root '..\d4dj-utils\pyproject.toml') }
# Without its config file the checker creates a new game account, so never run it without one.
foreach ($server in $Servers) { $needed += (Join-Path $CheckerDir "config_$server.msgpack") }
foreach ($path in $needed) {
    if (-not (Test-Path -LiteralPath $path)) { $problems += "$path not found" }
}
if ($problems) {
    foreach ($problem in $problems) { Write-Log "FAILED setup check: $problem" }
    Write-Log "See README.md next to this script. -Bucket '' skips the S3 uploads and what they need."
    exit 1
}

function Get-LatestHash([string]$server) {
    # Only the "Version Hash" line is used; the checker's other output (login token etc.) is never logged.
    Push-Location $CheckerDir
    try { $out = & .\d4dj-version-checker.exe $server 2>&1 | ForEach-Object { "$_" } }
    finally { Pop-Location }
    if ($LASTEXITCODE -ne 0) { throw "version checker exited with $LASTEXITCODE" }
    $m = $out | Select-String -Pattern 'Version Hash:\s*([0-9a-f]{40})' | Select-Object -First 1
    if (-not $m) { throw "no 'Version Hash' line in version checker output" }
    $m.Matches[0].Groups[1].Value
}

# Runs git in the folder given first and returns its standard output. When this script's output is redirected
# (a pipe, a log file, Task Scheduler), Windows PowerShell turns git's stderr warnings, such as
# "LF will be replaced by CRLF", into errors that 'Stop' treats as fatal. So stderr is kept apart
# and only logged when git fails; callers check $LASTEXITCODE.
function Invoke-GitIn {
    $dir, $gitArgs = $args
    $command = $gitArgs[0]
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $all = & git.exe -C $dir @gitArgs 2>&1
        $code = $LASTEXITCODE
    } finally { $ErrorActionPreference = $prevEap }
    if ($code -ne 0) {
        $all | Where-Object { $_ -is [System.Management.Automation.ErrorRecord] } |
            ForEach-Object { Write-Log "git $($command): $_" }
    }
    $all | Where-Object { $_ -isnot [System.Management.Automation.ErrorRecord] } | ForEach-Object { "$_" }
    $global:LASTEXITCODE = $code
}
function Invoke-Git { Invoke-GitIn $assets @args }

# Titles of the commits this script makes in each repo.
$assetsTitle = '^[0-9a-f]{40} (jp|en)$'
$artTitle = '^new (jp|en) event art: '

# Pushes unpushed commits, but only if this script made all of them ($title matches), so that
# work committed by hand isn't published without being asked for.
function Push-Repo([string]$name, [string]$dir, [string]$branch, [string]$title) {
    $titles = @(Invoke-GitIn $dir log --format=%s "origin/$branch..HEAD")
    if ($LASTEXITCODE -ne 0) { throw "couldn't list unpushed commits in $name" }
    if ($titles.Count -eq 0) { return }
    $others = @($titles | Where-Object { $_ -notmatch $title })
    if ($others) {
        $script:warnings++
        Write-Log "WARNING: $name not pushed: it has unpushed commits this script didn't make, e.g. '$($others[0])'. Push it by hand."
        return
    }
    Invoke-GitIn $dir push --quiet origin "HEAD:$branch"
    if ($LASTEXITCODE -ne 0) { throw "git push of $name failed; the next run retries it" }
    Write-Log "Pushed $($titles.Count) commit(s) to $name."
}

# Brings d4dj-images up to date with GitHub. Git refuses the pull if it would overwrite local edits.
function Sync-Images {
    $branch = Invoke-GitIn $ImagesDir branch --show-current
    if ($branch -ne 'main') { throw "d4dj-images is on '$branch', not main" }
    Invoke-GitIn $ImagesDir fetch --quiet origin main
    if ($LASTEXITCODE -ne 0) { throw "git fetch in d4dj-images failed" }
    $behind = [int](Invoke-GitIn $ImagesDir rev-list --count HEAD..origin/main)
    if ($behind -eq 0) { return }
    Invoke-GitIn $ImagesDir pull --quiet --ff-only origin main
    if ($LASTEXITCODE -ne 0) { throw "d4dj-images is $behind commits behind origin and can't be fast-forwarded; sort it out by hand" }
    Write-Log "Pulled $behind new commits into d4dj-images."
}

# Copies new event art into d4dj-images, then commits and pushes only that art; anything else
# changed or staged there is left alone.
function Publish-EventArt([string]$server) {
    if (-not $NoPush) { Sync-Images }
    $code = Invoke-Logged "[$server] copy-event-art: " $ImagesDir {
        & node tools\copy-event-art.mjs --server $server --source $assets
    }
    if ($code -ne 0) { throw "copy-event-art exited with $code" }
    if ($NoPush) { return }

    $art = @(Invoke-GitIn $ImagesDir status --porcelain --untracked-files=all '--' "events/$server" | ForEach-Object {
        if ($_ -match "^(?:\?\?|[AM ][M ]) (events/$server/(\d+)/(?:banner_event\.png|title_logo\.png|background\.jpg))$") {
            [pscustomobject]@{ Path = $Matches[1]; Id = [int]$Matches[2] }
        }
    })
    if ($LASTEXITCODE -ne 0) { throw "git status in d4dj-images failed" }
    if ($art) {
        $paths = @($art.Path)
        $ids = ($art.Id | Sort-Object -Unique) -join ', '
        Invoke-GitIn $ImagesDir add '--' @paths
        if ($LASTEXITCODE -ne 0) { throw "git add in d4dj-images failed" }
        Invoke-GitIn $ImagesDir commit --quiet -m "new $server event art: $ids" '--' @paths
        if ($LASTEXITCODE -ne 0) { throw "git commit in d4dj-images failed" }
        Write-Log "[$server] committed $($paths.Count) event art files to d4dj-images (events $ids)."
    }
    Push-Repo 'd4dj-images' $ImagesDir 'main' $artTitle
}

# Brings assets (miyu-data) up to date with GitHub before checking hashes, so an update someone
# else already pushed isn't repeated. Follows miyu-bot DEPLOY.md: pull only into a clean checkout;
# a dirty checkout that isn't behind is an interrupted update, which is resumed without pulling.
function Sync-Assets {
    $branch = Invoke-Git branch --show-current
    if ($branch -ne 'master') { throw "assets is on '$branch', not master" }

    # Leftover temp files from an interrupted updater run (DEPLOY.md: remove only these).
    $leftovers = Get-ChildItem -LiteralPath $assets -Force -File -Filter '.update-*'
    if ($leftovers) {
        $leftovers | Remove-Item -Force
        Write-Log "Removed $(@($leftovers).Count) leftover .update-* files from an interrupted run."
    }

    Invoke-Git fetch --quiet origin master
    if ($LASTEXITCODE -ne 0) { throw "git fetch failed" }
    $counts = (Invoke-Git rev-list --left-right --count HEAD...origin/master) -split '\s+'
    $ahead = [int]$counts[0]; $behind = [int]$counts[1]
    $dirty = Invoke-Git status --porcelain --untracked-files=all

    if ($ahead -gt 0 -and $behind -gt 0) {
        throw "assets has $ahead unpushed commits and is $behind behind origin; rebase by hand (see DEPLOY.md)"
    }
    if ($behind -gt 0) {
        if ($dirty) { throw "assets is $behind commits behind origin but has uncommitted changes; can't pull" }
        Invoke-Git pull --quiet --ff-only origin master
        if ($LASTEXITCODE -ne 0) { throw "git pull failed" }
        Write-Log "Pulled $behind new commits into assets."
    } elseif ($dirty) {
        Write-Log "assets has uncommitted changes; resuming without pulling."
    }
    if ($ahead -gt 0) { Write-Log "assets has $ahead unpushed commits." }
}

# Syncs docs\ to the bucket root (DEPLOY.md "Static exports"): a dry run first, and only if every
# upload is under music_jacket/ or ondemand/. Never --delete: the bucket also holds videos and old charts.
function Sync-Docs([string]$server) {
    $docs = Join-Path $assets 'docs'
    $syncArgs = @('s3', 'sync', $docs, "s3://$Bucket/", '--size-only', '--no-follow-symlinks', '--no-progress', '--no-cli-pager')

    $code = Invoke-Logged "[$server] s3 preview: " $assets { & aws @syncArgs --dryrun } '^\(dryrun\) upload:'
    if ($code -ne 0) { throw "aws s3 sync --dryrun exited with $code" }
    $keys = @($script:LastOutput | ForEach-Object { if ($_ -match '^\(dryrun\) upload: .+ to s3://[^/]+/(.+)$') { $Matches[1] } })
    if ($keys.Count -eq 0) {
        Write-Log "[$server] docs\ already in sync with s3://$Bucket/."
        return
    }
    $unexpected = @($keys | Where-Object { $_ -notmatch '^(music_jacket|ondemand)/' })
    if ($unexpected) {
        throw "docs\ sync would upload $($unexpected.Count) unexpected files, e.g. $(($unexpected | Select-Object -First 5) -join ', '); not syncing"
    }

    $code = Invoke-Logged "[$server] s3 sync: " $assets { & aws @syncArgs } '^upload:'
    if ($code -ne 0) { throw "aws s3 sync exited with $code" }
    Write-Log "[$server] uploaded $($keys.Count) docs\ files to s3://$Bucket/."
}

function Get-CommittedHash([string]$server) {
    # Commits in the assets repo are titled "<hash> <server>".
    $subjects = Invoke-Git log --format=%s -n 200
    foreach ($s in $subjects) {
        if ($s -match "^([0-9a-f]{40}) $server$") { return $Matches[1] }
    }
    $null
}

# Runs a program from $workDir and logs each line of its output with $prefix; returns its exit code.
# Programs here log to stderr, which Windows PowerShell turns into error records that 'Stop' would
# treat as fatal, so this relaxes it and judges success by exit code instead.
# Lines matching $quiet are counted instead of logged.
function Invoke-Logged([string]$prefix, [string]$workDir, [scriptblock]$command, [string]$quiet) {
    Push-Location $workDir
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $hidden = 0
        $script:LastOutput = [System.Collections.Generic.List[string]]::new()
        & $command 2>&1 | ForEach-Object {
            $script:LastOutput.Add("$_")
            if ($quiet -and "$_" -match $quiet) { $hidden++ } else { Write-Log "$prefix$_" }
        }
        $code = $LASTEXITCODE
        if ($hidden) { Write-Log "$prefix($hidden lines like '$quiet' not shown)" }
        $code
    } finally {
        $ErrorActionPreference = $prevEap
        Pop-Location
    }
}

# Only one run at a time (e.g. a scheduled run and a manual one), since runs share assets\.
$mutex = New-Object System.Threading.Mutex($false, 'Local\miyu-update-assets')
if (-not $mutex.WaitOne(0)) {
    Write-Log "Another update-assets run is in progress; exiting."
    exit 0
}

$failed = $false
$warnings = 0
try { Sync-Assets } catch {
    Write-Log "FAILED to sync assets with GitHub: $_"
    exit 1
}

# Event art is optional: skipped on computers without the d4dj-images checkout or Node.
$artSkipped = $null
if (-not (Test-Path (Join-Path $ImagesDir 'tools\copy-event-art.mjs'))) {
    $artSkipped = "$ImagesDir\tools\copy-event-art.mjs not found"
} elseif (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    $artSkipped = 'node not found'
}

# Retry pushes that an earlier run couldn't finish.
if (-not $NoPush) {
    try { Push-Repo 'assets' $assets 'master' $assetsTitle } catch {
        $failed = $true
        Write-Log "FAILED: $_"
    }
    if (-not $artSkipped) {
        try { Sync-Images; Push-Repo 'd4dj-images' $ImagesDir 'main' $artTitle } catch {
            $failed = $true
            Write-Log "FAILED: $_"
        }
    }
}

$committed = @()
foreach ($server in $Servers) {
    try {
        $latest = Get-LatestHash $server
        $current = Get-CommittedHash $server
        if ($latest -eq $current -and -not $Force) {
            Write-Log "[$server] up to date ($latest)."
            continue
        }
        Write-Log "[$server] new version $latest (last committed: $current). Running updater."

        $gradleArgs = @('--quiet', 'updateAssets', "--args=$latest $server")
        if ($Bucket) { $gradleArgs += "-PcardArtBucket=$Bucket" }  # also renders and uploads card animations
        $code = Invoke-Logged "[$server] " $root { & .\gradlew.bat @gradleArgs }
        $completed = $script:LastOutput -match 'Asset update complete\.'
        $skippedStamps = @($script:LastOutput -match 'Skipped stamp audio').Count
        if ($skippedStamps) {
            $warnings++
            Write-Log "[$server] WARNING: $skippedStamps stamp audio files were skipped; check vgmstream-cli and assets\$server\plain\voice\stamp."
        }
        if ($code -ne 0) {
            if ($completed) {
                throw "updateAssets exited with $code after the asset update completed, so a later Gradle step (such as card-art publishing) failed; see $log. Nothing committed; the next run redoes the update and commits it."
            }
            throw "updater exited with $code; see $log. Nothing committed."
        }

        if ($Bucket) { Sync-Docs $server }

        # Stage only this server's folder and docs\, as in DEPLOY.md.
        Invoke-Git add -- $server docs
        if ($LASTEXITCODE -ne 0) { throw "git add failed" }
        $other = Invoke-Git status --porcelain --untracked-files=all | Where-Object { $_ -notmatch '^[MADRC] ' }
        if ($other) {
            $warnings++
            Write-Log "[$server] WARNING: $(@($other).Count) changes outside $server\ and docs\ were left uncommitted, e.g. $((@($other) | Select-Object -First 3) -join '; ')"
        }
        Invoke-Git diff --cached --quiet
        if ($LASTEXITCODE -eq 0) {
            Write-Log "[$server] updater made no changes; nothing to commit."
            continue
        }
        Invoke-Git commit --quiet -m "$latest $server"
        if ($LASTEXITCODE -ne 0) { throw "git commit failed" }
        Write-Log "[$server] committed '$latest $server'."
        $committed += $server

        # A failed push doesn't stop the event art, which only needs the local files.
        if (-not $NoPush) {
            try { Push-Repo 'assets' $assets 'master' $assetsTitle } catch {
                $failed = $true
                Write-Log "[$server] FAILED: $_"
            }
        }

        if ($artSkipped) { Write-Log "[$server] $artSkipped; skipping event art." }
        else { Publish-EventArt $server }
    } catch {
        $failed = $true
        Write-Log "[$server] FAILED: $_"
    }
}

# Copy new stamps, charts, decorations and chibis to Google Drive. It covers jp and en,
# so it runs once, and only after a commit. Skipped (not failed) without the G: drive.
if ($committed.Count -gt 0) {
    if (-not (Test-Path 'G:\')) {
        Write-Log "G: drive not found; skipping copyToDrive."
    } elseif (-not (Test-Path (Join-Path $MusicListDir 'copyToDrive.py'))) {
        Write-Log "$MusicListDir\copyToDrive.py not found; skipping copyToDrive."
    } else {
        try {
            $code = Invoke-Logged "copyToDrive: " $MusicListDir { & python copyToDrive.py }
            if ($code -ne 0) { throw "exited with $code" }
        } catch {
            $failed = $true
            Write-Log "copyToDrive FAILED: $_"
        }
    }
}
if ($warnings) { Write-Log "Finished with $warnings warning(s); see above." }
exit ([int]$failed)
