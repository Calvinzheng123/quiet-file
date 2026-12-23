# Retrieval and ranking
src/model.ts scans the 330 records locally, excluding dismissed, down-ranked and already studied games. The catalog is the complete candidate set. No approximate candidate pruning or hosted service is needed. The same-side profile supplies opening counts and conditional numeric means. If both colors exist, use the better matching perspective. One-sided imports never score the absent side.

|Component|Weight|Definition|
|---|---:|---|
|Opening|.25|Same-family frequency in that color|
|Tactics|.20|Checks and maximum material deficit similarity|
|Position|.20|Central pawns, isolated and doubled pawns, bishop pair, central control and pawn shield similarity|
|Style|.15|Matching master's index for the relevant side or game vector similarity|
|Difficulty|.10|Selected challenge level equals editorial level|
|Novelty|.10|Era has no explicit feedback|

Divide by the sum of available weights. The values are design hypotheses. Numeric similarity averages exp(−absolute difference / scale) over common dimensions. Scales are explicit in src/model.ts. Add .18 times the best overlap with liked or saved games minus .18 times best overlap with “Less like this”. Overlap is the mean of three indicators for a shared player, opening and primary theme. Theme uses first editorial tag or falls back to double check, endgame or middlegame. Greedily maximize adjusted score minus .36 times maximum overlap with the current list. Explanations use actual level, opening count, player, affinity or check count. No relevance probabilities are reported.

No games and no feedback gives a deterministic editorial-first tie break with diversity. Feedback can personalize that list. Few games give unstable estimates. User-selected level avoids inferring strength from sample size. Logged impressions alone never supply positive preference labels.

## Position retrieval
src/search.ts compares four FEN fields, including effective en passant rights. Exact matches precede approximate ones. Keep turn fixed and skip terminal recorded frames with no continuation. Matched pawns and kings earn four, other occupied matches two, different squares cost one, and identical castling rights earn three. Keep the best frame per game then the top five. Both diagrams flip together. No color mirroring, evaluation equivalence or legality guarantee is implied for transferring moves. A user importing historical scores can rediscover the same game.
