import type { Item, OverdueItem } from "../../../../backend/src/model/types";
import { count, daysFrom, plusDays, shortDate, shortName } from "../../dates";
import { KINDS, type Kind } from "../../stages";
import { useTip } from "./Tip";

type Props = { late: OverdueItem[]; soon: Item[]; today: string; shows: (kind: Kind) => boolean; onPerson: (person: string) => void };

/** One dot per item, on the day it was due. Hollow dots are still to come. */
export function DueTimeline({ late, soon, today, shows, onPerson }: Props) {
  const { on, label } = useTip();
  const start = plusDays([...late, ...soon].reduce((first, i) => (i.dateDue! < first ? i.dateDue! : first), today), -1);
  const end = plusDays([...late, ...soon].reduce((last, i) => (i.dateDue! > last ? i.dateDue! : last), today), 1);
  const days = Array.from({ length: daysFrom(start, end) + 1 }, (_, n) => plusDays(start, n));
  const step = Math.max(1, Math.ceil(days.length / 7));

  return (
    <div className="flex h-full min-h-40 items-stretch">
      {days.map((day, n) => {
        const isToday = day === today;
        const fromToday = daysFrom(day, today);
        return (
          <div key={day} className={`flex min-w-0 flex-1 flex-col justify-end ${isToday ? "rounded-t-lg bg-raised" : ""}`}>
            <div className="flex flex-1 flex-col-reverse items-center gap-1 border-b border-grey pb-1.5">
              {late.filter((i) => i.dateDue === day).map((i) => (
                <button
                  key={i.id}
                  type="button"
                  aria-label={`${shortName(i.item)}, ${i.owedBy}, ${count(i.daysLate, "day")} late`}
                  onClick={() => onPerson(i.owedBy)}
                  {...on(<><strong className="block">{i.owedBy}</strong>{shortName(i.item)}<span className="block">{count(i.daysLate, "day")} late</span></>)}
                  className={`aspect-square w-[76%] max-w-6 rounded-full transition-opacity ${KINDS[i.stage].dot} ${shows(i.stage) ? "hover:ring-2 hover:ring-ink hover:ring-offset-1" : "opacity-15"}`}
                />
              ))}
              {soon.filter((i) => i.dateDue === day).map((i) => (
                <span
                  key={i.id}
                  tabIndex={0}
                  role="img"
                  aria-label={`${shortName(i.item)}, ${i.owedBy}, still to come`}
                  {...on(<><strong className="block">{i.owedBy}</strong>{shortName(i.item)}<span className="block">{isToday ? "Due today" : `Due ${shortDate(day)}`}</span></>)}
                  className="aspect-square w-[76%] max-w-6 rounded-full border-2 border-ink bg-paper"
                />
              ))}
            </div>
            <span className={`h-6 pt-1 text-center text-sm whitespace-nowrap ${isToday ? "font-bold" : "text-soft"}`}>
              <span className="inline-block w-0"><span className="inline-block -translate-x-1/2">{isToday ? "Today" : fromToday > step * 0.6 && n % step === 1 ? shortDate(day) : ""}</span></span>
            </span>
          </div>
        );
      })}
      {label}
    </div>
  );
}
