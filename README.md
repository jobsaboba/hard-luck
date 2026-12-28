# Hard Luck

A simple daily PWA showing **only** UK all-weather handicap runners with
confirmed in-running hard luck last time out — denied a clear run, hampered,
checked, short of room, no clear run, blocked, etc.

Soft rides and slow/awkward starts are excluded.

## Rolling bank
- Starts at **£10.00 on 27 Dec 2026**.
- Every hard-luck runner staked **1% of that day's opening bank**, win-only.
- Prices/results use the captured **Bet365** price where available with Best Odds
  Guaranteed (settles at the better of Bet365 price and SP); older dates fall
  back to the card price.
- Wins pay the odds, losers forfeit the stake, and the bank rolls into the next day.

Data comes from the All Info daily reports (`reports/improvers-YYYY-MM-DD.json`)
plus video-review confirmations, via `/home/dave/awimprovers/publish_hardluck.py`.

Installable PWA. Footer: © davecourt · ver 1 · Dave Court.
