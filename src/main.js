import "./styles.css";
import QRCode from "qrcode";
import { campaign } from "./config.js";
import { buildUpiUri, parseAmount, formatINR, isValidUpiId } from "./upi.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Plumbing diagram ---------------------------------------------------- */
const steps = {
  broken: [
    ["Money stays at the top", "State and Union funds sit with Shillong Secretariat departments. No formula decides how they are shared."],
    ["Departments hold the tap", "DCA and the Finance Department must approve spending under Rule 4. The three councils’ budgets add up to under 3% of state spending."],
    ["Royalties and grants leak", "Paragraph 9 royalty shares are left to negotiation, and Article 275(1) tribal grants are spent by state departments, not the councils."],
    ["Councils and villages run dry", "ADC salaries fall into arrears, Iewduh has no civic budget, and West Khasi Hills, the poorest district, grew poorer."],
  ],
  fixed: [
    ["The Act sets the formula", "Enforcing Act No. 4 of 2012 sets up the Commission, which recommends a share for separate ADC accounts. We propose the 40-40-20 formula."],
    ["Secretariat checks, fast", "Officers verify rates and PFMS entries within 15 working days, with no power to veto projects."],
    ["Councils decide and build", "The elected ADC Executive gives final sanction; 80% of funds are locked for capital works."],
    ["Villages sign off", "Headmen, Nokmas and Dollois receive an honorarium and co-sign a social audit before any contractor is paid."],
  ],
};

function initPlumbing() {
  const fig = $(".plumbing");
  const list = $("#plumbing-steps");
  const buttons = $$(".segmented button", fig);

  const render = (mode) => {
    fig.dataset.state = mode;
    buttons.forEach((b) => {
      const on = b.dataset.mode === mode;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    list.replaceChildren(
      ...steps[mode].map(([title, text]) => {
        const li = document.createElement("li");
        const strong = document.createElement("strong");
        strong.textContent = title;
        li.append(strong, text);
        return li;
      })
    );
  };

  buttons.forEach((b, i) => {
    b.addEventListener("click", () => render(b.dataset.mode));
    b.addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      const next = buttons[(i + (e.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length];
      render(next.dataset.mode);
      next.focus();
    });
  });

  render("broken");
}

/* Accordion: expand / collapse all ------------------------------------ */
function initAccordion() {
  $$("[data-accordion]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const open = btn.dataset.accordion === "open";
      $$(".accordion details").forEach((d) => (d.open = open));
    })
  );
}

/* Devolution simulator ------------------------------------------------ */
const STATE_BUDGET_CR = 32023;
const cr = (n) => formatINR(Math.round(n)) + " Cr";

function tween(el, from, to, fmt) {
  if (reduceMotion || from === to) {
    el.textContent = fmt(to);
    return;
  }
  const start = performance.now();
  const dur = 320;
  cancelAnimationFrame(el._raf);
  const step = (t) => {
    const p = Math.min(1, (t - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(from + (to - from) * eased);
    if (p < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}

function initSimulator() {
  const slider = $("#pool-slider");
  const out = $("#pool-out");
  const share = $("#pool-share");
  const values = $$(".sim-bars strong[data-k]");
  let prev = Number(slider.value);

  const update = () => {
    const pool = Number(slider.value);
    tween(out, prev, pool, (n) => formatINR(Math.round(n)) + " crore");
    share.textContent = ((pool / STATE_BUDGET_CR) * 100).toFixed(1) + "%";
    values.forEach((el) => {
      const k = Number(el.dataset.k);
      tween(el, prev * k, pool * k, cr);
    });
    slider.setAttribute("aria-valuetext", formatINR(pool) + " crore a year");
    prev = pool;
  };

  slider.addEventListener("input", update);
  update();
}

/* Contribution panel --------------------------------------------------- */
function toast(msg) {
  let el = $(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    document.body.append(el);
  }
  el.textContent = msg;
  el.classList.add("is-on");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("is-on"), 2200);
}

function initContribute() {
  const chipsEl = $("#amount-chips");
  const input = $("#amount-input");
  const errorEl = $("#amount-error");
  const field = input.closest(".custom");
  const canvas = $("#qr");
  const qrWrap = $(".qr-wrap");
  const openBtn = $("#upi-open");
  const payAmount = $("#pay-amount");
  const limits = { min: campaign.minAmount, max: campaign.maxAmount };

  // Static details
  $("#upi-id").textContent = campaign.upiId;
  $("#payee").textContent = campaign.payeeName;
  $("#raised").textContent = formatINR(campaign.raised);
  $("#goal").textContent = formatINR(campaign.goal);
  const pct = Math.min(100, Math.round((campaign.raised / campaign.goal) * 100));
  const track = $(".meter-track");
  track.setAttribute("aria-valuenow", String(pct));
  track.setAttribute("aria-valuetext", `${pct}% funded`);
  requestAnimationFrame(() => ($(".meter-fill").style.width = pct + "%"));

  const live = campaign.live && isValidUpiId(campaign.upiId);
  $("#testmode").hidden = live;
  if (!live) {
    openBtn.setAttribute("aria-disabled", "true");
    openBtn.addEventListener("click", (e) => {
      e.preventDefault();
      toast("Payments open once the verified UPI ID is published.");
    });
  }

  // Amount chips
  const chips = campaign.presetAmounts.map((amt) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = formatINR(amt);
    b.dataset.amount = String(amt);
    b.addEventListener("click", () => {
      input.value = String(amt);
      update();
    });
    chipsEl.append(b);
    return b;
  });

  let lastUri = "";
  async function update() {
    const res = parseAmount(input.value, limits);
    chips.forEach((c) => c.setAttribute("aria-pressed", String(res.ok && Number(c.dataset.amount) === res.value)));
    field.classList.toggle("has-error", !res.ok);
    errorEl.textContent = res.ok ? "" : res.error;
    input.setAttribute("aria-invalid", String(!res.ok));
    qrWrap.classList.toggle("is-stale", !res.ok);
    if (!res.ok) {
      payAmount.textContent = "—";
      return;
    }

    payAmount.textContent = formatINR(res.value);
    const uri = buildUpiUri({
      upiId: campaign.upiId,
      payeeName: campaign.payeeName,
      amount: res.value,
      note: campaign.note,
    });
    if (live) openBtn.href = uri;
    if (uri === lastUri) return;
    lastUri = uri;
    await QRCode.toCanvas(canvas, uri, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#1c2529", light: "#ffffff" },
    });
    canvas.setAttribute("aria-label", `UPI QR code to pay ${formatINR(res.value)} to ${campaign.payeeName}`);
    canvas.dataset.uri = uri;
  }

  input.addEventListener("input", update);
  input.value = String(campaign.defaultAmount);
  update();

  // Copy UPI ID
  $("#copy-upi").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(campaign.upiId);
      toast("UPI ID copied");
    } catch {
      const range = document.createRange();
      range.selectNodeContents($("#upi-id"));
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      toast("Press Ctrl+C or ⌘C to copy the selected UPI ID");
    }
  });
}

initPlumbing();
initAccordion();
initSimulator();
initContribute();
