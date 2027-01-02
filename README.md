<p align="center"><img src="docs/banner.svg" alt="CekSize+. See what fills your disk." width="100%"></p>

CekSize+ scans a disk or folder in seconds and draws where the space went. Right-click any folder, look at the picture, and clean up from the same window. It runs on Windows, macOS and Ubuntu, in English and Spanish, and never sends anything anywhere.

<p align="center"><img src="docs/demo.webp" alt="Moving between the tree, map, rings and bubbles diagrams, and opening a folder" width="100%"></p>

## Six ways to look at a disk

| Diagram | Good for |
| --- | --- |
| **Tree** | The overview. Your folder is the trunk, the heaviest folders are its branches, and the roots are the kinds of file that feed it. |
| **Pie** | Seeing at once what takes the biggest share of a folder. |
| **Map** | Spotting single huge files. Every rectangle is a file or folder, drawn to scale. |
| **Rings** | Following a heavy folder inwards, level by level. |
| **Bubbles** | Comparing folders at a glance. |
| **Layers** | Seeing how deep the weight sits. |

Colour them by file type or by age. Double-click a folder to go in and press Backspace to go back up: the diagram moves with you. The star next to the diagram names picks the one every folder opens with.

## What it does

- **Lists** folders by size, the largest files, file types, age, duplicates and empty folders.
- **Analyzes the disk.** *Analyze* gives it a score, says what to do first, and shows its file types, their age, what weighs the most, and how it has filled up since the last time.
- **Cleans up.** *Optimize* shows what could go: caches, leftovers of projects, the trash, installers, old downloads, old backups and big files untouched for a year. What is made again by itself is kept apart from what you should look at first, and nothing goes without asking.
- **Finds duplicates** by comparing content, not names. Hard links are recognised, because deleting one frees nothing.
- **Looks inside the trash.** What it holds on every disk, where each thing was, when it was thrown away and what it weighs. Restore or erase only what you choose. On macOS it needs Full Disk Access, and things are put back from Finder.
- **Deletes with care.** Files go to the trash unless you ask otherwise, totals update at once, and system folders are refused.
- **Searches** with `*.mp4`, `>500mb`, `<2gb`, `IMG*.jpg`, `"exact words"`, plain words with or without accents, or any mix of them. Enter goes to the first result.
- **Keeps a secret vault.** Folders you put in it disappear from Explorer, Finder or Files, from Windows Search and from CekSize+ until you open it, with a password if you want one.
- **Takes you to any folder.** Click *Go to a folder*, or press Ctrl+G, and write or paste its path, or only its name. Empty folders and folders made after the scan are found too. The search box takes paths as well.
- **Previews** images, video, audio and text with the space bar.
- **Exports** to CSV, or saves the diagram as a PNG.
- **Shows size and size on disk**, so compressed and cloud-only files make sense.

<p align="center">
<img src="docs/map.png" alt="The map diagram" width="49%"> <img src="docs/rings.png" alt="The rings diagram" width="49%">
<img src="docs/pie.png" alt="The pie diagram" width="49%"> <img src="docs/bubbles.png" alt="The bubbles diagram" width="49%">
</p>

## Install

Download the installer from [Releases](https://github.com/betray32/ceksize-plus-32/releases).

**Windows.** Run `CekSizePlus-…-win-x64.exe`. It adds *Scan with CekSize+* to the right-click menu of folders and drives. On Windows 11 it may be under *Show more options*. The app is not code signed, so SmartScreen can warn you the first time.

**macOS.** Open the `.dmg` (`arm64` for Apple silicon, `x64` for Intel) and drag the app to Applications. It is not notarised, so the first launch needs *System Settings › Privacy & Security › Open Anyway*. Turn on the Finder entry in the app's settings; it appears under *Quick Actions*. Without Full Disk Access it leaves out the folders macOS protects (Desktop, Documents, Downloads, what other apps keep) instead of asking for them one by one. Give it that permission once to read everything; after an update, macOS may ask you to give it again.

**Ubuntu.** Install the `.deb`:

```sh
sudo apt install ./CekSizePlus-*-linux-*.deb
```

There is also an `.AppImage` that needs no installing: make it executable and open it. The start screen also mounts and unmounts disks there. Prefer the `.deb` on Ubuntu 24.04 or later, which does not let an AppImage use Chromium's sandbox, so the app starts without that layer of protection. *Scan with CekSize+* can be added to Files, or to Dolphin on KDE, from the app's settings and appears under *Scripts*. Scans on Linux ask about files one by one, so they are slower.

## Why it is fast

Most tools ask the system about each file, one by one. CekSize+ asks for whole folders: `GetFileInformationByHandleEx` on Windows and `getattrlistbulk` on macOS return names, sizes and dates in bulk. A pool of threads shares the folders, and the tree lives in flat typed arrays instead of millions of objects.

| `C:\Program Files`, 75,488 files, warm cache | Time |
| --- | --- |
| CekSize+ | 0.25 s |
| Same thread pool, asking per file | 0.60 s |
| One thread, asking per file | 1.92 s |

Measured on one 16-thread Windows 11 PC. Try yours with `npm run bench -- "C:\some\folder"`.

## Keyboard

| Key | Action |
| --- | --- |
| Arrows, Enter | Move, expand, go in |
| Backspace or Alt+Up, Alt+Home | Up one folder, back to the start |
| Ctrl+L | Change disk |
| Ctrl+G | Go to a folder by its path or its name |
| Alt+Left, Alt+Right, or the side buttons of the mouse | Back and forward between folders |
| 1 to 6, Ctrl+1 to 6 | Change the diagram, change the list |
| Ctrl+D | Always open with this diagram |
| Ctrl+I | Analyze the folder on screen |
| Ctrl+E | Optimize: what could go from the folder on screen |
| Ctrl+T | The trash of every disk |
| Space, Ctrl+Enter | Preview, show in folder |
| Ctrl+A, Ctrl+C | Select all, copy path |
| Delete, Shift+Delete | Move to trash, delete permanently |
| Ctrl+F, Ctrl+O, Ctrl+N | Search, choose a folder, new window |
| Ctrl+B, Ctrl+Shift+B | Secret vault, hide everything in it |
| Ctrl+, | Settings |
| F5, Esc | Scan again, stop |
| F11 | Full screen |
| Ctrl+Shift+T | Keep the window on top |
| F1 | All the shortcuts, on a keyboard |

On a Mac use Cmd instead of Ctrl.

## Build it

```sh
npm install
npm start          # or: npm start -- "path/to/folder"
npm test
npm run dist       # installers for the system you are on, in dist/
```

Built with Electron. `src/engine` scans and measures, `src/main` handles windows and system integration, and `src/ui` draws.

## New folders

The folder with a plus, above the list, makes a folder where you are. Right-click a folder to make one inside it, or press Ctrl+Shift+N. It shows up at once, without scanning again.

## The secret vault

Right-click a folder and choose *Put in the secret vault*. It asks first. The chest at the top opens the vault, where you can open, scan or take out each folder. With folders on more than one disk there is a card for each, with its name and how much of it the vault holds; click one to see only that disk. See them as a list with the files, size, last change and state of each one, sorted as you like, or as tiles. *Show all* makes them visible for a while without taking them out, for one disk or for all. *Hide all* hides them again at once, needs no password, and also happens when CekSize+ closes.

The first time, it asks whether you want a password. Without one, anyone who opens CekSize+ can go in. You can add, change or remove it at any time, and the folders stay hidden all the same.

**It hides folders, it does not encrypt them.** It keeps them out of sight on a shared computer. Someone who knows the exact path, or uses other tools, can still reach them. For real protection use an encrypted vault such as [Cryptomator](https://cryptomator.org) or [VeraCrypt](https://veracrypt.fr).

Uninstalling the app keeps the vault's list, so installing it again brings everything back. If the list is lost, as after formatting the computer, *Find lost hidden folders* in the settings looks on every disk for the folders that are still hidden. A new vault offers to do it, and before deleting a folder CekSize+ tells you about hidden folders inside, and can delete the rest and leave them where they are.

Nothing inside the folders is changed or moved. You can also show a folder yourself:

```sh
attrib -h -s "C:\path\to\folder"        # Windows
chflags nohidden /path/to/folder        # macOS
```

On Ubuntu, delete the folder's name from the file called `.hidden` next to it.

On macOS the vault has two ways of hiding, and you can change between them at any time, also for the folders already in it:

| | Finder only | Finder and Spotlight |
|---|---|---|
| Spotlight | Still finds the files inside | Does not find them |
| Name on the disk | Stays the same | Ends in `.noindex` until you take the folder out or change back |
| Other apps that use the folder | Still find it | Lose it, so do not use it for a folder where JDownloader or qBittorrent is downloading |

A folder that macOS does not let rename, such as Documents, is hidden from Finder only.

On Ubuntu the vault lists the folder's name in that `.hidden` file, so nothing is renamed, but Ctrl+H in Files shows it, and so do the terminal and programs that ignore the file.

## Good to know

- A file with several names (hard links) is counted once, under the name closest to the top. The others are shown as links and add nothing. If you scan only one of the folders that hold them, the names outside it are not known.
- Links and junctions are listed but not followed.

## License

[MIT](LICENSE). Bundled: [Mona Sans](https://github.com/github/mona-sans) (OFL 1.1), [koffi](https://koffi.dev) (MIT), [d3-hierarchy](https://github.com/d3/d3-hierarchy) (ISC).
