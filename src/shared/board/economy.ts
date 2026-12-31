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
} as const;
