const { env } = require('../config/env');

function isValidTimeZone(tz) {
  if (typeof tz !== 'string' || !tz.trim()) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

async function getBusinessTimezone(db) {
  const fallback = isValidTimeZone(env.appTimezone)
    ? env.appTimezone
    : 'Asia/Kolkata';

  try {
    const settings = await db.collection('appsettings').findOne({});
    const configured = settings?.preferences?.timezone;
    return isValidTimeZone(configured) ? configured : fallback;
  } catch {
    return fallback;
  }
}

function getDatePartsInTimeZone(date, timeZone) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const parts = formatter.formatToParts(date);
  const map = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
  return map;
}

function getTimeZoneOffsetMs(date, timeZone) {
  const parts = getDatePartsInTimeZone(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

function zonedMidnightToUtc(year, month, day, timeZone) {
  const utcGuess = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  const offsetFirst = getTimeZoneOffsetMs(utcGuess, timeZone);
  const candidate = new Date(utcGuess.getTime() - offsetFirst);
  const offsetSecond = getTimeZoneOffsetMs(candidate, timeZone);
  if (offsetSecond !== offsetFirst) {
    return new Date(utcGuess.getTime() - offsetSecond);
  }
  return candidate;
}

function getDayBoundsUtc(referenceDate, timeZone) {
  const parts = getDatePartsInTimeZone(referenceDate, timeZone);
  const startUtc = zonedMidnightToUtc(
    parts.year,
    parts.month,
    parts.day,
    timeZone
  );
  const nextDayRef = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1));
  const endUtc = zonedMidnightToUtc(
    nextDayRef.getUTCFullYear(),
    nextDayRef.getUTCMonth() + 1,
    nextDayRef.getUTCDate(),
    timeZone
  );

  return {
    startUtc,
    endUtc,
    dateKey: `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(
      parts.day
    ).padStart(2, '0')}`,
  };
}

function parseYmd(value) {
  const [year, month, day] = value.split('-').map(Number);
  return { year, month, day };
}

function getDateRangeBoundsUtc(fromStr, toStr, timeZone) {
  let startUtc = null;
  let endExclusiveUtc = null;

  if (fromStr) {
    const { year, month, day } = parseYmd(fromStr);
    startUtc = zonedMidnightToUtc(year, month, day, timeZone);
  }

  if (toStr) {
    const { year, month, day } = parseYmd(toStr);
    const nextDayRef = new Date(Date.UTC(year, month - 1, day + 1));
    endExclusiveUtc = zonedMidnightToUtc(
      nextDayRef.getUTCFullYear(),
      nextDayRef.getUTCMonth() + 1,
      nextDayRef.getUTCDate(),
      timeZone
    );
  }

  return { startUtc, endExclusiveUtc };
}

module.exports = {
  isValidTimeZone,
  getBusinessTimezone,
  getDayBoundsUtc,
  getDateRangeBoundsUtc,
};
