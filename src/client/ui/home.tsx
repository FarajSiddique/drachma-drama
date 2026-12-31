import { useState } from "preact/hooks";
import { parse } from "valibot";
import { CreatedRoom, MAX_NAME, ROOM_CODE_LENGTH, isRoomCode } from "../../shared/protocol.ts";
import { write } from "../storage.ts";

interface Props {
  /** Room code from an invite link. */
  invite: string | null;
  name: string;
  onEnter: (code: string, name: string) => void;
}

export function Home({ invite, name: saved, onEnter }: Props) {
  const [name, setName] = useState(saved);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function enter(room: string): void {
    write("name", name.trim());
    onEnter(room, name.trim());
  }
  async function create(): Promise<void> {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/rooms", { method: "POST" });
      if (!response.ok) throw new Error(`status ${response.status}`);
      enter(parse(CreatedRoom, await response.json()).code);
    } catch {
      setError("Could not create a room. Check your connection and try again.");
      setBusy(false);
    }
  }
  const named = name.trim().length > 0;

  return (
    <main class="home" style={{ backgroundImage: "url(/boards/olympus.webp)" }}>
      <div class="panel">
        <h1>Drachma Drama</h1>
        <p>Claim shrines, charge tolls and bankrupt your friends before the gods get bored.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (invite) enter(invite);
            else void create();
          }}
        >
          <label>
            Your name
            <input
              value={name}
              maxLength={MAX_NAME}
              autocomplete="nickname"
              onInput={(e) => setName(e.currentTarget.value)}
            />
          </label>
          <button type="submit" class="primary" disabled={!named || busy}>
            {invite ? `Join room ${invite}` : "Create a room"}
          </button>
        </form>
        {!invite && (
          <form
            class="join"
            onSubmit={(e) => {
              e.preventDefault();
              if (isRoomCode(code)) enter(code);
              else setError(`Room codes are ${ROOM_CODE_LENGTH} letters with no vowels.`);
            }}
          >
            <label>
              Or join with a code
              <input
                class="code"
                value={code}
                maxLength={ROOM_CODE_LENGTH}
                autocomplete="off"
                onInput={(e) => setCode(e.currentTarget.value.toUpperCase())}
              />
            </label>
            <button type="submit" disabled={!named || code.length !== ROOM_CODE_LENGTH}>
              Join
            </button>
          </form>
        )}
        <p class="error" role="alert">
          {error}
        </p>
      </div>
    </main>
  );
}
