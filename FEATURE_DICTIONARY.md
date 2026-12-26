# Feature dictionary
The same extractor runs for each historical side and the selected importer. A ply is one side's move. Unless noted, counts belong to the selected color. Missing conditional numbers are null or absent and excluded from means. A recorded score may end before mate.

## Observations
- id uses the provider URL, PGN Link, or date, pair and SAN sequence. white, black, opponent and color come from headers and case-insensitive name matching. date replaces dots with hyphens. Unknown PGN dates keep question marks and are excluded from date ranges. rating and opponentRating are header Elo values. difference subtracts the opponent. Current API ratings are separate.
- tc and termination use PGN headers. speed uses the provider time class. For plain base+increment PGNs the estimate uses base + 40 increments in seconds, bullet below 180, blitz below 600 and rapid up to 3600. Other PGNs default to unknown. This approximation may misclassify slow games.
- moves is legal mainline SAN. length rounds half the ply count up. result is W, D or L from the named side. Results and color breakdowns count rows. Opening score for n ≥ 5 equals (wins + draws/2 + 1)/(n + 2). Counts remain visible below threshold. A loss is insufficient evidence of opening weakness.
- first is first own SAN. line contains up to six opening plies. opening and eco use the longest exact SAN prefix through ply 50 found in the Lichess book, otherwise headers or Unclassified. Families omit variation text after the first colon. Transpositions may differ. Frequencies count the filtered population and diversity counts distinct labels.
- direction is O-O, O-O-O or none. castle is own move number or null. opposite requires both wings used by different players. queenEarly indicates any queen move in ten own turns. development counts distinct home-rank origins of knights or bishops in those turns. queens is the first ply with both queens absent.
- checks counts SAN + or #. chain is the longest streak of checking own turns. double requires at least two attackers on the opposing king. discovered counts checks by a different square from the mover's destination, excluding king moves. captures and promotions count corresponding move flags. mate is the moving piece code for a recorded mating move. Special discoveries and promotion mates need human interpretation.
- seconds averages consecutive clock differences plus increment starting from base. trouble is fraction of own post-move clocks below ten seconds. remaining samples after turns 10, 30 and last. Requires complete monotone-after-increment clock data and simple time control. Delay, network effects, first-turn rules and clock corrections can bias values. No clock inference from notation alone.

## Structural proxies
Sample before own move 11. For shorter games, sample before the last recorded ply. Use for profile comparison and retrieval.
- islands counts contiguous occupied pawn-file runs. doubled sums excess pawns above one per file. isolated counts pawns without a friendly pawn on adjacent files. passed counts pawns without opposing pawns ahead on the same or neighboring files.
- center counts own pawns on d4, d5, e4, e5. control counts those squares attacked. pair indicates two bishops. open counts rooks on files without pawns of either side. mobility counts legal moves. shield counts own pawns one rank ahead within one file of the king.
- pinned counts pieces whose removal exposes an additional enemy attack on the king. forkGeometry counts own attackers of at least two opposing non-pawns. Neither establishes a winning tactic.
- balance subtracts enemy material with pawn, knight, bishop, rook and queen valued 1, 3, 3, 5 and 9. deficit is maximum material shortfall over the whole game, including temporary recapture sequences. It does not identify sacrifices.
- endgame indicates at least one position with ≤4 total queens, rooks, bishops and knights. This broad proxy includes some tactical finishes.

## Engine output
User-triggered Stockfish returns signed White centipawns or signed moves to mate and a candidate UCI move. A 150 centipawn change between adjacent numerical evaluations triggers a review cue. A disappearing mating line is depth-dependent. No proprietary accuracy, forced error or sacrifice classification is inferred. FEN-only analysis lacks prior repetition history and resets the halfmove clock.
