export const DEFAULT_BUSINESS_TIMEZONE = "Asia/Kolkata";

export function formatDateTimeInZone(
  isoString: string,
  timeZone: string = DEFAULT_BUSINESS_TIMEZONE
): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function getZoneParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }
  return map;
}

export function toDateTimeLocalInput(
  isoString: string,
  timeZone: string = DEFAULT_BUSINESS_TIMEZONE
): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const p = getZoneParts(date, timeZone);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function getDefaultScheduleInput(
  timeZone: string = DEFAULT_BUSINESS_TIMEZONE
): string {
  const target = new Date(Date.now() + 60 * 60 * 1000);
  target.setSeconds(0, 0);
  return toDateTimeLocalInput(target.toISOString(), timeZone);
}

export function dateTimeLocalToIsoUtc(
  localValue: string,
  timeZone: string = DEFAULT_BUSINESS_TIMEZONE
): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(
    localValue.trim()
  );
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);

  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const zoned = getZoneParts(utcGuess, timeZone);
  const zonedAsUtc = Date.UTC(
    Number(zoned.year),
    Number(zoned.month) - 1,
    Number(zoned.day),
    Number(zoned.hour),
    Number(zoned.minute),
    Number(zoned.second)
  );
  const offsetMs = zonedAsUtc - utcGuess.getTime();
  const corrected = new Date(utcGuess.getTime() - offsetMs);

  const verify = getZoneParts(corrected, timeZone);
  const verifyAsUtc = Date.UTC(
    Number(verify.year),
    Number(verify.month) - 1,
    Number(verify.day),
    Number(verify.hour),
    Number(verify.minute),
    Number(verify.second)
  );
  const secondOffset = verifyAsUtc - corrected.getTime();
  const finalDate =
    secondOffset !== offsetMs
      ? new Date(utcGuess.getTime() - secondOffset)
      : corrected;

  return finalDate.toISOString();
}

export type DateRangePreset =
  | "TODAY"
  | "LAST_7_DAYS"
  | "LAST_30_DAYS"
  | "THIS_MONTH";

function formatYmdUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDateRangePresetBounds(
  preset: DateRangePreset,
  timeZone: string = DEFAULT_BUSINESS_TIMEZONE
): { from: string; to: string } {
  const todayParts = getZoneParts(new Date(), timeZone);
  const y = Number(todayParts.year);
  const m = Number(todayParts.month);
  const d = Number(todayParts.day);
  const todayStr = `${todayParts.year}-${todayParts.month}-${todayParts.day}`;

  switch (preset) {
    case "TODAY":
      return { from: todayStr, to: todayStr };
    case "LAST_7_DAYS":
      return {
        from: formatYmdUtc(new Date(Date.UTC(y, m - 1, d - 6))),
        to: todayStr,
      };
    case "LAST_30_DAYS":
      return {
        from: formatYmdUtc(new Date(Date.UTC(y, m - 1, d - 29))),
        to: todayStr,
      };
    case "THIS_MONTH":
      return {
        from: `${todayParts.year}-${todayParts.month}-01`,
        to: todayStr,
      };
  }
}
