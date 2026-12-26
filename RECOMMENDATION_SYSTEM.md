# Retrieval and ranking
src/model.ts scans the 1,561 records locally, excluding dismissed, down-ranked and already studied games. The catalog is the complete candidate set. No approximate candidate pruning or hosted service is needed. The same-side profile supplies opening counts and conditional numeric means. If both colors exist, use the better matching perspective. One-sided imports never score the absent side.

|Component|Weight|Definition|
|---|---:|---|
|Opening|.25|Same-color frequency with full credit for an exact label and half credit for a shared family or three-character ECO code|
|Tactics|.20|Checks and maximum material deficit similarity|
|Position|.20|Central pawns, isolated and doubled pawns, bishop pair, central control and pawn shield similarity|
|Style|.15|Matching master's index for the relevant side or game vector similarity|
|Difficulty|.10|Selected challenge level equals editorial level|
|Novelty|.10|Era has no explicit feedback|

Divide by the sum of available weights. The values are design hypotheses. Numeric similarity averages exp(−absolute difference / scale) over common dimensions. Scales use catalog standard deviations as described in MODEL_CARD.md. Add .18 times the best overlap with liked or saved games minus .18 times best overlap with “Less like this”. Overlap is the mean of three indicators for a shared player, opening and primary theme. Theme uses first editorial tag or falls back to double check, endgame or middlegame. Greedily maximize adjusted score minus .36 times maximum overlap with the current list. Explanations use actual level, opening count, player, affinity or check count. No relevance probabilities are reported.

The original rank function remains the baseline. The release adds seeded ordering for ties, a .16 cold editorial bonus, a .28 penalty for games in the last 12 impressions or opens, and optional .08 exploration bonus for unfamiliar openings with positional similarity above .65. These parameters live in tuning. The seed changes by UTC day. Impressions are not preference labels.

## Position retrieval
The search worker fetches the four-field FEN index on demand. Exact rights, turn, placement and en passant matches rank first. Otherwise match turn, reward identical pawns and kings (4 and 5), other pieces (2), shared central occupancy (2), identical castling rights (3), en passant (1) and open files (4). Subtract one per different square, twice the absolute differences in piece counts and phase, and a declining early-ply penalty. Central occupancy is a proxy, not a full attack map. Skip final frames. Keep five distinct games and show shared squares and pawn counts. The UI waits for six plies and defaults to ply 16 when available. No move transfer is implied.
