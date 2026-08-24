/**
 * Shared fee math — used by both the owner's Fee Management page and the
 * student's Fee Status page so "how much is due" is calculated identically
 * everywhere (and only needs fixing in one place).
 *
 * A fee structure can be:
 *  - 'one_time'  → the amount defined is the total amount due, once.
 *  - 'monthly'   → the amount defined is billed every calendar month
 *                  starting from `startDate`, and accumulates automatically
 *                  (e.g. ₹100/month, 5 months elapsed & unpaid → ₹500 due).
 *  - 'yearly'    → same idea, billed once every 12 months.
 *
 * A discount (see feeService.discountsForStudent) can apply either to one
 * specific fee structure, or to ALL of a student's fees (structureId left
 * blank/null), and is either a flat ₹ amount or a % of the accrued amount.
 */

// How many billing periods have elapsed (and are therefore due) for a
// recurring structure, counting the current/starting period as #1.
// `capDate`, when given, is the last date periods can accrue up to (used to
// stop a monthly structure from accruing past the academic session it
// belongs to) — periods are counted up to whichever of `now`/`capDate` is
// earlier. If the structure/override hasn't started yet, 0 periods are due.
export function periodsElapsed(frequency, startDate, now = new Date(), capDate = null) {
  if (frequency !== 'monthly' && frequency !== 'yearly') return 1;
  const start = startDate ? new Date(startDate) : null;
  if (!start || Number.isNaN(start.getTime())) return 1;
  if (start > now) return 0; // hasn't started yet (e.g. admission month not reached)

  const effectiveNow = capDate && now > capDate ? capDate : now;
  if (start > effectiveNow) return 0;

  if (frequency === 'monthly') {
    const months = (effectiveNow.getFullYear() - start.getFullYear()) * 12
      + (effectiveNow.getMonth() - start.getMonth())
      + (effectiveNow.getDate() >= start.getDate() ? 1 : 0);
    return Math.max(months, 1);
  }

  // yearly
  const years = (effectiveNow.getFullYear() - start.getFullYear())
    + (effectiveNow.getMonth() > start.getMonth()
      || (effectiveNow.getMonth() === start.getMonth() && effectiveNow.getDate() >= start.getDate()) ? 1 : 0);
  return Math.max(years, 1);
}

// Adds `months` calendar months to an ISO date string. Returns null if the
// date is missing/invalid.
export function addMonthsToDate(dateStr, months) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  d.setMonth(d.getMonth() + months);
  return d;
}

// The academic session a *monthly* structure belongs to always ends exactly
// 12 months after the structure's own start date — e.g. started March 2026
// → session ends March 2027 — regardless of any per-student start-date
// override (a student admitted mid-session still belongs to that same
// session and its fee stops accruing at the same session end). Yearly
// structures aren't capped this way, since one year already is the whole
// session; one-time fees don't recur at all.
export function sessionEndFor(structure) {
  if (!structure || structure.frequency !== 'monthly') return null;
  return addMonthsToDate(structure.startDate, 12);
}

// Total amount accrued so far for a structure (before discount/payments),
// capped at its own session end.
export function structureGrossAmount(structure, now = new Date()) {
  const n = periodsElapsed(structure.frequency, structure.startDate, now, sessionEndFor(structure));
  return Number(structure.amount || 0) * n;
}

// Total discount applicable to one student for one structure, given the
// gross amount accrued for that structure (percent discounts are computed
// against it; flat discounts are capped so they can't push due negative).
// 'override' entries are excluded here — they replace the per-period rate
// itself (see computeStructureDue) rather than subtracting from the total.
export function discountAmountFor(discounts, studentId, structureId, grossAmount) {
  const applicable = (discounts || []).filter((d) => (
    d.type !== 'override' && d.studentId === studentId && (!d.structureId || d.structureId === structureId)
  ));
  const total = applicable.reduce((sum, d) => (
    sum + (d.type === 'percent' ? (grossAmount * Number(d.value || 0)) / 100 : Number(d.value || 0))
  ), 0);
  return Math.min(total, grossAmount);
}

// A student-specific custom rate that replaces the structure's normal
// per-period amount entirely — e.g. the class-wide Play tuition is
// ₹100/month, but one specific student is set to ₹200/month or ₹80/month
// instead. Always tied to one specific fee structure (an override can't
// apply to "all fees" the way a discount can, since it's a replacement
// rate, not a subtraction).
export function overrideRateFor(discounts, studentId, structureId) {
  const found = (discounts || []).find((d) => (
    d.type === 'override' && d.studentId === studentId && d.structureId === structureId
  ));
  return found ? Number(found.value) : null;
}

// A student-specific custom *start month* for one fee structure — used when
// a student is admitted partway through a session, so their fee only
// starts accruing from their admission month instead of the structure's
// normal session-wide start date (e.g. the structure starts March, but this
// one student only owes from August onward — August through the session's
// March end is 8 months, not 12). Set via the owner's Discounts & custom
// rates section.
export function startOverrideFor(discounts, studentId, structureId) {
  const found = (discounts || []).find((d) => (
    d.type === 'start_override' && d.studentId === studentId && d.structureId === structureId
  ));
  return found?.startDate || null;
}

// Full breakdown for one student + one fee structure.
export function computeStructureDue({ structure, studentId, paid = 0, discounts = [], now = new Date() }) {
  const customStart = startOverrideFor(discounts, studentId, structure.id);
  const effectiveStart = customStart || structure.startDate;
  const capDate = sessionEndFor(structure);
  const periods = periodsElapsed(structure.frequency, effectiveStart, now, capDate);
  const override = overrideRateFor(discounts, studentId, structure.id);
  const perPeriodRate = override != null ? override : Number(structure.amount || 0);
  const gross = perPeriodRate * periods;
  const discount = discountAmountFor(discounts, studentId, structure.id, gross);
  const net = gross - discount;
  const rawDue = net - Number(paid || 0);
  const isRecurring = structure.frequency === 'monthly' || structure.frequency === 'yearly';
  return {
    periods,
    perPeriodRate,
    isCustomRate: override != null,
    isCustomStart: !!customStart,
    startDateUsed: effectiveStart,
    sessionEnd: capDate,
    gross,
    discount,
    net,
    paid: Number(paid || 0),
    due: rawDue > 0 ? rawDue : 0,
    isPaidUp: rawDue <= 0,
    // Recurring dues are, by definition, for periods that have already
    // elapsed — so any positive due on a recurring fee is overdue.
    isOverdue: isRecurring && rawDue > 0,
  };
}

// Same math as computeStructureDue, but for a transport-route assignment
// instead of a class-wide fee structure. Transport assignments are already
// one-per-student (unlike fee structures, which are shared across a whole
// class), so the "custom start month" and "custom rate" abilities don't
// need a separate discounts/override mechanism — they're just the
// assignment's own editable `amount` and `startDate` fields. Always billed
// monthly, and capped to its own 12-month session the same way.
export function computeTransportDue({ fee, paid = 0, now = new Date() }) {
  const structure = { id: fee.id, frequency: 'monthly', amount: fee.amount, startDate: fee.startDate };
  return computeStructureDue({ structure, studentId: fee.studentId, paid, discounts: [], now });
}
