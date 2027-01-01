// Amounts on screen are whole numbers. A part of a kilogram is never counted until it is a
// whole one, so nothing looks affordable, full or finished before it is.
const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export const wholeOf = n => Math.floor((n || 0) + 1e-6);
export const whole = n => format.format(wholeOf(n));

// A rate is rounded, because it is never spent. A slow one is not nothing.
export const pace = n => (n > 0.05 && n < 0.5 ? 'under 1' : format.format(Math.round(n || 0)));
