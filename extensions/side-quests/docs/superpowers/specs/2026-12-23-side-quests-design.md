# Side Quests design

## Context

Yusuf's notes mixed two ideas: listening quests ("listen to an album from this genre") and a daily Wordle-like artist game. They split into two extensions, quests first. The aim is **rediscovering your own library**: after a month, you've played saved music you had neglected.

Prior art: song-guessing games are crowded (Name That Tune, First Notes). Spotify Achievements rewards listening already done. Nothing found hands you something to go and play.

**Goals:** useful on day one, quests complete themselves, low pressure.
**Non-goals for v1:** genre or new-music quests, XP, badges, streaks, a browsable history, sharing, syncing between devices, Listening List integration, the artist game.
**Failure would be:** it feels like a chore, or it claims you never played something you did.

## Decisions

Chosen by Yusuf: quests first; rediscovery as the purpose; Spotify's own dates as the source; one daily quest plus two weekly album quests.

Approaches considered: Spotify's dates (**picked**, works at once), our own play log (needs weeks, misses the phone), Listening List's data (needs that extension).

My calls, open to correction:
- Name **Side Quests**, slug `side-quests`, prefix `sq`. **The path is permanent once released.** No Spotify or Spicetify project found with this name.
- Neglected means over 180 days. If nothing qualifies, try 90, then 30, then show an empty state.
- A song counts once it passes 50%. Each distinct song counts once per quest.
- An album is done at 80% of its playable songs, rounded up. Only `albumType: album` with 5 to 30 playable songs: no singles, EPs or compilations.
- Unfinished quests are replaced without comment. Swapping is unlimited and drops that quest's progress; finished quests can't be swapped.
- An item that was offered, swapped away or not, doesn't return for 30 days. No item fills two slots at once.
- If the first run falls on Friday to Sunday, the first weekly quests last through the following week.

## Verified live on 2026-12-23 (read-only)

`LibraryAPI.getContents({ flattenTree: true, offset, limit })` returns `addedAt` and `lastPlayedAt`:

| | Total | Has play date | Played over 180 days ago | No date, added over 180 days ago |
|---|---|---|---|---|
| Albums (all types) | 635 | 160 | 67 | 472 |
| Playlists | 156 | 99 | 53 | 54 |
| Artists | 721 | 20 | 0 | 634 |

- With `albumType: album` only, the album pools are 65 and 461. The 5 to 30 song limit passed 64 of 65, and 56 of a sample of 58.
- The oldest album play date is from November 2025, so older plays can be missing. **A missing date means no record, never "not played".**
- An artist's date doesn't reflect plays of their albums: 10 followed artists without a date have a saved album played in the last 30 days.
- `Spicetify.Player.data` has `item.uri`, `item.album.uri`, `item.artists[].uri`, `item.provider` and `context.uri`. Queued songs have `provider === 'queue'`.
- `Spicetify.Topbar.Button` works on this client. It has no badge support.

## Quests

| Slot | Kind | Picked from | Done when |
|---|---|---|---|
| Daily | Artist | followed over 180 days ago; neither they nor any saved album crediting them has a play date in the last 180 days | 3 distinct songs whose `artists` include them |
| Daily | Playlist | last played over 180 days ago, not `madeForName`, 5+ distinct playable songs | 5 distinct songs with that `context.uri`, not from the queue or autoplay |
| Weekly 1 | Return to an album | last played over 180 days ago | 80% of songs, matched on `item.album.uri` |
| Weekly 2 | Album with no play on record | added over 180 days ago, no play date | same |

The daily kind is random; either kind stands in when the other has no candidates, and the same goes for the two album kinds. An artist is offered only if at least 3 playable songs are found. Days change at local midnight, weeks on Monday.

## Interface

A top bar button plus the usual profile menu entry. The extension draws the number of open quests on the button and repeats it in the label ("Side Quests, 2 open"). Both open a `PopupModal`:

```
TODAY
[cover] Play 3 songs by Artist B                    1/3   ▶  ⇄
        Followed in 2022, no recent play found
THIS WEEK
[cover] Return to "Album A" by Artist C             4/9   ▶  ⇄
        Last played March 2026
[cover] Play "Album D" by Artist E                  ✓ Done
        Saved in 2023, no play on record
14 quests finished
Settings: top bar button, notify when a quest is done
```

A finished quest shows one notification.

## Implementation

One file, `extensions/side-quests/side-quests.js`, following `extensions/album-shuffle/album-shuffle.js`: IIFE, `window.__sideQuestsActive` guard, `EXT`, shared footer region, `//#region` blocks, `module.exports` guard, health hook.

1. **Pure logic, tests first:** `sqPeriods(now)`, `sqCandidates(items, kind, now, excluded)`, `sqPick(candidates, random)`, `sqApplySong(quest, song)`, `sqRollover(state, now)`, `sqParseState(raw)`. Include month and year ends, the late-week first run, and duplicate slots.
2. **Reading Spotify:** page the library like `asSavedAlbums`; count playable album songs like `asReadAlbum`; count playlist songs with `PlaylistAPI.getContents`; count artist songs with `queryArtistOverview`, which Smart Add already calls. When a pick fails its size check, try the next, up to 10.
3. **Tracking:** on `onprogress`, pass the current song to `sqApplySong`, and save only when the quest changed. **Don't copy Listening List's once-per-song latch:** a quest swapped in mid-song would miss that song. The handler never throws.
4. **Rollover and swap:** checked at startup, once a minute, and when the window opens. Only one pick runs at a time. Choose first, then re-read the state and apply the change synchronously, only if the slot still holds the same unfinished quest (or has expired). A failed library read keeps the old quests and retries.
5. **Storage:** `side-quests-state` (versioned, per username: quests, finished count, items offered in the last 30 days) and `side-quests-config`. If a newer version wrote the state, show a notice and neither pick nor save. Each quest stores the date it was picked on, because playing it updates `lastPlayedAt`.
6. **Interface:** stop clicks inside the window body from closing `PopupModal` after a redraw (Playlist Watch's `.pw-body` rule). Theme variables only.
7. **Registration:**
   - `manifest.json`, and `BS_EXTENSIONS` in `extensions/box-set/box-set.js` with the same order, file name and display name (its test compares them exactly).
   - `release-please-config.json`, with `"initial-version": "0.1.0"`. Leave `.release-please-manifest.json` alone.
   - `site/src/data/extensions.mjs`, root `README.md`, `.github/ISSUE_TEMPLATE/side-quests.yml`.
8. **Files that every newer extension has:** `README.md`, `CLAUDE.md`, `tests.live.md`, `screenshots.md`, `preview.png`, `test/single-instance.test.js`, and this design in `extensions/side-quests/docs/superpowers/specs/`. README limitations: phone plays don't count, and Album Shuffle plays don't advance playlist quests because it uses its own address.

**Learning checkpoint:** Yusuf writes `sqPick` (about 5-10 lines). Uniform random treats every candidate alike; weighting by age favours the longest neglected but gets predictable. The tests will be waiting.

Work happens in a worktree on `feat/side-quests`, as one PR: `feat(side-quests): ...`. This also releases Box Set, as intended. Merging needs a code review and Yusuf's yes.

## Still to prove during the build

These need playback, so they come first in live testing:
- The `provider` value for autoplay songs, so they don't count toward a playlist quest.
- Whether `item.album.uri` always matches the saved album when Spotify substitutes another release. If not, also accept songs whose `context.uri` is the album.
- That `Player.playUri` plays artists as well as albums and playlists.
- That `queryArtistOverview` returns enough to count an artist's playable songs.

## Verification

- `bun run test`, `bun run site test`, `bun run site build`.
- Live, through `spicetify-live-test`, with the storage keys backed up first: quests appear on first run; progress counts for each kind; no double count on repeat; a quest swapped in mid-song counts that song; double-clicking swap changes one quest once; completion notifies once; a changed stored date triggers rollover; quests survive a reload; `bun run compat check` passes.
- Check the window under one dark and one light theme.
