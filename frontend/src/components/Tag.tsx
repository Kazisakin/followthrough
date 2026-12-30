import { KINDS, type Kind } from "../stages";

export function Tag({ kind }: { kind: Kind }) {
  return <span title={KINDS[kind].hint} className="inline-flex items-center gap-2 whitespace-nowrap"><span aria-hidden className={`size-2.5 rounded-full ${KINDS[kind].dot}`} />{KINDS[kind].name}</span>;
}
