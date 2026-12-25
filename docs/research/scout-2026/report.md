# Why SEFGH was not useful, and what Scout does about it

The short version, with a map of the code and where to improve it: [summary.md](summary.md).

SCOUT-001, 2026-12-24. Everything below was measured on that day unless it says otherwise. The code is written and tested, and nothing is deployed.

## In short

The search page says "Describe the project you're looking for". GitHub's search, which receives that text unchanged, returns only repositories that contain **every word**. So a description finds nothing, or finds beginners' projects that happen to repeat it. The chat has the opposite fault: it always answers, from a model's memory, and invents repositories.

Scout works beside the first and replaces the second. It sends GitHub many small questions, learns from the replies which words and topics matter, reads the READMEs of the best candidates, and shows only what GitHub confirms.

| | Today | Scout, without AI |
|---|---|---|
| 24 everyday needs ("block ads on my whole network"): a project any developer would expect, in the first five | 4 of 24 | **23 of 24** |
| 55 written needs, never used for tuning: a right repository in the first five | 5% | **76%** |
| 8 "alternative to X", never used for tuning | 50% | 75% |
| 68 short keyword searches, never used for tuning | 47% | 54% |
| Written needs that found nothing at all | 33% | 0% |

What a search costs: about 6.5 seconds from the PC this was measured on, 33 of the 5,000 points GitHub gives for free each hour, and no money.

It is not finished work. [What is still wrong](#what-is-still-wrong) lists what Scout gets wrong, and [What to do next](#what-to-do-next) is in order of use for the effort.

## The bottlenecks

"Solved" means solved in this code, and working once the owner switches it on.

| # | Bottleneck | Evidence | State |
|---|---|---|---|
| 1 | **The search page cannot read a description.** Two of the page's own six examples find nothing, and the other four start with projects of 0 to 187 stars. | R-316, and the table above | Solved |
| 2 | **The bot answers from memory.** In nine answers from two free models, 13 of 34 repositories did not exist, 15 of 20 star counts were off by more than a tenth, and 3 repositories were archived. | R-317 | Solved |
| 3 | **Nothing shows why a repository is suggested**, or what to look out for: no licence, archived, untouched for years. | The old answer had a name, a description and stars | Solved: a reason, facts and warnings for each |
| 4 | **One AI provider, and no plan for when it is gone.** GitHub Models was switched off in July (R-220). In the first test 9 of 12 calls to free models failed at once: busy, removed, or refusing a setting. | `internal/llm` has the details | Solved: a list of models, and a written answer when none replies |
| 5 | **Follow-ups were not understood.** "Only Go projects" or "compare the first two" depended on the model's luck. | Read in the code | Solved by rules, without a model |
| 6 | **Nobody measured whether an answer was right.** | No such test existed | Solved: `scoutbench`, 39 contract cases |
| 7 | **Long waits with no sign of life.** | "Scout is digging…" | Solved: each step shows as it happens, counted and not guessed |
| 8 | **The AI helpers of the search box have no AI in production.** "Enhance" swaps a few words, and suggestions come back empty. | Live site: `basic-enhancement`, `predefined-fallback` (R-213) | Open. Scout does not need them |
| 9 | **Menus that do nothing:** chat models V1 to V3, search modes Analyst and Strategist, six "Coming soon" entries. | R-313, R-315, R-008 | Solved in SCOUT-002 by hiding the first two kinds. The six entries stay, as the owner decided |
| 10 | **GitHub allows 30 searches a minute for all signed-out visitors together.** | GitHub's REST limit for the site's one token | Eased: Scout uses another allowance, 5,000 points an hour |
| 11 | **Showing an answer asked GitHub again for every repository in it.** | R-314 | Solved |
| 12 | **SEFGH has no knowledge of its own.** It cannot find what GitHub's search does not see. RESEARCH-002 designed an index, and it was never built. | [What is still wrong](#what-is-still-wrong) | Open, the largest step left |
| 13 | **The search page's own figures and claims** ("natural language", "Understood as") were not true. | R-218, R-319 | Partly: the first becomes true, the second is hidden beside Scout's list |

Smaller ones that stay open: voice input is blocked by a header (R-219), chat titles ask for a model that is gone (R-215), limits are counted by each server copy on its own (R-038).

## The method: probe and prove

The searches made for this study found no product or paper that solves this exact task: from a need in plain words to a repository, using only GitHub's public search. The parts below are known; putting them together this way is new here.

1. **Understand.** Rules read the request: what it is about, the language, the licence, "alternative to X", what to avoid. A follow-up keeps the subject.
2. **Ask how common each word is.** A search that matches 40 repositories says more than one that matches 400,000. GitHub reports that number for free, so SEFGH needs no index of its own to know that "geocoding" tells more than "data". A second signal separates subjects from verbs: people tag repositories "geocoding" and never "storing".

   `weight = rarity(matches) × aboutness(share of those that also use the word as a topic)`

3. **Probe.** Up to ten small searches go out together: all the words, then the most telling ones, pairs, topics, by relevance and by stars. Archived repositories are left out.
4. **Look closer and learn.** Scout reads the topics of the 80 best candidates. Topics that good results share, and that different owners use, become new searches. This is how "actor-based programs" leads to `topic:actor-model`.
5. **Read.** The READMEs of the best 16 are read before anything is recommended, because that is where most projects say what they do.
6. **Rank.** First by evidence: how much of the need the repository shows in its name, topics, description and README. Then by quality, where stars are half at most and count by order of magnitude. At most two from one owner, eight in all.
7. **Say why.** Each repository comes with where the evidence is, what is missing, and a check of licence and upkeep that can be pass, fail or **unknown**. Every search is listed with a link, so anyone can repeat it.

### What an AI model may do

| It may | It may not |
|---|---|
| suggest words, topics and names to look for | add a repository GitHub did not confirm |
| put the results into words, by number: [1], [2] | name another repository, give a link, or state stars, forks or downloads |
| quote a README | quote, or give a number, that is not in the repository's own text |

Every sentence passes a guard before it is shown, and one that breaks the right-hand column is dropped. The model is also asked not to state licences; those are shown as facts beside the text, and the guard does not check for them. When a model names the right project under a wrong owner, as in `pypa/poetry`, Scout looks for the project's name and takes the real one. When no model answers, Scout writes a short answer from the facts.

## What the research changed

Read in full or in large part: nine papers. Read as abstracts: about 35 more. Blog posts and product pages were mostly read as search summaries. This is not every paper on the subject, and nothing here claims so. The earlier studies RESEARCH-001 and RESEARCH-002 were read too.

| Source | What it found | What Scout does with it |
|---|---|---|
| Singh, Parikh and Sundaresan, [*Rewriting Null E-Commerce Queries to Recommend Products*](https://dl.acm.org/doi/10.1145/2187980.2187989) (WWW 2012); Tan and others, *Query Rewrite for Null and Low Search Results in eCommerce* (CEUR-WS 2311) | At eBay, searches that find nothing were rescued by dropping the right words; one pass was enough for 70% of them | Many small searches, the least telling word dropped first |
| Medrano and others, [*Scaling Retrieval Augmented Generation with RAG Fusion*](https://arxiv.org/abs/2603.02153) (2026) | Merging many searches finds more, but the gain is mostly lost again when the list is cut (first ten right: 0.51 down to 0.48) | Merging only chooses candidates; evidence read from the repository decides |
| Bruch and others, [*An Analysis of Fusion Functions for Hybrid Retrieval*](https://arxiv.org/abs/2210.11934) (2022) | The usual way of merging lists is sensitive to its settings | Each search is weighted by how selective it was |
| Wang and others, [*Reassessing Large Language Model Boolean Query Generation for Systematic Reviews*](https://arxiv.org/abs/2505.07155) (2025); Staudinger and others, [*A Reproducibility and Generalizability Study of Large Language Models for Query Generation*](https://arxiv.org/abs/2411.14914) (2024) | Searches written by models must be checked, and good examples help them | A model's searches count only after GitHub reports how much they match |
| Spracklen and others, [*We Have a Package for You!*](https://arxiv.org/abs/2406.10279) (2024) | Models invent package names: at least 5.2% for commercial ones, 21.7% for open ones | No name from a model is shown unless GitHub knows it |
| Liu and others, [*Evaluating Verifiability in Generative Search Engines*](https://arxiv.org/abs/2304.09848) (2023) | Only 51.5% of sentences in AI search answers were fully supported by their sources | The guard, and quotations that are checked word for word |
| Zhang and others, [*Verifiable by Design*](https://arxiv.org/abs/2404.03862) (2024); Weller and others, [*"According to…"*](https://arxiv.org/abs/2305.13252) (2023) | Answers that quote are easier to check, and often better | The prompt asks for short quotations |
| Larios-Vargas and others, [*Selecting Third-Party Libraries: The Practitioners' Perspective*](https://arxiv.org/abs/2005.12574) (2020) | 115 developers on what weighs heavily: maturity 62%, ease of use 55%, documentation 51%, licence 45%, upkeep 44%, popularity 30% | Stars are half of quality at most; licence and upkeep are checked and shown |
| He and others, [*Six Million (Suspected) Fake Stars in GitHub*](https://arxiv.org/abs/2412.13459) (2024) | Stars are bought | Stars never make up for missing evidence |
| Twist and others, [*A Study of LLMs' Preferences for Libraries and Programming Languages*](https://arxiv.org/abs/2503.17181) (2025); Di Sipio and others, [*Addressing Popularity Bias in Third-Party Library Recommendations Using LLMs*](https://arxiv.org/abs/2501.10313) (2025) | Models fall back on the best-known libraries | A model's suggestions are judged like any other, and cannot push out the best answer found without it |
| Wang and others, [*The Unreliable Progress Bar*](https://arxiv.org/abs/2609.08589) (2026) | Models report their own progress badly | Progress is Scout's own count |
| Beurer-Kellner and others, [*Design Patterns for Securing LLM Agents against Prompt Injections*](https://arxiv.org/abs/2506.08837) (2025) | Text from outside can carry instructions | A README can only be quoted. The model has no tools, and its output cannot start a search after it has read one |
| Dean and Barroso, *The Tail at Scale* (2013) | A page is as slow as its slowest request | A late reply is asked for a second time after 1.8 s |

## Measurements

**The queries.** 263 searches made by rule from five lists other people curate (awesome-go, awesome-python, awesome-rust, awesome-nodejs, awesome-selfhosted). The text is the list's own section description, and the right answers are the repositories filed there. The lists are incomplete, so a good repository they miss counts as wrong: read the figures as a floor. Ten short texts occur twice.

They were split in two halves before anything was tuned. Settings were chosen on one half. **The other half was used twice:** once when the engine was first finished, and once for the final build after four later changes, chosen on the tuning half and on the search page's own examples. Both runs gave the same score for written needs (0.279).

| Held-out half | | Today | Scout, no AI |
|---|---|---|---|
| Written needs (55) | nDCG@10 | 0.015 | **0.279** |
| | right one in the first five | 5% | **76%** |
| | nothing found | 33% | 0% |
| Alternatives (8) | nDCG@10 | 0.201 | **0.603** |
| | right one in the first five | 50% | 75% |
| Keywords (68) | nDCG@10 | 0.150 | **0.192** |
| | right one in the first five | 47% | 54% |

nDCG@10 is 1 when every right repository is at the top and 0 when none is found.

**Why three words.** The search page asks Scout from three words on. With one or two words people mostly type a name, and exact search is right for that.

| Words typed (held-out half) | Searches | Exact search, first five | Scout, first five |
|---|---|---|---|
| 2 | 40 | 48% | 48% |
| 3 or more | 88 | 22% | **72%** |

**The everyday list.** 24 needs with the answers any developer would expect, written down by the agent; for 22 of them before seeing any result. The list exists because the curated lists cannot say whether the project everybody knows is missing. Exact search had one of the expected projects in its first five for 4 of them, Scout for 23, and in first place for 17. The other two had shown a fault, which was then fixed. Without them it is 21 of 22, before the fix and after it. The one Scout misses is "self-hosted password manager": it lists KeePassXC and LessPass, and not Vaultwarden.

**With an AI model planning.** 12 tuning needs with a free model: the first five were right for 78% instead of 67%, and nDCG@10 rose from 0.210 to 0.293. That is a small sample from an earlier build. Asked for repositories they knew, the models gave 70 names, of which 32 were wrong; Scout found the real project behind 15 of those.

**Speed and cost.** Measured one at a time from a home connection, with nothing remembered: 6.5 s in the middle, and 33 requests to GitHub at one point each. A search the same server copy answered in the last ten minutes takes about half a second and costs nothing. The time on Vercel is not known yet.

## What is still wrong

- **Scout cannot tell when it is wrong.** (Since SCOUT-WEAK-001, 2026-12-25, it says so when nothing of the kind exists: [nothing-fits.md](nothing-fits.md). A wrong answer that uses the right words still goes unnoticed.) The best fit it reports was compared with whether the answer was right, and there was no useful relation. "A lightweight mobile OS in Swift", which probably does not exist, gets eight iPhone apps and libraries, presented as if they fitted.
- **It knows only what repositories say about themselves.** FastAPI does not call itself a library "for building RESTful APIs", so without a model Scout does not find it for that sentence. For 60% of the tuning needs the best-known project of the list was not among the eight. This is what a model or an own index would add.
- **Six seconds is slow** beside the second or so of exact search. The page shows exact matches meanwhile.
- **Rules read English.** Other languages reach the search as unknown words.
- **A README is searched for words, not understood.** "Does it work without Docker?" is answered only when the README says so.
- **The guard checks names, links, numbers and quotations, not meaning.** A false sentence with a true quotation can pass. For questions about one repository the quotation must be about the question; that closes the case that was seen, not every case.
- **Not tested:** the streams through Vercel, a real signed-in account, Gemini, and load.

## What to do next

In order of use for the effort. The first two need the owner.

1. **Switch it on** (`docs/cutover.md`, "Switching Scout on"): the search page first, then the chat.
2. **Choose the models.** A key with a real daily allowance, set in `SEFGH_AI_LADDER`. The free allowance used for these tests is about 50 requests a day, too little for visitors.
3. **Ask people.** A "Was this what you needed?" under Scout's list, stored without the person's name, would replace guesses about quality with numbers. It needs a table, so a migration the owner approves.
4. **Remember good answers.** The same needs come back. Storing which repositories answered a need, for a day, makes the second visitor's search instant and is the first step towards an own index.
5. **Build the index RESEARCH-002 designed**, starting with the 455,000 repositories that have more than 100 stars, or the 62,000 with more than 1,000. It finds what words cannot, and only it can fix the FastAPI case without a model.
6. **Remove or fill the empty menus** (R-008, R-313, R-315). A control that does nothing costs trust in the ones that work. Done in SCOUT-002, except the six "Coming soon" entries, which the owner keeps.

## Repeating the measurements

```text
export GITHUB_PUBLIC_READ_TOKEN=...            # a token without scopes
node scripts/scout-benchmark.mjs --out=/tmp/scout --baseline
cd backend
go run ./cmd/scoutbench -queries /tmp/scout/queries.json -answers /tmp/scout/answers.gob
go run ./cmd/scoutbench -queries /tmp/scout/queries.json -ask "a terminal file manager"
```

The lists change, so the figures will too. The script rebuilds the exact queries of 2026-12-24, halves included, from that day's lists. Use the tuning half for changes, and the test half for one look at the end.
