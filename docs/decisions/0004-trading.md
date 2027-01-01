# 4. Trading shrines

**Decided:** 31 December 2026

- On your turn, before you roll, you may make one offer to one rival.
- Either side can include any mix of shrines and money, in steps of 5. Temples change hands as they stand. Gifts and lopsided trades are allowed.
- The rival has 30 seconds to accept, decline or counter. No answer means no.
- **One counter.** It may change anything on either side, but not who is trading, and it replaces the offer. The first player then has 30 seconds to accept or decline it.
- After any answer the player rolls, with a fresh 45 seconds. An offer cannot be taken back, and there is no second one that turn.
- Nobody can trade while they owe a debt, so a trade cannot be used to hide property from a creditor.
- Giving everything away does not put you out. Only a debt does ([decision 3](0003-match-rules.md)).

One offer per turn and the time limits keep the other two players from waiting long.

## What players see

- **Before agreeing,** both sides see every toll that changes, each set that is completed or broken up, and what each player is worth before and after. It is worked out by playing the trade on a copy of the match, so it cannot disagree with what then happens.
- **While an offer is being built,** everyone else sees that it is, but not what is in it. Once it is sent they see all of it, read only.
- **Building uses the normal 45 seconds.** If they run out the draft is lost and a bot rolls.

## Players who are away

- Nobody can send an offer to a player who is not connected.
- If either of them drops once an offer is sent, whatever is waiting for them stays open for its 30 seconds so they can come back to it. That includes a counter, so a short loss of connection does not cost anyone a trade.
- A bot covering for a player never offers, accepts or counters. It could give away something the player wanted to keep.

## Bots in empty seats

They all price a trade the same way (`src/shared/board/bot-trade.ts`): what they would have afterward, less what they have now. That counts money, property, and the tolls they can expect to collect and pay in the rounds that are left. So a shrine that completes your set costs more, because they will be paying you.

- They accept that price or better. Below it they counter with the same shrines and only the money changed, or decline if you could not pay it.
- They offer only for the last shrine of a set, at a price they would take in your place, and only if they come out ahead. Each bot may do so once in three rounds, and may trade with other bots.

In 20,000 simulated matches between bots there are 0.7 trades each. Bots never turn each other down, because they agree on what things are worth.
