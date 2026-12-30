import { freeCancelUntil } from "@/lib/dates";
import { fill, type Dict } from "@/lib/i18n";

/**
 * The booking rules in three short lines, shown next to the advance so nothing comes as a surprise:
 * the advance confirms the stay, free cancellation until 15 days before arrival, after that the advance is kept.
 * `date` formats a day in the guest's language.
 */
export function BookingPolicy({ checkIn, today, pct, d, date }: { checkIn: string; today: string; pct: number; d: Dict; date: (day: string) => string }) {
  const t = d.booking;
  const until = freeCancelUntil(checkIn);
  const free = until >= today;
  return (
    <div className="policy">
      <b>{t.policyTitle}</b>
      <ul>
        <li>{fill(t.policyDeposit, { pct })}</li>
        {free ? (
          <>
            <li className="pfree">{fill(t.policyFree, { date: date(until) })}</li>
            <li>{t.policyAfter}</li>
          </>
        ) : (
          <li className="plate">{t.policyLate}</li>
        )}
      </ul>
    </div>
  );
}
