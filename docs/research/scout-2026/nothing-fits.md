# When nothing fits

SCOUT-WEAK-001, 2026-12-25. Requests used to choose how Scout tells that it found nothing, and what the rule did with them. They were sent to the live `GET /api/search/scout`, before the change; the rule was then applied to its answers, from the reason written for each of the first three repositories.

**The rule.** The answer is weak when none of the first three repositories shows more than half of the words asked for. A word in the name, a topic or the description counts whole; one that is only in the README counts half.

| Set | Needs that nothing should meet, called weak | Real needs, called weak |
|---|---|---|
| First, 10 and 10, looked at while the rule was made | 9 of 10 | 0 of 10 |
| Second, 14 and 30 | 12 of 14 | 0 of 30 |
| Third, 10 and 10, with features ("with face recognition") | 9 of 10 | 0 of 10 |
| Together | **30 of 34** | **0 of 40** |

Before, Scout called none of the 74 weak.

**How far to trust it.** The rule written down before the second set gave a README nothing. It caught 13 of 14 there and doubted 1 of 30 real needs. A contract case then showed that it doubts a right answer whose features are named only in its README, so a README mention became half; the third set was made after that. The sets are small, and one agent wrote the requests and the expected projects. The chat was not measured: there a model may suggest other words, and a repository that carries those is not doubted.

**What it does not see.** For 10 real needs of the second and third sets, none of the expected projects was shown. The rule noticed none of them, because the repositories shown do use the words.

"Expected" is any of the projects named; a real need may have other good answers.

## First set

Real needs:

- self-hosted photo backup
- block ads on my whole network
- terminal file manager
- open source invoice generator for freelancers
- kanban board self-hosted
- markdown editor for React
- command line password manager
- recipe manager app
- screen recorder for Linux
- pdf parser for Python

Nothing should meet these:

- lightweight mobile OS in Swift
- quantum teapot simulator
- app that translates cat meows to Morse code
- spreadsheet editor for the Commodore 64 with cloud sync
- tax calculator for Mars colonists
- firewall for smart toasters
- knitting pattern compiler in Haskell
- horoscope generator for kubernetes clusters
- chess engine for blind dolphins
- COBOL debugger for Apple Watch

## Second set

Real needs:

- share files between my phone and laptop over wifi (localsend/localsend, schollz/croc, SnapDrop/snapdrop, schlagmichdoch/PairDrop)
- get notified when a website goes down (louislam/uptime-kuma, TwiN/gatus, dgtlmoon/changedetection.io)
- run large language models on my own computer (ollama/ollama, ggml-org/llama.cpp, mudler/LocalAI, nomic-ai/gpt4all)
- edit videos from the command line (FFmpeg/FFmpeg, WyattBlue/auto-editor, mifi/editly, Zulko/moviepy)
- draw diagrams with text (mermaid-js/mermaid, terrastruct/d2, plantuml/plantuml)
- whiteboard to sketch ideas with others (excalidraw/excalidraw, tldraw/tldraw)
- keep my dotfiles in sync across machines (twpayne/chezmoi, yadm-dev/yadm, anishathalye/dotbot)
- download videos from youtube (yt-dlp/yt-dlp, ytdl-org/youtube-dl)
- automate tasks between web services without code (n8n-io/n8n, activepieces/activepieces, huginn/huginn, automatisch/automatisch)
- test http apis from the terminal (httpie/cli, Orange-OpenSource/hurl, usebruno/bruno)
- read rss feeds on my own server (FreshRSS/FreshRSS, miniflux/v2, tt-rss/tt-rss)
- track my personal expenses (actualbudget/actual, firefly-iii/firefly-iii, maybe-finance/maybe)
- stream my movie collection to the tv (jellyfin/jellyfin, xbmc/xbmc, Stremio/stremio-web)
- remote desktop software I can host myself (rustdesk/rustdesk, apache/guacamole-server)
- turn speech into text offline (openai/whisper, ggml-org/whisper.cpp, alphacep/vosk-api)
- backup files encrypted and deduplicated (restic/restic, borgbackup/borg, kopia/kopia)
- fuzzy finder for the shell (junegunn/fzf, lotabout/skim)
- validate json data in typescript (colinhacks/zod, ajv-validator/ajv, jquense/yup)
- drag and drop list for react (clauderic/dnd-kit, atlassian/react-beautiful-dnd, hello-pangea/dnd, react-dnd/react-dnd)
- schedule cron jobs in go (robfig/cron, go-co-op/gocron)
- scrape websites with python (scrapy/scrapy, unclecode/crawl4ai, D4Vinci/Scrapling)
- a fast static site generator (gohugoio/hugo, getzola/zola, withastro/astro)
- manage translations for my web app (i18next/i18next, WeblateOrg/weblate, tolgee/tolgee-platform)
- monitor docker containers in a dashboard (portainer/portainer, amir20/dozzle, louislam/dockge, google/cadvisor)
- chat server for my team (mattermost/mattermost, RocketChat/Rocket.Chat, zulip/zulip)
- generate fake data for tests (faker-js/faker, joke2k/faker, brianvoe/gofakeit)
- remove the background from images (danielgatis/rembg, ZhengPeng7/BiRefNet)
- control smart home devices from one place (home-assistant/core, openhab/openhab-core, domoticz/domoticz)
- organize pdf documents with ocr (paperless-ngx/paperless-ngx, ocrmypdf/OCRmyPDF)
- play retro console games on linux (libretro/RetroArch, mamedev/mame)

Nothing should meet these:

- wedding planner for astronauts
- blockchain based toothbrush tracker
- compiler that turns piano music into sql
- dental records app for dragons
- submarine navigation for microwave ovens
- tarot reading for postgres migrations
- bagpipe tuner written in cobol
- parking garage simulator for giraffes
- fax machine emulator for smart fridges
- volcano insurance quotes api
- beekeeping crm with vr headset support
- typewriter driver for quantum computers
- poetry generator for elevator controllers
- crossword solver for ancient sumerian

## Third set

Real needs:

- self-hosted photo backup with face recognition (immich-app/immich, photoprism/photoprism, LibrePhotos/librephotos)
- note taking app with end to end encryption (laurent22/joplin, standardnotes/app, streetwriters/notesnook, toeverything/AFFiNE)
- password manager with browser extension and passkeys (bitwarden/clients, keepassxreboot/keepassxc, dani-garcia/vaultwarden, padloc/padloc)
- web framework for go with middleware and routing (gin-gonic/gin, labstack/echo, gofiber/fiber, go-chi/chi)
- ebook reader with annotations and sync (koreader/koreader, readest/readest, johnfactotum/foliate)
- terminal emulator with gpu acceleration and tabs (kovidgoyal/kitty, alacritty/alacritty, wezterm/wezterm, ghostty-org/ghostty)
- bookmark manager with tags and full page archive (linkwarden/linkwarden, karakeep-app/karakeep, sissbruecker/linkding, go-shiori/shiori)
- music player for android with lyrics (RetroMusicPlayer/RetroMusicPlayer, OxygenCobalt/Auxio, PhilKes/NotallyX, AntennaPod/AntennaPod)
- time tracking tool with invoices and reports (kimai/kimai, solidtime-io/solidtime, anuko/timetracker)
- git client with a terminal ui and undo (jesseduffield/lazygit, jonas/tig, gitui-org/gitui)

Nothing should meet these:

- dating app for retired lighthouse keepers with fog alerts
- orm for clay tablets with cuneiform indexes
- ski lift scheduler with goat recognition
- 3d printer firmware for baking croissants
- podcast player that runs on pacemakers
- tide predictor plugin for wordpress on saturn
- stock trading bot for medieval currencies
- translator from whale songs to regex
- seismograph dashboard for trampolines
- linter for handwritten love letters
