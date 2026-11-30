# Team arena export schema (v2)

This is the format of a file a player can choose to export and send. Nothing is uploaded automatically. `schema_version` is `2`. Version 1 files still import. Extra keys are allowed and must be preserved (forward compatible). Extra keys are allowed and must be preserved (forward compatible).

## Zip layout

- `manifest.json` — export metadata, consent, and integrity hashes
- `TEAM_SCHEMA.md` — this file
- `decisions.jsonl` — one JSON object per take, skip, FOMO, or hesitation
- `events.jsonl` — one JSON object per UI event, millisecond timestamps
- `practice.json` — daily packs, seen session ids, streak
- `profile.json` — local display name (or the alias they chose)
- `charts/` — PNG snapshots at decision time
- `audio/` — voice notes and narration, if any

## manifest.json

| Field | Meaning |
|---|---|
| `schema_version` | Integer. Currently `2`. Version 1 files still import. |
| `app_name` | `team-arena` |
| `app_version` | App build, e.g. `2.0.0` |
| `player` | Name they used on their computer |
| `alias` | Nickname they want you to see (may match `player`) |
| `player_slug` | Folder-safe form of the name |
| `consent` | Must be `true`. Export will not build without this. |
| `consent_ts_unix_ms` | When they agreed, Unix epoch milliseconds |
| `consent_ts_et` | Same moment, America/New_York, labeled ET |
| `exported_et` / `exported_unix_ms` | When the file was built |
| `n_decisions` / `n_events` | Counts in this file |
| `file_sha256` | SHA-256 of every file in the zip except `manifest.json` |
| `integrity_sha256` | SHA-256 of the canonical `{schema_version, file_sha256}` object |
| `local_only_note` | Reminder that nothing was uploaded |

To verify: rehash each listed file, then recompute `integrity_sha256`. Import refuses a file whose consent is not true or whose hash does not match.

## decisions.jsonl

One mark per line. Raw OHLCV windows and the catalog `session_id` are stored so any later feature can be recomputed. Prices in this file are real market prices, even if the player practiced in blind mode.

Always present:

- `schema_version`, `app_name`, `app_version`
- `id`, `kind` (`take` / `skip` / `fomo` / `hesitation`), `decision` (`long` / `short` / `skip`)
- `session_id` (catalog id, also in `tape`), `engine_id`, `player`
- `symbol`, `regime`, `tape_kind` (`10s` or `1m`), `blind`
- `fast_seconds`, `slow_seconds`
- `ts_unix_ms`, `ts_et`, `entry_time`, `entry_price`, `side`
- `stop`, `target`, `sl_tp_adjustments` (every drag/change while in the trade)
- `exit_reason`, `exit_time`, `exit_price` (filled when they exit or the window ends; empty on a skip)
- `reasons` (chips), `confidence` (1–2–3)
- `drawings`, `audio_path`, `transcript`, `chart_png`
- `ohlcv_1m` (slow pane), `ohlcv_fast` / `ohlcv_10s` (fast pane) — bars as `{ts_offset, open, high, low, close, volume}`
- `indicators` — RSI values and levels, EMA 9/21/50, structure at decision time
- `outcome` — hidden window result, target line, net bps after 15 bps/side fees, exit
- `r_multiple`, `win`, `fees_bps`, `target_line_ts`, `target_line_px`
- `time_to_decision_ms`, `time_spent_ms`, `replay_speed`, `side_flips`
- `hesitated`, `chased`, `skipped`
- `hidden_until_marked` (the outcome was not shown until they marked)

Some fields are legitimately empty: no audio, no drawings, no stop on a skip, no exit yet mid-trade. The raw windows and session id are never dropped.

## events.jsonl

Every UI action, Unix milliseconds:

`session_open`, `session_close`, `play`, `pause`, `speed_change`, `jump`, `seek`, `fast_forward`, `side_select`, `sl_drag`, `tp_drag`, `sl_input`, `tp_input`, `drawing_add`, `drawing_edit`, `drawing_delete`, `drawing_restore`, `drawing_clear`, `chip_add`, `chip_remove`, `confidence_set`, `voice_start`, `voice_stop`, `mark_submit`, `skip`, `fomo`, `hesitation`, `exit_click`, `cursor_dwell`, `window_blur`, `window_focus`, `blind_toggle`.

Each event has `id`, `schema_version`, `app_version`, `type`, `ts_unix_ms`, `ts_et`, `player`, `session_id`, `tape`, and a `payload`. Unknown types are allowed.

Cursor dwell is logged only after the pointer stays over the chart for a short stretch, so it stays cheap.

## Import on Waltney's side

```
python -m trade_helper team --import-export PATH.zip --as nickname
```

Writes to `journal/received/{nickname}/`. Never to `journal/arena/training/waltney` or to that player's original folder. Then:

```
python -m trade_helper team --edge-report --user nickname
```

The feature pipeline reads `decisions.jsonl` from that folder and keeps the raw OHLCV windows plus `session_id`.


## iPhone app (ios_pwa)

Exports made on the iPhone home-screen app use the same files and fields. Each decision record and `manifest.json` also carry `platform: "ios_pwa"`. Cursor-dwell events are not recorded on touch screens.


## Schema v2 (additive)

`schema_version` is now `2`. Version 1 files still import. New keys are optional on old records and required on new marks when the player actually used the feature (a skip may still have an empty stop).

### New decision fields

| Field | Meaning |
|---|---|
| `mode` / `practice_mode` | `free` or `daily5` |
| `start_choice` | `random`, `picked`, or `pack` |
| `platform` | `desktop` or `ios_pwa` |
| `left_tf_seconds` / `right_tf_seconds` | Timeframes on the two panes, in seconds (10, 60, 300, 900) |
| `visible_tfs` / `available_tfs` | TFs shown / TFs this tape could show |
| `cursor_ts` / `cursor_index` | Real tape timestamp and finest-bar index at the decision |
| `now_time_masked` | Blind-safe clock used on the chart |
| `ohlcv_by_tf` | Visible OHLCV for each TF at decision time (`ts_offset` plus real `ts`) |
| `visible_bar_counts` | How many bars were on the left and right panes |
| `structure_tags` | HH / HL / LH / LL / BOS chips |
| `setup_tags` | Setup chips (also copied into `reasons`) |
| `notes` | Same text as `note` |
| `size` | Position size if set |
| `tool_usage` | Counts of drawing tools used in the session before the mark |
| `magnet_on` | Whether OHLC snap was on |
| `replay_speeds_used` | Speeds used before the mark (1, 3, 10, `bar`, …) |
| `drawings` | Still stored with `type`, `pane`, `source_chart`, `chart_only` / `mirror`, and `points` as `{t, p}` (real prices after conversion when `drawings_price_space` is `real`; records without that key made in blind mode hold the shifted chart prices. `t` is chart time: real time = `t - now_time_masked + cursor_ts`). New types: `ray`, `ext`, `arrow`, `vline`, `chan`, `meas`, `long`, `short`, `brush`. |

Existing `ohlcv_1m` / `ohlcv_fast`, `drawings`, `confidence`, `stop` / `target`, `replay_speed`, `time_spent_ms`, `outcome` (net bps after 15 bps/side fees, `r_multiple`, `win`) stay as in v1.

### New event types

`tf_change`, `tool_select`, `magnet`, `mode_select`, `free_start`, `dashboard_open`, plus the v1 list. `session_open` payload now also has `mode`, `start_choice`, `symbol`, `left_tf`, `right_tf`. Unknown types are still allowed.

### Training table

`python -m trade_helper.decisions_to_table FILE_OR_FOLDER --out table.csv` (or `scripts/decisions_to_table.py`) turns imported `decisions.jsonl` into one row per decision for bot training. Features include instrument, TFs, cursor, tags, drawings summary, replay, and labels `r_multiple`, `win`, `net_bps`.
