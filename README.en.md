# Hossam Open with Slidev for Ops (Obsidian plugin)

![Obsidian ≥ 1.13.0](https://img.shields.io/badge/Obsidian-%E2%89%A5%201.13.0-7c3aed)
![Node.js ≥ 22.22](https://img.shields.io/badge/Node.js-%E2%89%A5%2022.22-339933)
[![Slidev themes 32](https://img.shields.io/badge/Slidev-themes%2032-2b90b6)](https://sli.dev)
[![License MIT](https://img.shields.io/badge/license-MIT-2ea44f)](LICENSE)

[한국어](README.md)

Hossam Open with Slidev for Ops shows an Obsidian note as [Slidev](https://sli.dev) slides next to the editor and exports it to HTML, PDF and Markdown. It converts Obsidian syntax such as `![[images]]`, `[[links]]` and callouts for you, and it works on a copy, so your note stays as it is. It runs in Obsidian on macOS and Windows. It needs Node.js, so it does not work on phones and tablets. This is the Obsidian plugin, separate from the VS Code extension [Hossam Open with Slidev for VSCode](https://github.com/leekh4232/hossam-open-with-slidev-for-vscode).

Website (Korean): https://hossam.kr/apps/hossam-open-with-slidev-for-ops/

Step-by-step manual with screenshots (Korean): https://hossam.kr/apps/hossam-open-with-slidev-for-ops/manual.html

![Slides next to a note](docs/preview.en.png)

## What it does

- **Preview next to the note**: Save the note and the slides update on the page you are looking at. Missing images and unsupported syntax are listed below the preview with their slide numbers.
- **Several notes at once**: Each note uses its own port (3030, 3031, 3032 …). Ports used by other programs are skipped.
- **Export to HTML, PDF and Markdown**: HTML is one file that opens without a server. A PDF can have a password.
- **32 built-in themes**: Pick one from the list and write it to the note's `theme` property, or make it the default.
- **Send feedback**: Write down what bothers you inside Obsidian and send it as a GitHub issue to this repository.
- **Cleans up after itself**: Closing the preview or quitting Obsidian stops the Slidev server. If Obsidian crashes, the server ends on its own.

## Requirements

| You need | For |
|:--|:--|
| [Node.js](https://nodejs.org) 22.22 or later | Running Slidev. The exact version depends on the Slidev you install |
| Slidev | Making the slides |
| Chrome or Edge | Exporting to PDF and Markdown. Not needed for the preview or HTML |

After installing Node.js, run this command once in a terminal. It installs Slidev, the default theme and the tool that captures the slides.

macOS:

```sh
npm install -g --ignore-scripts "@slidev/cli" "@slidev/theme-default" playwright-chromium
```

Windows (PowerShell):

```powershell
npm.cmd install -g --ignore-scripts "@slidev/cli" "@slidev/theme-default" playwright-chromium
```

- The plugin never installs or downloads anything. When something is missing, it shows the command to run. Run it yourself, then press **Look again**.
- If you get a permission error (`EACCES`, `EPERM`), put `sudo` in front of the command on macOS, or use a terminal opened as administrator on Windows.
- Node.js is looked up in this order: the path in the settings, PATH, your login shell, and common install folders (Homebrew, nvm, fnm, Volta). If it is not found, enter the path in the settings.

## Installing the plugin

The plugin needs Obsidian 1.13.0 or later.

### From the community directory

1. Open the [Hossam Open with Slidev for Ops page](https://community.obsidian.md/plugins/open-with-slidev) in the Obsidian community directory and click **Add to Obsidian**.
2. Obsidian opens the plugin page. Install the plugin, then turn it on.

### From the release files

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/leekh4232/hossam-open-with-slidev-for-ops/releases/latest).
2. Put the three files in `.obsidian/plugins/open-with-slidev/` in your vault. Create the folder if it does not exist.
3. Turn on **Hossam Open with Slidev for Ops** under **Community plugins** in the Obsidian settings.

To build it yourself, run `npm ci` and `npm run build` as shown in [Development](#development).

## Usage

1. Open a note and click the slides icon in the left ribbon. You can also right-click the note and choose **Hossam Open with Slidev**, or use the command palette. The ribbon may be turned off in a new vault. If you do not see it on the left, turn on **Show ribbon** under **Interface** in the Obsidian settings.
2. Separate slides with a line of `---`, with a blank line before and after it.
3. Save the note to update the slides. To present in full screen, use **Open in browser**.

```md
---
theme: seriph
title: Garden talk
---
# Our small garden

What we grew from March to June

---

# How the lettuce grew

![[Lettuce week 6.png|300]]
```

If you want to close the preview while presenting, first turn off **Stop the server when the preview closes** in the settings. Otherwise the slides in the browser stop too.

### Reading view

A note with `theme` or `slidev: true` in its properties shows slides instead of the text in reading view. Switch to editing view to get the editor back.

- Press **Show manuscript** at the top right to see the normal reading view, and **Show slides** to go back
- Servers stay on for the last 2 notes seen in reading view. Coming back to the same note does not start a new one
- The first open takes a few seconds, and each server uses a few hundred MB of memory
- After switching to editing view and back, the slides open at the slide you were on, even if the server was restarted. This is forgotten when Obsidian closes
- Turn off **Show slides in reading view** in the settings to stop this
- In the file explorer, slide notes (`.nav-file-title`) get a `data-slidev-deck` attribute. Draw an icon with a CSS snippet, for example `.nav-file-title[data-slidev-deck]::before { content: "▶ "; }`

### Exporting

Click the export icon above the preview, or right-click the note and choose **Export slides**.

![Export window](docs/export.en.png)

| Format | Result |
|:--|:--|
| HTML | One file. Double-click to open it in a browser |
| PDF | One file. With a password, it is encrypted with AES-256 |
| Markdown | A `note-slides` folder with one image per slide and an md file that links them |

- Markdown stores the slides as **images**, not as text.
- Files are saved in the folder of the note. If a file with the same name exists, the window tells you first, and exporting replaces it. The note itself cannot be replaced. If you stop an export or it fails, the earlier file stays as it was.
- PDF passwords are not stored. If you forget one, the file cannot be opened.

### Themes

![Theme window](docs/themes.en.png)

In **Choose theme**, pick an installed theme and press **Use for this note** or **Use as default**. For a theme that is not installed, the plugin shows the command that installs it. **Use for this note** changes the note's `theme` property. This is the only time the plugin edits a note.

For a theme folder inside the vault, write a path relative to the note, such as `theme: ./my-theme`.

### Settings

| Setting | Default | Meaning |
|:--|:--|:--|
| Default theme | Default | Used when a note has no `theme` property |
| Update on save | On | When off, slides change only when you press Refresh |
| Stop the server when the preview closes | On | When off, the slides stay open in the browser after the preview closes |
| Show slides in reading view | On | Shows notes with `theme` or `slidev: true` in the properties as slides in reading view |
| First port | 3030 | The next free port from this number is used |
| Save to | Folder of the note | Folder in the vault for exported files |
| Browser, Node.js and Slidev paths | Automatic | Kept on this computer and not synced |

### Help

Choose **Help** in the command palette, or press **Open guide** in the **Help** row near the bottom of the settings. The [illustrated guide](https://hossam.kr/apps/hossam-open-with-slidev-for-ops/manual.html) (in Korean) opens in your default browser.

### Send feedback

Open it with **Send feedback** in the command palette or the button at the bottom of the settings. Enter a title and details and press **Send** to create an [issue in this repository](https://github.com/leekh4232/hossam-open-with-slidev-for-ops/issues).

- The issue is public, so do not include passwords or personal information.
- You need a GitHub account. The first time, you sign in by entering a code in your browser.
- Besides your text, only the app name and version and the name and version of your operating system are sent. The window shows exactly what is sent.
- The sign-in is kept in Obsidian's SecretStorage, encrypted on this computer only, and never in the vault folder or `data.json`. On systems other than macOS and Windows it is remembered only until you quit Obsidian.

## Supported syntax

| Obsidian syntax | On the slide |
|:--|:--|
| `![[image.png]]`, `![text](image.png)` | Image |
| `![[image.png\|300]]`, `![[image.png\|300x200]]` | Image with a set size |
| `[[Note]]`, `[[Note\|alias]]` | The name or alias as plain text, without a link |
| `[[#Heading]]` | Link to the slide with that heading in the same note |
| `> [!tip] Title` callouts | The closest of Slidev's five alert boxes |
| `==highlight==` | Highlight |
| `%%comment%%`, `^block` ids | Hidden |
| `background`, `image`, `cover` in slide properties | Image from the vault |
| `src: ./other note.md` | Inserts the slides of another note |
| Task lists, footnotes, math, Mermaid, code blocks | Handled by Slidev. They can look different from Obsidian |
| `![[Note]]`, video, audio, PDF, Canvas, Bases | Not supported. Only the name is shown, with a notice below the preview |

Use files in the `public` folder next to a note by a path starting with `/`, such as `/art/a.svg`. They appear in the preview and in every export. If the file is missing, the HTML export stops and names the path. Notes inserted with `src:` also use the `public` folder next to the note you opened.

The `components` and `styles` folders next to a note and `<<< @/file` imports are not supported.

## Good to know

### Code in notes

**Slidev runs the code inside notes and themes on your computer.** `{{ }}`, `<script>` and HTML tags are all treated as code. Only open notes and themes from people you trust.

### Folders outside the vault

| Folder | Contents |
|:--|:--|
| `.open-with-slidev/obsidian` in your home folder | Converted copies of notes, the images they use and the whole `public` folder next to the note. Deleted when the preview closes |
| `.open-with-slidev/helpers` in your home folder | Files that help run Slidev. Their source is in `src/helpers` in this repository |
| `.open-with-slidev/claims` in your home folder | Which ports are in use |
| `.open-with-slidev/themes` in your home folder | Themes you installed with the command |
| `.open-with-slidev/feedback` in your home folder | The feedback you are writing. Deleted when it is sent |
| `node_modules/.vite` in the folder where Slidev is installed | Cache made by Slidev. If Slidev was installed with administrator rights and this folder is read-only, `.open-with-slidev/vite` in your home folder is used |

The `.open-with-slidev` folder stays after you remove the plugin, so delete it yourself when you no longer need it. The VS Code extension Hossam Open with Slidev for VSCode also uses `vite` in it when the Slidev folder is read-only, and creates it again if you delete it.

### Programs it runs

- **Node.js**: Starts Slidev and asks npm where global packages are installed (`npm root -g`).
- **Chrome or Edge**: Runs without a window to make PDF and Markdown files.
- **Your login shell**: On macOS, it is asked where Node.js is.
- **`ps`, `powershell`, `taskkill`**: Check and stop servers that were left running. `powershell` and `taskkill` are used only on Windows.

### Network

- The plugin connects to the Slidev server on this computer (`localhost`). It does not collect or send usage data.
- Only when you press Send in **Send feedback**, it connects to `github.com` (sign-in) and `api.github.com` (creating the issue).
- Slides can load fonts from the internet. Many themes use Google Fonts. Images that a note links by web address are loaded from that address.

## Development

```sh
npm ci
npm run build      # makes main.js
npm run lint       # official Obsidian rules
npm test           # unit tests
npm run test:real  # runs the Slidev and browser on this computer
```

`main.js` contains the helper files from `src/helpers` and the PDF encryption tool qpdf as text. They are unpacked to the `helpers` folder above when needed. The design is in [DESIGN.md](DESIGN.md) (Korean), and the changes in each version are in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE). Parts are adapted from the VS Code extension [Hossam Open with Slidev for VSCode](https://github.com/leekh4232/hossam-open-with-slidev-for-vscode), and qpdf is included. All notices are in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt). This is not an official Slidev or Obsidian product.
