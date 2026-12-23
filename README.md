# 2X Client website

Two pages in one static site (no build step):

- `index.html`    the 2X Client page, with a live HUD demo
- `tierlist.html` the PvP tier list

## Publish on GitHub Pages
1. Create a new public repo. Name it `itsrudronil.github.io` for the address https://itsrudronil.github.io, or any name for https://itsrudronil.github.io/NAME/.
2. Upload everything in this folder (drag the files and folders in, including `.nojekyll`).
3. Repo Settings > Pages > Build and deployment > Source: **Deploy from a branch**, Branch: **main**, folder **/ (root)**, then Save.
4. Wait a minute, then open the address GitHub shows.

## Update the tier list
Edit `data/players.json` on GitHub (pencil icon) and commit. The tier list page has an "Add or update a player" form that writes the JSON for you.
When your list is real, set `"demo": false` to remove the sample-data notice.

## Change links or text
Search the HTML files for `modrinth.com/mod/2x-client` and `github.com/itsrudronil/mod`.
After publishing, change the `og:image` line in both HTML files to the full address of `assets/og.png`, so link previews show your logo.
