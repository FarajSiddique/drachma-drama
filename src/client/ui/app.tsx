import { signal } from "@preact/signals";
import { isRoomCode } from "../../shared/protocol.ts";
import { read } from "../storage.ts";
import { Home } from "./home.tsx";
import { Lobby } from "./lobby.tsx";

const codeInUrl = (): string | null => {
  const code = /^\/r\/([^/]+)$/.exec(location.pathname)?.[1]?.toUpperCase();
  return code && isRoomCode(code) ? code : null;
};
const code = signal(codeInUrl());
const name = signal(read("name") ?? "");
addEventListener("popstate", () => (code.value = codeInUrl()));

function open(next: string | null): void {
  history.pushState(null, "", next ? `/r/${next}` : "/");
  code.value = next;
}

export function App() {
  // Someone opening an invite link still has to pick a name first.
  if (!code.value || !name.value) {
    return (
      <Home
        invite={code.value}
        name={name.value}
        onEnter={(room, as) => {
          name.value = as;
          if (room !== code.value) open(room);
        }}
      />
    );
  }
  return <Lobby key={code.value} code={code.value} name={name.value} onLeave={() => open(null)} />;
}
