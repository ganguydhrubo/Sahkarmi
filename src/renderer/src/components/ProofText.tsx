import { type ProofWord, proofWord } from "./proof-words";

/** One of F1's sentences, loaded only when it is needed. */
export default function ProofText(props: { word: ProofWord; what?: string }) {
  return <>{proofWord(props.word, { what: props.what ?? "" })}</>;
}
