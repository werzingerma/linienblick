import { deadline, evaluate, minute, warning, fetchCommute } from '../shared/commute.js';
import { restore } from '../backend/network.ts';

type Ride = { a: { dep: number } };
export type State = { previous?: Ride; sent?: string };
export type Config = NonNullable<ReturnType<typeof restore>>;
export function activeWindow(goal: string, until: number, now: number) {
  return goal ? !!deadline(goal, now) : until > now;
}

export function decide(
  config: Config,
  data: Awaited<ReturnType<typeof fetchCommute>>,
  now: number,
  state: State,
) {
  const decision = evaluate(config, data, now);
  const previous = state.previous && state.previous.a.dep > now - minute ? state.previous : null;
  const alert = warning(config, data, decision, previous);
  // A late start alone is not a service disruption. Once the planned departure has
  // passed don't send a new "you're late" notification every time the timetable advances.
  const onlyLateStart =
    alert?.id.startsWith('late') && decision.scheduled && decision.scheduled.end > data.limit!;
  return {
    previous: decision.choice,
    notice: alert && alert.id !== state.sent && !onlyLateStart ? alert : null,
  };
}
