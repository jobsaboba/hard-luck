# Hard Luck

A simple daily PWA that shows **only** UK all-weather handicap runners flagged
with a hard-luck / no clear run story or a soft ride last time out.

- **All** — every flagged runner, grouped by race in time order, with result box.
- **Hard luck** — hampered / denied a run / checked / short of room / no clear
  run / blocked / stumbled.
- **Soft ride** — not knocked about / hands and heels / considerately handled /
  eased late when beaten.
- Start trouble (slow/awkward start, badly away) is included in All and tagged.

Data comes from the All Info daily reports (`reports/improvers-YYYY-MM-DD.json`)
via `/home/dave/awimprovers/publish_hardluck.py`. No odds filter, no bank, no
predicted order — just the flagged horses.

Installable PWA. Footer: © davecourt · ver 1 · Dave Court.
