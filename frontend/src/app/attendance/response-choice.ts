import type { ResponseInput, ResponseStatus } from '../api/types';

/** What a person can say to a pre-training: «dabei», «nicht dabei» or «vielleicht» (ANM-14, E-191). */
export type PreTrainingChoice = NonNullable<ResponseInput['preTraining']>;

/** Key of a choice, for test IDs (`response-<key>`) and the pressed state. */
export type ChoiceKey =
  | 'attending'
  | 'with-pre-training'
  | 'practice-only'
  | 'declined'
  | 'maybe'
  | 'maybe-pre-training'
  | 'maybe-practice';

/** The three ways «vielleicht» goes for a practice with a pre-training (E-191). */
export type MaybeKey = 'maybe' | 'maybe-pre-training' | 'maybe-practice';

/** One response a person can give with one tap: a button of `my-response`, a radio of the dialog on behalf. */
export interface ResponseChoice {
  key: ChoiceKey;
  status: ResponseInput['status'];
  /** Only for a practice with a pre-training: «dabei» says in the same tap whether with or without it (ANM-14). */
  preTraining?: PreTrainingChoice;
  icon: string;
  /** `data-kind`: the colour of the chosen button. */
  kind: 'attending' | 'declined' | 'maybe';
}

const ATTENDING: ResponseChoice = { key: 'attending', status: 'ATTENDING', icon: 'check', kind: 'attending' };
const WITH_PRE_TRAINING: ResponseChoice = {
  key: 'with-pre-training',
  status: 'ATTENDING',
  preTraining: 'ATTENDING',
  icon: 'check-check',
  kind: 'attending',
};
const PRACTICE_ONLY: ResponseChoice = {
  key: 'practice-only',
  status: 'ATTENDING',
  preTraining: 'DECLINED',
  icon: 'check',
  kind: 'attending',
};
const DECLINED: ResponseChoice = { key: 'declined', status: 'DECLINED', icon: 'x', kind: 'declined' };
const MAYBE: ResponseChoice = { key: 'maybe', status: 'MAYBE', icon: 'circle-help', kind: 'maybe' };
/** «vielleicht» at both, said so for the pre-training too, so that an earlier «nicht dabei» to it goes (E-191). */
const MAYBE_BOTH: ResponseChoice = { ...MAYBE, preTraining: 'MAYBE' };
/** Only the pre-training «vielleicht»: «dabei» at the practice (E-191). */
const MAYBE_PRE_TRAINING: ResponseChoice = {
  key: 'maybe-pre-training',
  status: 'ATTENDING',
  preTraining: 'MAYBE',
  icon: 'circle-help',
  kind: 'maybe',
};
/** Only the practice «vielleicht»: «nicht dabei» at the pre-training (E-191). */
const MAYBE_PRACTICE: ResponseChoice = {
  key: 'maybe-practice',
  status: 'MAYBE',
  preTraining: 'DECLINED',
  icon: 'circle-help',
  kind: 'maybe',
};

/**
 * The choices of an event: three, or four for a practice with a pre-training (ANM-14), in the order of the square:
 * «Mit Vortraining», «Haupttraining», «Nicht dabei», «Vielleicht».
 */
export function responseChoices(hasPreTraining: boolean): ResponseChoice[] {
  return hasPreTraining ? [WITH_PRE_TRAINING, PRACTICE_ONLY, DECLINED, MAYBE_BOTH] : [ATTENDING, DECLINED, MAYBE];
}

/**
 * What «vielleicht» stands for at a practice with a pre-training, as the dialog after «Vielleicht» asks (E-191):
 * both, only the pre-training (then «dabei» at the practice) or only the practice (then not at the pre-training).
 */
export function maybeChoices(): ResponseChoice[] {
  return [MAYBE_BOTH, MAYBE_PRE_TRAINING, MAYBE_PRACTICE];
}

/** Every answer of the dialog on behalf (ANM-16): for a practice with a pre-training the three of «vielleicht» too. */
export function onBehalfChoices(hasPreTraining: boolean): ResponseChoice[] {
  return hasPreTraining
    ? [WITH_PRE_TRAINING, PRACTICE_ONLY, DECLINED, ...maybeChoices()]
    : responseChoices(false);
}

/** One of the three «vielleicht» (E-191). */
export function isMaybe(key: ChoiceKey | null): key is MaybeKey {
  return key === 'maybe' || key === 'maybe-pre-training' || key === 'maybe-practice';
}

/** A response as the API sends it: `preTraining` is missing for an event without a pre-training. */
interface Given {
  status: ResponseStatus;
  preTraining?: ResponseStatus;
}

/**
 * The choice a response stands for. `null` while nothing is chosen: the response is pending, or the person is
 * «dabei» and has not said yet whether with the pre-training (it was added later, or someone answered elsewhere).
 */
export function chosenKey(response: Given): ChoiceKey | null {
  if (response.status === 'DECLINED') return 'declined';
  if (response.status === 'MAYBE') return response.preTraining === 'DECLINED' ? 'maybe-practice' : 'maybe';
  if (response.status !== 'ATTENDING') return null;
  if (response.preTraining === undefined) return 'attending';
  if (response.preTraining === 'ATTENDING') return 'with-pre-training';
  if (response.preTraining === 'MAYBE') return 'maybe-pre-training';
  return response.preTraining === 'DECLINED' ? 'practice-only' : null;
}

/** «dabei» at a practice whose pre-training is still unanswered (ANM-14): the person is asked to choose. */
export function preTrainingOpen(response: Given): boolean {
  return response.status === 'ATTENDING' && response.preTraining !== undefined && chosenKey(response) === null;
}

/** What the request says: the status, and for a practice with a pre-training whether with it. */
export function choiceInput(choice: ResponseChoice): Pick<ResponseInput, 'status' | 'preTraining'> {
  return choice.preTraining ? { status: choice.status, preTraining: choice.preTraining } : { status: choice.status };
}

/**
 * Whether «nicht dabei» after this response notifies the coaches: a late cancellation, i.e. from «dabei» once the
 * response deadline has passed (BEN-02, ANM-10), or a called-up player of a published call-up (BEN-04, AUF-26).
 * Then the reason is asked before saving, so that it is in the notification (E-156).
 */
export function declineNotifies(
  previous: ResponseStatus,
  now: string | undefined,
  deadline: string | null | undefined,
  calledUp: boolean,
): boolean {
  if (previous === 'DECLINED') return false;
  if (calledUp) return true;
  return previous === 'ATTENDING' && !!now && !!deadline && Date.parse(now) >= Date.parse(deadline);
}

/**
 * «dabei» after the response deadline: changing now counts as a late cancellation (ANM-10), so the response says it
 * quietly beforehand (E-180). «now» is the backend's.
 */
export function lateCancellationAhead(
  status: ResponseStatus,
  now: string | undefined,
  deadline: string | null | undefined,
): boolean {
  return status === 'ATTENDING' && !!now && !!deadline && Date.parse(now) >= Date.parse(deadline);
}
