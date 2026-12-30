export type ReceiptDetails = {
  receiptNumber: string;
  planName: string;
  paidAt: string;
  amountPaise: number;
  paymentId: string;
};

export function formatReceiptAmount(amountPaise: number): string {
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
    throw new Error("Receipt amount is invalid.");
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(amountPaise / 100);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]!);
}

export function createReceiptHtml(receipt: ReceiptDetails): string {
  const amount = formatReceiptAmount(receipt.amountPaise);
  const paidAt = new Date(receipt.paidAt);
  if (!Number.isFinite(paidAt.getTime())) throw new Error("Receipt payment date is invalid.");

  return `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Pulse Club receipt</title>
    <style>
      body { color: #14142a; font: 16px Arial, sans-serif; margin: 48px auto; max-width: 640px; }
      h1 { color: #1b1e6b; } .row { border-bottom: 1px solid #ddd; display: flex; justify-content: space-between; padding: 14px 0; }
      .total { font-size: 20px; font-weight: bold; }
    </style>
  </head>
  <body>
    <h1>Pulse Club payment receipt</h1>
    <div class="row"><span>Receipt</span><strong>${escapeHtml(receipt.receiptNumber)}</strong></div>
    <div class="row"><span>Membership</span><strong>${escapeHtml(receipt.planName)}</strong></div>
    <div class="row"><span>Paid on</span><strong>${escapeHtml(paidAt.toLocaleString())}</strong></div>
    <div class="row"><span>Payment reference</span><strong>${escapeHtml(receipt.paymentId)}</strong></div>
    <div class="row total"><span>Total paid</span><strong>${escapeHtml(amount)}</strong></div>
  </body>
</html>`;
}
