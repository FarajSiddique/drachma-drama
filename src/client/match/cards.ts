import type { Action } from "../../shared/board/actions.ts";
import { ECONOMY } from "../../shared/board/economy.ts";
import {
  living,
  robbable,
  shrineAt,
  shrinesOf,
  type BoonId,
  type FateId,
  type MatchState,
  type Phase,
} from "../../shared/board/match.ts";
import { shrineWorth, templeCost, toll, type Shrine } from "../../shared/board/spaces.ts";
import { HEROES, type Seat } from "../../shared/heroes.ts";
import { NAMES } from "../../shared/names.ts";
import { BOON_MARKS, GODS, HERO_GLYPHS, type Glyph } from "./icons.ts";
import { isMe, nameOf, possessive, whose } from "./people.ts";
import { shrineName } from "./story.ts";

export interface Card {
  title: string;
  text: string;
  glyph: Glyph;
  color: string;
  facts: readonly (readonly [string, string | number])[];
  options: readonly Option[];
  /** Set when shrines are picked one by one, until they cover this much. */
  owed?: number;
}
export interface Option {
  label: string;
  hint: string;
  tag?: string;
  glyph?: Glyph;
  color?: string;
  action: Action;
  /** Only for shrines being handed over. */
  space?: number;
}

const BOON_TEXT: Record<BoonId, string> = {
  gold: `Gain ${ECONOMY.boons.gold} now.`,
  swift: `Your next roll moves you ${ECONOMY.boons.swift} extra spaces.`,
  wrath: `Add ${ECONOMY.boons.wrath} to your next duel roll.`,
  ward: "Use it on any one toll to pay nothing.",
};
export const FATE_TEXT: Record<FateId, string> = {
  lose: `The boatman wants his coin. Pay ${ECONOMY.fates.lose}.`,
  gain: `A grateful soul hands over ${ECONOMY.fates.gain}.`,
  tithe: `Every rival pays ${ECONOMY.fates.tithe}.`,
  swap: "Trade places with a rival somewhere else on the board.",
  carry: `Carried ${ECONOMY.fates.carry} spaces on.`,
};

/** The toll this shrine would charge if `owner` held it, now and as a temple. */
export function tolls(match: MatchState, space: number, owner: Seat): { now: number; temple: number } {
  const at = (level: 1 | 2): number => {
    const shrine: Shrine = { ...shrineAt(match, space), owner, level };
    return toll(shrine, match.spaces.with(space, shrine), match.round);
  };
  return { now: at(shrineAt(match, space).level), temple: at(2) };
}

export const godOf = (match: MatchState, space: number): { glyph: Glyph; color: string } =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- spaces.ts only makes sides 0 to 3
  GODS[match.board][shrineAt(match, space).side as Seat];

const hero = (seat: Seat): { glyph: Glyph; color: string } => ({
  glyph: HERO_GLYPHS[HEROES[seat].id],
  color: HEROES[seat].color,
});
const holds = (match: MatchState, seat: Seat): readonly [string, number] => [
  isMe(seat) ? "You hold" : `${nameOf(seat)} holds`,
  match.players[seat].money,
];
/** Picks the words for whoever is choosing, or for everyone watching them. */
const words = (seat: Seat, mine: string, theirs: string): string => (isMe(seat) ? mine : theirs);

/** What the player has to choose, worded for whoever is looking. Null for a roll, and for a trade: see `trade.tsx`. */
export function cardFor(match: MatchState, seat: Seat): Card | null {
  const { phase } = match;
  switch (phase.kind) {
    case "buy":
      return buyCard(match, seat, phase.space);
    case "raise":
      return raiseCard(match, seat, phase.space);
    case "toll":
      return tollCard(match, seat, phase);
    case "rob":
      return {
        title: words(seat, "Rob a rival", `${nameOf(seat)} is robbing someone`),
        text: words(
          seat,
          `Take up to ${ECONOMY.thief}. They do not get a say.`,
          `They take up to ${ECONOMY.thief} from whoever they pick.`,
        ),
        glyph: "thief",
        color: "#ffb35c",
        facts: [],
        options: robbable(match).map((s) => rivalOption(match, s, { kind: "rob", seat: s })),
      };
    case "gift":
      return {
        title: words(seat, "Pick who gets your prize", `${nameOf(seat)} gives away the prize`),
        text: words(seat, "Shades cannot hold money.", "Shades cannot hold money, so a rival gets it."),
        glyph: "wreath",
        color: "#fff1d8",
        facts: [["Prize", phase.amount]],
        options: living(match).map((s) => rivalOption(match, s, { kind: "gift", seat: s })),
      };
    case "boon":
      return {
        title: words(seat, "Choose a boon", `${nameOf(seat)} is choosing a boon`),
        text: "The gods are listening. Only one will answer.",
        glyph: "boon",
        color: "#7dffc0",
        facts: [],
        options: phase.offer.map((boon) => ({
          label: NAMES.boons[boon],
          hint: BOON_TEXT[boon],
          ...BOON_MARKS[boon],
          action: { kind: "boon", boon },
        })),
      };
    case "debt":
      return debtCard(match, seat, phase);
    case "roll":
    case "trade":
    case "minigame":
    case "over":
      return null;
  }
}

const rivalOption = (match: MatchState, seat: Seat, action: Action): Option => ({
  label: isMe(seat) ? "You" : nameOf(seat),
  hint: String(match.players[seat].money),
  ...hero(seat),
  action,
});

function buyCard(match: MatchState, seat: Seat, space: number): Card {
  const shrine = shrineAt(match, space);
  const { now, temple } = tolls(match, space, seat);
  const god = NAMES.boards[match.board].gods[shrine.side] ?? "";
  const rise = Math.round((ECONOMY.fullSetToll - 1) * 100);
  return {
    title: shrineName(match, space),
    text: words(
      seat,
      `Claim it and rivals who stop here owe you. Hold all three of ${possessive(god)} shrines and their tolls rise by ${rise}%.`,
      `Nobody owns it. If ${nameOf(seat)} claims it, anyone who stops here owes them.`,
    ),
    ...godOf(match, space),
    facts: [["Toll", now], ["As a temple", temple], holds(match, seat)],
    options: [
      { label: "Claim", hint: String(shrine.price), action: { kind: "claim" } },
      { label: "Leave it", hint: "", action: { kind: "pass" } },
    ],
  };
}

function raiseCard(match: MatchState, seat: Seat, space: number): Card {
  const { now, temple } = tolls(match, space, seat);
  return {
    title: words(seat, "Raise a temple", `${nameOf(seat)} can raise a temple`),
    text: `${shrineName(match, space)} would become a temple with a higher toll.`,
    ...godOf(match, space),
    facts: [["Toll now", now], ["As a temple", temple], holds(match, seat)],
    options: [
      { label: "Raise it", hint: String(templeCost(shrineAt(match, space))), action: { kind: "raise" } },
      { label: "Not now", hint: "", action: { kind: "pass" } },
    ],
  };
}

function tollCard(match: MatchState, seat: Seat, { owner, amount, space }: Extract<Phase, { kind: "toll" }>): Card {
  const options: Option[] = [
    { label: "Pay", hint: String(amount), action: { kind: "pay" } },
    { label: "Duel", hint: `Pay 0 or ${amount * 2}`, action: { kind: "duel" } },
  ];
  if (match.players[seat].boons.includes("ward")) {
    options.push({ label: `Use ${NAMES.boons.ward}`, hint: "Pay 0", action: { kind: "ward" } });
  }
  return {
    title: isMe(seat)
      ? `You owe ${nameOf(owner)} ${amount}`
      : `${nameOf(seat)} owes ${isMe(owner) ? "you" : nameOf(owner)} ${amount}`,
    text: words(
      seat,
      `Pay the toll, or fight for it. Win the duel and you pay nothing. Lose and you owe ${amount * 2}.`,
      `They stopped at ${whose(owner)} shrine to ${NAMES.boards[match.board].gods[shrineAt(match, space).side] ?? ""}.`,
    ),
    ...hero(owner),
    facts: [holds(match, seat), holds(match, owner)],
    options,
  };
}

function debtCard(match: MatchState, seat: Seat, { creditor, amount }: Extract<Phase, { kind: "debt" }>): Card {
  const to = creditor === null ? "the bank" : isMe(creditor) ? "you" : nameOf(creditor);
  return {
    title: words(seat, `You still owe ${to} ${amount}`, `${nameOf(seat)} still owes ${to} ${amount}`),
    text: words(
      seat,
      "Your money is gone. Pick shrines to hand over. You get no change.",
      "Their money is gone, so they are picking shrines to hand over.",
    ),
    ...(creditor === null ? { glyph: "fates", color: "#c9b2ff" } : hero(creditor)),
    facts: [],
    options: shrinesOf(match, seat).map((space) => {
      const shrine = shrineAt(match, space);
      return {
        label: NAMES.boards[match.board].gods[shrine.side] ?? "",
        hint: String(shrineWorth(shrine)),
        ...(shrine.level === 2 && { tag: "Temple" }),
        ...godOf(match, space),
        action: { kind: "handOver", spaces: [space] },
        space,
      };
    }),
    owed: amount,
  };
}
