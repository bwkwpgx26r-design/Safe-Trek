export const addMinutes = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);
export const minutesBetween = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 60_000;
