# Offline evaluation
Run npm run evaluate or npm run evaluate -- /private/path/queries.json. Keep any personal evaluation input outside the repository. The input is an array of query objects. Each contains games (feature rows available at prediction time), cutoff (epoch milliseconds) and events with time, game slug, event and optional action. Future explicitly adjudicated positives carry relevant equal to true. Never mark an impression, engine match or mere historical similarity as ground truth. Use only consenting, dated data. Freeze profile and catalog at the cutoff, exclude future features and avoid self-retrieval. The caller must provide those snapshots and valid labels. The script splits events chronologically and evaluates one query per supplied snapshot.

The random baseline uses seed 91. Opening-only ranks by family. Content and diverse use the application ranker. Popularity uses pre-cutoff opens within the supplied history when available. This is a history-frequency baseline. Population popularity requires independently collected, consented pre-cutoff counts. Cold queries lack games and prior interactions.

At K=5 coverage is the union of returned slugs divided by catalog size. Diversity averages pairwise one minus overlap. Novelty uses negative log2 of add-one-smoothed view frequency when real opens exist. Latency measures local ranking only. For explicitly labeled positives, precision is hits/K, recall hits/positive count, reciprocal rank uses first hit or zero and NDCG divides binary discounted gain by ideal gain with log2(rank+1) discount. Aggregate means skip unlabeled cases. Incomplete labeling biases these measures.

## Local engineering benchmark
npm run benchmark constructs 12 simulated profiles from 24 held-out scores each, excluding all 288 from a common 1,273-game pool. Each profile and 12 empty queries use reproducible seeds. Same-input stability counts identical games at the same ranks on repeat. All models had stability 1 and zero within-list duplicates. K is five.

| Model | Profile coverage | Diversity | Mean ms | p95 ms | Cold coverage | Cold diversity |
|---|---:|---:|---:|---:|---:|---:|
| Random | .020 | .842 | .23 | .43 | .020 | .842 |
| Opening only | .016 | .361 | 6.07 | 10.97 | .004 | .400 |
| Content | .030 | .675 | 10.02 | 14.56 | .004 | .867 |
| Diversity baseline | .027 | .867 | 10.10 | 17.09 | .004 | .867 |
| Release | .027 | .867 | 10.88 | 12.37 | .043 | .897 |

Twelve midpoint position queries excluded the source game. Search averaged 149.93 ms with 179.48 ms p95. Node heap increased 14.47 MiB across index loading and search. Process peak RSS was 169.2 MiB including the ranking benchmark. Runtime and garbage collection affect these observations.

For supplied future event data npm run evaluate reports click/impression and completion/start ratios by arm and relative CTR lift when control and personalized arms have denominators and control CTR is positive. These are descriptive event ratios. Validate exposure attribution and randomized assignment before drawing conclusions. No engagement, relevance or user satisfaction evidence was supplied.
