# Factorio Planner

**Open the planner: https://mou67.github.io/Factorio-Planner/**

A free production calculator and blueprint generator for Factorio 2.1 (base game, without Space Age). Pick a product and the amount per minute. The planner works out the machine ratios and lays out the whole factory as a blueprint you can paste into the game. It runs in the browser, with no install and no account.

![Parts list and factory blueprint for 120 electronic circuits per minute](preview.png)

## What you get

- **Parts list:** every machine, belt and inserter, the raw materials and the power demand
- **Blueprint:** a 2D map of the finished factory, ready to copy into the game
- **Flow:** which material goes into which step
- **Tricks:** 40 short guides, 19 of them with a drawing and a blueprint

The page is in English and German, light and dark, and works on phones too. The link in the address bar holds the whole plan, so you can share it.

## How to use it

1. Open the [planner](https://mou67.github.io/Factorio-Planner/) and choose a product and the amount per minute.
2. Set the belts, assemblers, furnaces and oil processing you have. Press **⤓** next to anything you would rather supply than build.
3. Click **Copy blueprint**.
4. In the game, open the blueprint library (B) and choose **Import string**.

## Real game graphics

The Factorio licence forbids passing on the original pictures, so they are not in this repository.
If you own the game, you can load them from your own game folder, once per browser:

1. Click **Turn on the real game graphics** on the page. The window shows the steps for Windows, Mac and Linux.
2. In Steam, right-click Factorio, then **Manage → Browse local files**.
3. On a Mac only: right-click `factorio`, choose **Show Package Contents**, then open `Contents`.
4. Drag the folder `data` into the window on the page.

**Look** switches back to the drawing. The pictures stay in the browser on this device and are not uploaded.

The browser loads the small icons straight from [wiki.factorio.com](https://wiki.factorio.com). The wiki sees your IP address, as with any visit.

## Run it locally

Double-clicking `index.html` is not enough, the browser needs a web server:

```
npx http-server -p 8123
```

Then open http://localhost:8123. Run the tests with `node --test`.

## Host your own copy on GitHub Pages

1. Create a repository and push all files to `main`.
2. Open **Settings → Pages** in the repository.
3. Under **Source**, choose “Deploy from a branch”, then `main` and `/ (root)`.
4. After about a minute the page is at `https://<name>.github.io/<repository>/`.

With GitHub Pro the repository can be private. The page itself is still open to anyone with the link.
For your own copy, change the `https://mou67.github.io/Factorio-Planner/` addresses in `index.html` to yours.

## Update the data after a game update

```
factorio --dump-data
node tools/extract.mjs <path to data-raw-dump.json> <path to Factorio/data>
node --test
```

The game writes `data-raw-dump.json` to the folder `script-output` in the Factorio user data. The script writes `data/factorio.json` and `data/sprites.json` (numbers and file names only).

## License

The code is under the [MIT License](LICENSE). The font Titillium Web has its own license, the [SIL Open Font License](fonts/LICENSE-TitilliumWeb.txt).

Not an official project. Factorio belongs to Wube Software.
