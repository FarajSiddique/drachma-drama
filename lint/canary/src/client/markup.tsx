export function Me({ players }: { players: string[] }) {
  return <button>{players[0]}</button>; // expect: button-has-type no-fixed-seat-tsx
}
