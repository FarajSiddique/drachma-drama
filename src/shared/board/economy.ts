/** Every number that decides how harsh a match is. Tune here and nowhere else. */
export const ECONOMY = {
  rounds: 10,
  dice: 2,
  startMoney: 400,
  passGate: 50,
  /** Toll as a share of the shrine's price, before the other multipliers. */
  tollRate: 0.35,
  tollScale: 3,
  /** Added to the toll multiplier after each round: 1, 1.2, 1.4 and so on. */
  tollGrowth: 0.2,
  templeToll: 2,
  fullSetToll: 1.5,
  /** Cost of raising a shrine to a temple, as a share of its price. */
  templeCost: 0.8,
  minigamePrizes: [100, 50, 25, 0],
  /** Money in a trade goes up in steps of this. Every other amount in a match is a multiple of it too. */
  tradeStep: 5,
  /** Taken at the thieves' crossing. */
  thief: 60,
  /** `carry` is spaces, the rest is money. */
  fates: { lose: 50, gain: 70, tithe: 25, carry: 2 },
  /** Money now, extra spaces on the next roll, and pips added in the next duel. */
  boons: { gold: 90, swift: 3, wrath: 2 },
  /** How bots play. It changes how harsh a match is, because bots also cover for players who drop. */
  bot: {
    /** Money a bot keeps back when it buys a shrine or raises a temple. */
    keepAfterShrine: 30,
    keepAfterTemple: 60,
    /** The smallest toll worth spending a ward on. */
    wardFrom: 100,
    /** Chance of a duel when nothing else calls for one. */
    gamble: 0.2,
    /** A bot may offer a trade once in this many rounds. */
    offerEvery: 3,
  },
} as const;
