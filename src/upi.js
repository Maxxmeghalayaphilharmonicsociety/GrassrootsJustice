const UPI_ID_PATTERN = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;

export function isValidUpiId(id) {
  return typeof id === "string" && UPI_ID_PATTERN.test(id.trim());
}

/**
 * Parse a user-entered amount. Returns { ok, value, error }.
 * Accepts "1,000", "1000", "1000.5" (rounded to paise).
 */
export function parseAmount(raw, { min, max }) {
  const cleaned = String(raw ?? "").replace(/[,\s₹]/g, "");
  if (cleaned === "") return { ok: false, error: `Enter an amount between ${formatINR(min)} and ${formatINR(max)}.` };
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return { ok: false, error: "Enter the amount in numbers only." };
  const value = Math.round(n * 100) / 100;
  if (value < min) return { ok: false, error: `The smallest contribution is ${formatINR(min)}.` };
  if (value > max) return { ok: false, error: `UPI allows up to ${formatINR(max)} per payment. Split larger gifts into several payments.` };
  return { ok: true, value };
}

/** Build a NPCI-style UPI deep link: upi://pay?pa=..&pn=..&am=..&cu=INR&tn=.. */
export function buildUpiUri({ upiId, payeeName, amount, note }) {
  if (!isValidUpiId(upiId)) throw new Error(`Invalid UPI ID: ${upiId}`);
  const params = [
    ["pa", upiId.trim()],
    ["pn", payeeName],
    ["am", Number(amount).toFixed(2)],
    ["cu", "INR"],
  ];
  if (note) params.push(["tn", note]);
  return "upi://pay?" + params.map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%40/g, "@")}`).join("&");
}

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
export function formatINR(n) {
  return "₹" + inr.format(n);
}
