import { useEffect, useRef } from "preact/hooks";

interface Props {
  title: string;
  text: string;
  yes: string;
  onYes: () => void;
  onNo: () => void;
}

export function Ask({ title, text, yes, onYes, onNo }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog ref={dialog} class="ask" onClose={onNo} aria-labelledby="ask-title">
      <h2 id="ask-title">{title}</h2>
      <p>{text}</p>
      <div>
        <button type="button" onClick={onNo}>
          Keep playing
        </button>
        <button type="button" class="primary" onClick={onYes}>
          {yes}
        </button>
      </div>
    </dialog>
  );
}
