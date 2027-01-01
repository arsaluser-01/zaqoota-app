export const PAKISTAN_TIME_ZONE = 'Asia/Karachi';

type Instant = string | number | Date;
const timeZone = PAKISTAN_TIME_ZONE;

export const pakistanDate = (at: Instant, options?: Intl.DateTimeFormatOptions) =>
  new Date(at).toLocaleDateString('en-PK', { ...options, timeZone });

export const pakistanDateTime = (at: Instant, options?: Intl.DateTimeFormatOptions) =>
  new Date(at).toLocaleString('en-PK', { ...options, timeZone });

/** Calendar day in Pakistan as YYYY-MM-DD, for date inputs and report periods. */
export const pakistanDay = (at: Instant = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at));
