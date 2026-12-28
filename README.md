# Hard Luck

A simple daily PWA showing **only** UK all-weather handicap runners with
confirmed in-running hard luck last time out — denied a clear run, hampered,
checked, short of room, no clear run, blocked, etc.

Soft rides and slow/awkward starts are excluded.

## Rolling bank
- Starts at **£10.00 on 27 Dec 2026**.
- Every hard-luck runner gets **1% of that day's opening bank** as a **single
  Bet365 Position Payout stake** (not each-way — no double stake).
- **Position Payout** pays by finishing position as a share of the win total
  `W` (the decimal win price, e.g. 7/1 → 8.0):
  - **1st** pays 80% of W (min 1.0)
  - **2nd** pays about **40%** of the 1st payout
  - **3rd** pays about **20%** of the 1st payout
  - **4th** (16+ runner handicaps) pays about **15%**
  - Paid places: 2 for 5–7 runners, 3 for 8–15, 4 for 16+ handicaps.
- Prices use the captured **Bet365** price where available; older dates fall
  back to the card forecast price, then SP.
- Placed horses pay their Position Payout return, unplaced runners forfeit the
  stake, and the bank rolls into the next day.

Data comes from the All Info daily reports (`reports/improvers-YYYY-MM-DD.json`)
plus video-review confirmations, via `/home/dave/awimprovers/publish_hardluck.py`.

Installable PWA. Footer: © davecourt · ver 1 · Dave Court.
