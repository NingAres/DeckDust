# Development notes

For Deck Dust UI reviews, build prototypes in the project's React/Vite stack using the actual components, styles and card art. Show rendered screenshots and a local preview for layout decisions; avoid text diagrams. Keep unapproved designs separate from the production entry.

The frontend uses React and Vite; the desktop shell uses Python, pywebview and a local HTTP service. SQLite databases and account sessions belong in each user's local data directory and must never be committed.

Build the frontend with:

```powershell
npm install
npm run build
```

For desktop development, install `desktop-requirements.txt` and run `python desktop_app.py`. Use `DECK_DUST_DATA_DIR` to point manual checks at an isolated temporary directory.

Collection history snapshots are stored under `%LOCALAPPDATA%\Deck Dust\Data\collection_record`; deck exports are stored under `%LOCALAPPDATA%\Deck Dust\exports`. Older files beside the executable and in the previous app-data folders are copied into these persistent folders on launch. Existing files are kept; name collisions are migrated with a numbered suffix. The desktop file pickers and browser-backed local API use the same destinations. The browser preview listens on port `8766`; Vite's `/api` proxy and the desktop service use port `18765`.

See `PROJECT_REQUIREMENTS.md` for user-facing behavior and data rules. Before changing remote backup behavior, read `CLOUD_BACKUP.md` and `CLOUD_OPERATIONS.md`.
