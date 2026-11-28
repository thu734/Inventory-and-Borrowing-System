import { describe, expect, it } from 'vitest';
import * as rules from '../../src/modules/custodian/custodian.rules.ts';

// Looking up the export at runtime lets the pre-implementation run fail as an
// assertion, while the same tests exercise the real shared rule when present.
const getRule = () => {
  const rule = (rules as Record<string, unknown>).deriveLoanStatus;
  expect(rule, 'shared F-06 rule must be implemented').toBeTypeOf('function');
  return rule as (dueAt: Date, returnedAt: Date | null, now: Date) => { overdue: boolean; returnedLate: boolean | null };
};
const due = new Date('2026-11-24T03:00:00.000Z');
const at = (offset: number) => new Date(due.getTime() + offset);
describe('F-06 strict overdue and returned-late boundaries', () => {
  it.each([[-1, false], [0, false], [1, true]] as const)('TEST-F06-04 active now offset %i ms', (offset, overdue) => {
    expect(getRule()(due, null, at(offset))).toEqual({ overdue, returnedLate: null });
  });
  it.each([[-1, false], [0, false], [1, true]] as const)('TEST-F06-05 return offset %i ms', (offset, returnedLate) => {
    expect(getRule()(due, at(offset), at(1000))).toEqual({ overdue: false, returnedLate });
  });
});
