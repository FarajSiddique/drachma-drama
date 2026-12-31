import { worth, type MatchState } from "../../../shared/board/match.ts";
import { HEROES, type Seat } from "../../../shared/heroes.ts";
import { isMe, nameOf, who } from "../../match/people.ts";
import { Face } from "./icon.tsx";

interface Props {
  match: MatchState;
  /** Everyone from first place to last. */
  standings: readonly Seat[];
  /** Null for everyone but the host. */
  onLobby: (() => void) | null;
}

export function Results({ match, standings, onLobby }: Props) {
  const [winner] = standings;
  return (
    <section
      class="card results"
      aria-label="Results"
      style={{ "--c": winner === undefined ? undefined : HEROES[winner].color }}
    >
      {winner !== undefined && <h2>{isMe(winner) ? "You win" : `${nameOf(winner)} wins`}</h2>}
      <table>
        <thead>
          <tr>
            <th scope="col" colSpan={3}>
              Player
            </th>
            <th scope="col">Money</th>
            <th scope="col">Property</th>
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {standings.map((seat, place) => {
            const { money, outIn } = match.players[seat];
            return (
              <tr key={seat} style={{ "--c": HEROES[seat].color }}>
                <td class="place">{place + 1}</td>
                <td>
                  <Face seat={seat} />
                </td>
                <th scope="row">{who(seat)}</th>
                {outIn === null ? (
                  <>
                    <td>{money}</td>
                    <td>{worth(match, seat) - money}</td>
                    <td class="total">{worth(match, seat)}</td>
                  </>
                ) : (
                  <td colSpan={3}>Out in round {outIn}</td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {onLobby ? (
        <button type="button" class="big" onClick={onLobby}>
          Back to the lobby
        </button>
      ) : (
        <p>The host can take everyone back to the lobby for another match.</p>
      )}
    </section>
  );
}
