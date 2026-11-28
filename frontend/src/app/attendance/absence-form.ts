import { TEXTS } from '../core/texts';

/** What the absence form holds before it is sent. Dates as `YYYY-MM-DD`. */
export interface AbsenceDraft {
  from: string;
  to: string;
  reason: string;
  note: string;
}

/**
 * Field errors the form finds itself before sending (ABS-02): missing days, a last day before the first (B12,
 * the same sentence as the backend) and «Anderes» without a note. Empty when the draft can be sent.
 */
export function absenceErrors(draft: AbsenceDraft): Record<string, string> {
  const s = TEXTS.absences;
  const errors: Record<string, string> = {};
  if (!draft.from) errors['from'] = s.fromMissing;
  if (!draft.to) errors['to'] = s.toMissing;
  else if (draft.from && draft.to < draft.from) errors['to'] = s.toBeforeFrom;
  if (draft.reason === 'OTHER' && !draft.note.trim()) errors['note'] = s.noteMissing;
  return errors;
}
