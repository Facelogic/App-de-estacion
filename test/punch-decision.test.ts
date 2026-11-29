/** What a punch means: the wireframe's cases ("Ventana de marcaje" and "Otros casos"). */
import { describe, expect, it } from 'vitest';
import { decideForcedExit, decidePunch } from '@/domain/attendance/punch-decision';
import type { WorkPeriod } from '@/domain/attendance/work-period';
import { formatDuration } from '@/domain/time/time';
import { CARMEN, ELENA, HUGO, JUAN, ROSA, YESTERDAY, at } from './helpers';

const open = (entryAt: number): WorkPeriod => ({ entryAt, exitAt: null, autoClosed: false });
const closed = (entryAt: number, exitAt: number): WorkPeriod => ({
  entryAt,
  exitAt,
  autoClosed: false,
});

describe('entries', () => {
  it('Juan enters at 07:24 for a 07:30 shift: on time', () => {
    expect(decidePunch(JUAN, [], at('07:24'))).toMatchObject({
      kind: 'ENTRY',
      lateMin: 0,
      autoClosed: null,
    });
  });

  it('Carmen enters at 07:43 with 10 minutes of tolerance: 3 minutes late (the tolerance is deducted)', () => {
    expect(decidePunch(CARMEN, [], at('07:43'))).toMatchObject({ kind: 'ENTRY', lateMin: 3 });
  });

  it('within the tolerance it is not late', () => {
    expect(decidePunch(CARMEN, [], at('07:40'))).toMatchObject({ kind: 'ENTRY', lateMin: 0 });
  });
});

describe('exits', () => {
  it('Juan leaves at 13:41: worked 6 h 17 min', () => {
    const d = decidePunch(JUAN, [open(at('07:24'))], at('13:41'));
    expect(d).toMatchObject({ kind: 'EXIT', entryWasYesterday: false });
    expect(d.kind === 'EXIT' && formatDuration(d.workedMin)).toBe('6 h 17 min');
  });

  it('Hugo, night shift: entered yesterday at 18:56, leaves at 07:04 with 30 min of break', () => {
    const d = decidePunch(HUGO, [open(at('18:56', YESTERDAY))], at('07:04'));
    expect(d).toMatchObject({ kind: 'EXIT', entryWasYesterday: true });
    expect(d.kind === 'EXIT' && formatDuration(d.workedMin)).toBe('11 h 38 min');
  });
});

describe('punches that do not register', () => {
  it('back before 10 minutes: already registered, with the minutes left', () => {
    expect(decidePunch(JUAN, [open(at('07:24'))], at('07:29'))).toEqual({
      kind: 'ALREADY_REGISTERED',
      entryAt: at('07:24'),
      waitMin: 5,
    });
  });

  it('a fixed shift with its entry and exit done: the workday is complete', () => {
    expect(decidePunch(JUAN, [closed(at('07:24'), at('13:41'))], at('14:20'))).toMatchObject({
      kind: 'DAY_COMPLETE',
      entryAt: at('07:24'),
      exitAt: at('13:41'),
    });
  });

  it('without a shift nothing is punched', () => {
    expect(decidePunch(ELENA, [], at('07:35'))).toEqual({ kind: 'NO_SHIFT' });
  });
});

describe('exit not punched yesterday', () => {
  it('it closed by itself 16 hours after the entry, and today starts a new entry', () => {
    const d = decidePunch(JUAN, [open(at('07:20', YESTERDAY))], at('07:22'));
    expect(d).toMatchObject({
      kind: 'ENTRY',
      lateMin: 0,
      autoClosed: { entryAt: at('07:20', YESTERDAY), closedAt: at('23:20', YESTERDAY) },
    });
  });

  it('a period auto-closed yesterday does not complete today', () => {
    const auto: WorkPeriod = {
      entryAt: at('07:20', YESTERDAY),
      exitAt: at('23:20', YESTERDAY),
      autoClosed: true,
    };
    expect(decidePunch(JUAN, [auto], at('07:22')).kind).toBe('ENTRY');
  });
});

describe('flexible shift', () => {
  it('alternates entry and exit, and adds up the hours of the day', () => {
    const morning = closed(at('06:00'), at('07:30'));
    expect(decidePunch(ROSA, [morning], at('08:00'))).toMatchObject({ kind: 'ENTRY', lateMin: 0 });
    const d = decidePunch(ROSA, [morning, open(at('08:00'))], at('10:15'));
    expect(d).toMatchObject({ kind: 'EXIT', workedMin: 135 });
    expect(d.kind === 'EXIT' && formatDuration(d.workedTodayMin)).toBe('3 h 45 min');
  });
});

describe('forced exit (door staff PIN)', () => {
  it('closes the period however short', () => {
    expect(decideForcedExit(JUAN, [open(at('07:24'))], at('07:31'))).toMatchObject({
      kind: 'EXIT',
      workedMin: 7,
    });
  });
});
