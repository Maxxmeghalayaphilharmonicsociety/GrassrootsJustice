// Campaign settings. Edit these values; the page reads everything from here.
export const campaign = {
  // UPI payee. Replace with the fund's verified UPI ID before going live.
  upiId: "grassrootsjustice.legalfund@sbi",
  payeeName: "Grassroots Justice PIL Fund",
  note: "PIL legal fund",

  // While false, the page shows a test-mode notice above the QR code and the
  // "Pay with a UPI app" button is disabled. Set to true once upiId is verified.
  live: false,

  // Phase 1 fundraising progress, in rupees.
  raised: 42000,
  goal: 150000,

  presetAmounts: [500, 1000, 2500, 5000],
  defaultAmount: 500,
  minAmount: 10,
  maxAmount: 100000, // common per-transaction UPI limit
};
