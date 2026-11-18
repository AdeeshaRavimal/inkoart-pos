import type { GRNHeader, GRNItem } from '../db';

export interface ReceiptLineItem {
  title: string;
  quantity: number;
  unit_price: number;
  discount_percent?: number;
  original_price?: number;
  is_special_discount?: boolean;
}

export interface ReceiptData {
  receipt_no: string;
  created_at: string;
  payment_type: string;
  total_amount: number;
  items: ReceiptLineItem[];
  subtotal?: number;
  bill_discount?: number;
  cash_tendered?: number;
  change_amount?: number;
  customer_name?: string;
  customer_phone?: string;
  points_earned?: number;
  points_balance?: number;
  previous_due?: number;
  credit_due_amount?: number;
}

export interface ActiveStoreProfile {
  store_name: string;
  tagline: string;
  address: string;
  phone: string;
  phone2?: string;
  email?: string;
  currency_symbol: string;
  receipt_footer: string;
  logo_data?: string | null;
}

let activeStoreProfile: ActiveStoreProfile = {
  store_name: 'Inkoart POS Store',
  tagline: 'Retail Point of Sale',
  address: '',
  phone: '',
  phone2: '',
  email: '',
  currency_symbol: 'Rs.',
  receipt_footer: 'Thank you for your business!',
  logo_data: null,
};

export function setReceiptStoreProfile(profile: Partial<ActiveStoreProfile>): void {
  activeStoreProfile = { ...activeStoreProfile, ...profile };
}

export function getReceiptStoreProfile(): ActiveStoreProfile {
  return activeStoreProfile;
}

function escapeHtml(s: string): string {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]!));
}

function money(n: number): string {
  return `Rs. ${Number(n).toFixed(2)}`;
}

/**
 * Builds an 80mm / 58mm Thermal Roll retail receipt and prints ONLY that receipt
 * by writing it into a hidden, dedicated iframe.
 */
export function printReceipt(data: ReceiptData): void {
  const date = new Date(data.created_at).toLocaleString('en-LK', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const isCredit = data.payment_type === 'CREDIT';

  const rows = data.items.map((item, index) => {
    const lineTotal = item.unit_price * item.quantity;
    const origPrice = Number(item.original_price ?? 0);
    const isReduced = origPrice > 0 && origPrice > item.unit_price;
    const hasDiscount = isReduced && ((item.discount_percent || 0) > 0 || item.is_special_discount);
    const originalLine = hasDiscount
      ? `<span class="strike">${money(origPrice * item.quantity)}</span>`
      : '';
    const discountNote = hasDiscount
      ? ` <span class="disc-pill">-${item.discount_percent ? `${item.discount_percent}%` : money((origPrice - item.unit_price) * item.quantity)}</span>`
      : '';

    return `
      <tr>
        <td class="col-desc">
          <div class="item-title">${index + 1}. ${escapeHtml(item.title)}</div>
          <div class="item-sub">${item.quantity} &times; ${money(item.unit_price)}${discountNote}</div>
        </td>
        <td class="col-total">${originalLine}${money(lineTotal)}</td>
      </tr>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Receipt ${escapeHtml(data.receipt_no)}</title>
<style>
  @page {
    size: 80mm auto;
    margin: 2mm;
  }
  * { box-sizing: border-box; }
  body {
    font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    width: 100%;
    max-width: 76mm;
    margin: 0 auto;
    padding: 2mm;
    color: #000000;
    font-size: 11px;
    line-height: 1.3;
    background: #ffffff;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .inv-header {
    text-align: center;
    border-bottom: 1px dashed #000000;
    padding-bottom: 6px;
    margin-bottom: 6px;
  }
  .inv-header h1 {
    font-size: 14px;
    font-weight: 800;
    margin: 0 0 2px 0;
    color: #000000;
    text-transform: uppercase;
    word-break: break-word;
  }
  .inv-header p {
    margin: 1px 0;
    color: #000000;
    font-size: 10px;
  }
  .inv-type-title {
    display: inline-block;
    font-size: 11px;
    font-weight: 800;
    margin: 5px 0 2px 0;
    padding: 2px 6px;
    border: 1px solid #000000;
    color: #000000;
    text-transform: uppercase;
  }
  .inv-number {
    font-family: monospace;
    font-size: 11px;
    font-weight: 700;
    color: #000000;
    margin: 2px 0 0 0;
  }

  .meta-container {
    border-bottom: 1px dashed #000000;
    padding-bottom: 5px;
    margin-bottom: 6px;
    font-size: 10px;
  }
  .meta-row {
    display: flex;
    justify-content: space-between;
    gap: 6px;
    margin: 1.5px 0;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 6px;
  }
  th {
    border-top: 1px solid #000000;
    border-bottom: 1px dashed #000000;
    padding: 3px 2px;
    font-size: 9.5px;
    font-weight: 800;
    text-transform: uppercase;
    text-align: left;
  }
  th.col-total {
    text-align: right;
  }
  td {
    border-bottom: 1px dotted #999999;
    padding: 4px 2px;
    vertical-align: top;
    font-size: 10.5px;
  }
  .col-desc {
    text-align: left;
    word-break: break-word;
  }
  .item-title {
    font-weight: 700;
    color: #000000;
  }
  .item-sub {
    font-family: monospace;
    font-size: 9.5px;
    color: #000000;
    margin-top: 1px;
  }
  .disc-pill {
    font-size: 9px;
    font-weight: 700;
    border: 1px solid #000000;
    padding: 0 3px;
  }
  .col-total {
    width: 28%;
    text-align: right;
    font-family: monospace;
    font-weight: 700;
    color: #000000;
    white-space: nowrap;
  }
  .strike {
    text-decoration: line-through;
    font-size: 9px;
    display: block;
    font-weight: 400;
  }

  .totals-box {
    border-top: 1px solid #000000;
    padding-top: 4px;
    margin-top: 4px;
  }
  .total-line {
    display: flex;
    justify-content: space-between;
    padding: 1.5px 0;
    font-size: 10.5px;
    color: #000000;
  }
  .total-line.grand {
    font-size: 13px;
    font-weight: 800;
    border-top: 1px dashed #000000;
    border-bottom: 1px solid #000000;
    padding: 4px 0;
    margin: 3px 0;
  }
  .total-line.credit-due {
    border: 1px dashed #000000;
    padding: 3px 4px;
    font-size: 11px;
    font-weight: 800;
    margin-top: 4px;
  }

  .inv-sign-block {
    margin-top: 14px;
    text-align: center;
    font-size: 9.5px;
  }
  .sign-line {
    border-top: 1px dashed #000000;
    padding-top: 3px;
    margin: 16px auto 0 auto;
    width: 75%;
  }

  .inv-footer {
    margin-top: 8px;
    text-align: center;
    border-top: 1px dashed #000000;
    padding-top: 6px;
    font-size: 9.5px;
    color: #000000;
  }
  .terms-note {
    font-size: 8.5px;
    margin-bottom: 3px;
  }
  .branding {
    font-size: 8.5px;
    font-weight: 700;
    margin-top: 4px;
  }
</style>
</head>
<body>
  <div class="inv-header">
    <h1>${escapeHtml(activeStoreProfile.store_name)}</h1>
    ${activeStoreProfile.tagline ? `<p>${escapeHtml(activeStoreProfile.tagline)}</p>` : ''}
    ${activeStoreProfile.address ? `<p>${escapeHtml(activeStoreProfile.address)}</p>` : ''}
    ${activeStoreProfile.phone ? `<p>Tel: <strong>${escapeHtml(activeStoreProfile.phone)}</strong></p>` : ''}
    <div class="inv-type-title">${isCredit ? 'CREDIT INVOICE' : 'RETAIL CASH RECEIPT'}</div>
    <p class="inv-number">${escapeHtml(data.receipt_no)}</p>
  </div>

  <div class="meta-container">
    <div class="meta-row">
      <span>Date:</span>
      <strong>${date}</strong>
    </div>
    <div class="meta-row">
      <span>Payment:</span>
      <strong>${escapeHtml(data.payment_type)}</strong>
    </div>
    <div class="meta-row">
      <span>Customer:</span>
      <strong>${data.customer_name ? escapeHtml(data.customer_name) : 'Walk-in Customer'}</strong>
    </div>
    ${data.customer_phone ? `
    <div class="meta-row">
      <span>Customer Tel:</span>
      <span>${escapeHtml(data.customer_phone)}</span>
    </div>` : ''}
  </div>

  <table>
    <thead>
      <tr>
        <th>Item / Qty &times; Price</th>
        <th class="col-total">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>

  <div class="totals-box">
    ${(data.bill_discount && data.bill_discount > 0) ? `
    <div class="total-line">
      <span>Subtotal:</span>
      <span style="font-family:monospace;">${money(data.subtotal ?? (data.total_amount + data.bill_discount))}</span>
    </div>
    <div class="total-line">
      <span>Bill Discount:</span>
      <span style="font-family:monospace;">-${money(data.bill_discount)}</span>
    </div>` : ''}

    <div class="total-line grand">
      <span>NET TOTAL:</span>
      <span style="font-family:monospace;">${money(data.total_amount)}</span>
    </div>

    ${(data.payment_type === 'CASH' && data.cash_tendered != null && data.cash_tendered > 0) ? `
    <div class="total-line">
      <span>Cash Tendered:</span>
      <span style="font-family:monospace;">${money(data.cash_tendered)}</span>
    </div>
    <div class="total-line" style="font-weight:700;">
      <span>Change Return:</span>
      <span style="font-family:monospace;">${money(data.change_amount ?? Math.max(0, data.cash_tendered - data.total_amount))}</span>
    </div>` : ''}

    ${(data.payment_type === 'CREDIT' && data.previous_due != null) ? `
    <div class="total-line">
      <span>Previous Balance:</span>
      <span style="font-family:monospace;">${money(data.previous_due)}</span>
    </div>
    <div class="total-line">
      <span>This Bill:</span>
      <span style="font-family:monospace;">${money(data.total_amount)}</span>
    </div>` : ''}

    ${(data.credit_due_amount != null && (data.credit_due_amount > 0 || isCredit)) ? `
    <div class="total-line credit-due">
      <span>${isCredit ? 'TOTAL CREDIT DUE:' : 'REMAINING CREDIT:'}</span>
      <span style="font-family:monospace;">${money(data.credit_due_amount)}</span>
    </div>` : ''}
  </div>

  ${isCredit ? `
  <div class="inv-sign-block">
    <div class="sign-line">Customer Signature</div>
  </div>` : ''}

  <div class="inv-footer">
    <div class="terms-note">Goods once sold can be exchanged within 7 days in original condition with this receipt.</div>
    <div style="font-weight: 700;">${escapeHtml(activeStoreProfile.receipt_footer || 'Thank you for your business!')}</div>
    <div class="branding">POS Software Powered by Inkoart &bull; inkoart.online</div>
  </div>

  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 150); };<` + `/script>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  // Clean up the iframe after the print dialog closes.
  iframe.contentWindow?.addEventListener('afterprint', () => {
    document.body.removeChild(iframe);
  });
  // Fallback cleanup in case afterprint doesn't fire.
  setTimeout(() => {
    if (iframe.parentNode) document.body.removeChild(iframe);
  }, 60000);
}

/**
 * Builds clean, professionally-formatted WhatsApp receipt text.
 */
export function buildWhatsAppReceiptText(data: ReceiptData): string {
  const date = new Date(data.created_at).toLocaleString();
  const itemsList = (data.items || [])
    .map(i => {
      const unitPrice = Number(i.unit_price ?? (i as any).selling_price ?? 0);
      const qty = Number(i.quantity ?? 1);
      const lineTotal = unitPrice * qty;
      const origPrice = Number(i.original_price ?? 0);
      const isReduced = origPrice > 0 && origPrice > unitPrice;
      const hasDiscount = isReduced && ((i.discount_percent || 0) > 0 || i.is_special_discount);

      if (hasDiscount) {
        const discountAmt = (origPrice - unitPrice) * qty;
        return `• ${i.title}  x${qty}  =  Rs. ${lineTotal.toFixed(2)}\n   (Special Discount: -Rs. ${discountAmt.toFixed(2)})`;
      }
      return `• ${i.title}  x${qty}  =  Rs. ${lineTotal.toFixed(2)}`;
    })
    .join('\n');

  let text = `*${activeStoreProfile.store_name}*\n${activeStoreProfile.address}${activeStoreProfile.phone ? ` (Tel: ${activeStoreProfile.phone})` : ''}\n----------------------------------------\n*INVOICE / RECEIPT: ${data.receipt_no}*\nDate: ${date}\nPayment: ${data.payment_type}\n`;

  if (data.customer_name) {
    text += `Customer: ${data.customer_name}${data.customer_phone ? ` (${data.customer_phone})` : ''}\n`;
  }

  text += `----------------------------------------\n*Items Purchased:*\n${itemsList}\n----------------------------------------\n*TOTAL: Rs. ${Number(data.total_amount || 0).toFixed(2)}*`;

  if (data.bill_discount && data.bill_discount > 0) {
    text += `\n(Discount Saved: Rs. ${Number(data.bill_discount).toFixed(2)})`;
  }

  if (data.payment_type === 'CASH' && data.cash_tendered && data.cash_tendered > data.total_amount) {
    text += `\nCash Received: Rs. ${Number(data.cash_tendered).toFixed(2)}`;
    text += `\nChange Returned: Rs. ${(data.change_amount ?? Math.max(0, data.cash_tendered - data.total_amount)).toFixed(2)}`;
  }

  if (data.payment_type === 'CREDIT' && data.previous_due != null) {
    text += `\nPrevious Due: Rs. ${Number(data.previous_due).toFixed(2)}`;
    text += `\nThis Bill: Rs. ${Number(data.total_amount).toFixed(2)}`;
  }

  if (data.credit_due_amount != null && (data.credit_due_amount > 0 || data.payment_type === 'CREDIT')) {
    const label = data.payment_type === 'CREDIT' ? 'TOTAL CREDIT DUE' : 'REMAINING CREDIT DUE';
    text += `\n----------------------------------------\n*${label}: Rs. ${Number(data.credit_due_amount).toFixed(2)}*`;
  }

  text += `\n\nThank you for shopping with us! Have a great day!`;

  return text;
}

/**
 * Generates an HTML5 Canvas of the invoice bill and returns its base64 PNG data URL.
 * Can be saved as a high-resolution PNG image or sent to customers via WhatsApp.
 */
export function generateBillImage(data: ReceiptData): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      const canvas = document.createElement('canvas');
      const width = 600;
      const rowHeight = 32;
      const hasCreditDue = data.credit_due_amount != null && (data.credit_due_amount > 0 || data.payment_type === 'CREDIT');
      const hasPrevDue = hasCreditDue && data.payment_type === 'CREDIT' && data.previous_due != null;
      const baseHeight = 560 + (hasCreditDue ? 50 : 0) + (hasPrevDue ? 30 : 0);
      const height = baseHeight + (data.items.length * rowHeight);

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas context not available'));

      // ── Background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);

      // ── Header Box
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, 0, width, 120);

      // Header Texts
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px "Segoe UI", sans-serif';
      ctx.fillText(activeStoreProfile.store_name, 24, 42);

      ctx.font = '13px "Segoe UI", sans-serif';
      ctx.fillStyle = '#bfdbfe';
      ctx.fillText(`${activeStoreProfile.address}${activeStoreProfile.phone ? `  •  Tel: ${activeStoreProfile.phone}` : ''}`, 24, 68);

      ctx.fillStyle = '#60a5fa';
      ctx.font = 'bold 12px "Segoe UI", sans-serif';
      ctx.fillText('INVOICE / RECEIPT', 24, 98);

      // Invoice info (Right aligned in header)
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px "Segoe UI", sans-serif';
      ctx.fillText(data.receipt_no, width - 24, 45);

      ctx.font = '12px "Segoe UI", sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(new Date(data.created_at).toLocaleString(), width - 24, 70);

      ctx.font = 'bold 12px "Segoe UI", sans-serif';
      ctx.fillStyle = '#93c5fd';
      ctx.fillText(`PAYMENT: ${data.payment_type}`, width - 24, 98);
      ctx.textAlign = 'left';

      // ── Customer & Loyalty Info (if available)
      let y = 145;
      if (data.customer_name) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(20, y - 18, width - 40, 48);
        ctx.strokeStyle = '#e2e8f0';
        ctx.strokeRect(20, y - 18, width - 40, 48);

        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 13px "Segoe UI", sans-serif';
        ctx.fillText(`Customer: ${data.customer_name} ${data.customer_phone ? `(${data.customer_phone})` : ''}`, 32, y + 2);

        if (data.points_balance !== undefined) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#7c3aed';
          ctx.font = 'bold 12px "Segoe UI", sans-serif';
          ctx.fillText(`Loyalty Points: ${data.points_balance} pts (+${data.points_earned || 0} earned)`, width - 32, y + 2);
          ctx.textAlign = 'left';
        }
        y += 50;
      }

      // ── Table Header
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(20, y, width - 40, 32);

      ctx.fillStyle = '#475569';
      ctx.font = 'bold 12px "Segoe UI", sans-serif';
      ctx.fillText('ITEM DESCRIPTION', 32, y + 21);
      ctx.textAlign = 'center';
      ctx.fillText('QTY', 360, y + 21);
      ctx.textAlign = 'right';
      ctx.fillText('PRICE', 460, y + 21);
      ctx.fillText('AMOUNT', width - 32, y + 21);
      ctx.textAlign = 'left';

      y += 35;

      // ── Table Rows
      data.items.forEach((item, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#fafafa';
        ctx.fillRect(20, y - 4, width - 40, rowHeight);

        ctx.fillStyle = '#1e293b';
        ctx.font = '13px "Segoe UI", sans-serif';
        const displayTitle = item.title.length > 34 ? item.title.slice(0, 32) + '...' : item.title;
        ctx.fillText(displayTitle, 32, y + 16);

        ctx.textAlign = 'center';
        ctx.fillText(String(item.quantity), 360, y + 16);

        ctx.textAlign = 'right';
        ctx.fillText(`Rs.${item.unit_price.toFixed(2)}`, 460, y + 16);
        ctx.font = 'bold 13px "Segoe UI", sans-serif';
        ctx.fillText(`Rs.${(item.unit_price * item.quantity).toFixed(2)}`, width - 32, y + 16);
        ctx.textAlign = 'left';

        y += rowHeight;
      });

      // ── Summary Box
      y += 15;
      ctx.strokeStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(width - 20, y);
      ctx.stroke();

      y += 20;
      if (data.subtotal && data.bill_discount && data.bill_discount > 0) {
        ctx.font = '13px "Segoe UI", sans-serif';
        ctx.fillStyle = '#64748b';
        ctx.fillText('Subtotal:', 340, y);
        ctx.textAlign = 'right';
        ctx.fillText(`Rs. ${data.subtotal.toFixed(2)}`, width - 32, y);
        ctx.textAlign = 'left';
        y += 22;

        ctx.fillStyle = '#dc2626';
        ctx.fillText('Bill Discount:', 340, y);
        ctx.textAlign = 'right';
        ctx.fillText(`- Rs. ${data.bill_discount.toFixed(2)}`, width - 32, y);
        ctx.textAlign = 'left';
        y += 22;
      }

      // Net Total
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 18px "Segoe UI", sans-serif';
      ctx.fillText('TOTAL AMOUNT:', 300, y + 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#1e3a8a';
      ctx.font = 'bold 22px "Segoe UI", sans-serif';
      ctx.fillText(`Rs. ${data.total_amount.toFixed(2)}`, width - 32, y + 8);
      ctx.textAlign = 'left';

      y += 35;
      if (data.payment_type === 'CASH' && data.cash_tendered && data.cash_tendered > data.total_amount) {
        ctx.font = '12px "Segoe UI", sans-serif';
        ctx.fillStyle = '#475569';
        ctx.fillText(`Cash Tendered: Rs. ${data.cash_tendered.toFixed(2)}`, 340, y);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#16a34a';
        ctx.fillText(`Change: Rs. ${(data.change_amount || 0).toFixed(2)}`, width - 32, y);
        ctx.textAlign = 'left';
        y += 25;
      }

      if (hasCreditDue) {
        if (hasPrevDue) {
          ctx.font = '12px "Segoe UI", sans-serif';
          ctx.fillStyle = '#64748b';
          ctx.fillText(`Previous Due: Rs. ${Number(data.previous_due).toFixed(2)}`, 340, y);
          ctx.textAlign = 'right';
          ctx.fillText(`This Bill: Rs. ${data.total_amount.toFixed(2)}`, width - 32, y);
          ctx.textAlign = 'left';
          y += 24;
        }

        y += 8;
        ctx.fillStyle = '#fef2f2';
        ctx.fillRect(20, y, width - 40, 36);
        ctx.strokeStyle = '#f87171';
        ctx.strokeRect(20, y, width - 40, 36);

        ctx.fillStyle = '#dc2626';
        ctx.font = 'bold 13px "Segoe UI", sans-serif';
        const label = data.payment_type === 'CREDIT' ? 'TOTAL DUE CREDIT BALANCE:' : 'REMAINING CREDIT BALANCE:';
        ctx.fillText(label, 32, y + 23);
        ctx.textAlign = 'right';
        ctx.font = 'bold 16px "Segoe UI", sans-serif';
        ctx.fillText(`Rs. ${Number(data.credit_due_amount).toFixed(2)}`, width - 32, y + 23);
        ctx.textAlign = 'left';
        y += 42;
      }

      // ── Footer
      y = height - 60;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, y, width, 60);

      ctx.fillStyle = '#475569';
      ctx.font = 'bold 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(activeStoreProfile.receipt_footer || 'Thank you for your business!', width / 2, y + 25);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px "Segoe UI", sans-serif';
      ctx.fillText('POS Software Powered by Inkoart • inkoart.online', width / 2, y + 44);

      resolve(canvas.toDataURL('image/png'));
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Prints a clean, professional Goods Received Note (GRN) / Delivery Voucher
 * via a hidden iframe formatted for A4 printing.
 */
export function printGRNVoucher(data: { header: GRNHeader; items: GRNItem[] }): void {
  const { header, items } = data;
  const dateStr = header.received_date ? header.received_date.split('-').reverse().join('/') : '—';
  const dueDateStr = header.due_date ? header.due_date.split('-').reverse().join('/') : '—';
  const totalQty = items.reduce((sum, item) => sum + (item.received_qty || 0), 0);
  const totalRetail = items.reduce((sum, item) => sum + (item.received_qty * (item.selling_price || 0)), 0);

  const itemRows = items.map((item, idx) => `
    <tr>
      <td style="text-align: center; color: #64748b;">${idx + 1}</td>
      <td style="font-family: monospace; font-size: 11px;">${escapeHtml(item.barcode)}</td>
      <td style="font-weight: 600;">${escapeHtml(item.title)}</td>
      <td style="text-align: center; font-weight: bold;">${item.received_qty}</td>
      <td style="text-align: right;">${money(item.unit_cost)}</td>
      <td style="text-align: right; font-weight: bold;">${money(item.total_cost)}</td>
      <td style="text-align: right; color: #1e40af;">${item.selling_price > 0 ? money(item.selling_price) : '—'}</td>
    </tr>
  `).join('');

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>GRN ${escapeHtml(header.grn_number)}</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  body {
    font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    color: #0f172a;
    background: #fff;
    margin: 0;
    padding: 0;
    font-size: 13px;
    line-height: 1.4;
  }
  .header-container {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-bottom: 2px solid #0f172a;
    padding-bottom: 12px;
    margin-bottom: 14px;
  }
  .company h1 {
    font-size: 20px;
    margin: 0 0 4px 0;
    font-weight: 800;
    text-transform: uppercase;
    color: #1e3a8a;
  }
  .company p {
    margin: 0;
    color: #475569;
    font-size: 12px;
  }
  .doc-title {
    text-align: right;
  }
  .doc-title h2 {
    font-size: 18px;
    margin: 0 0 2px 0;
    color: #0f172a;
    font-weight: 800;
    letter-spacing: 0.5px;
  }
  .doc-title p {
    margin: 0;
    font-size: 12px;
    color: #64748b;
  }
  .meta-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 10px 14px;
    margin-bottom: 16px;
  }
  .meta-item .label {
    font-size: 10px;
    text-transform: uppercase;
    color: #64748b;
    font-weight: 700;
    letter-spacing: 0.5px;
    margin-bottom: 2px;
  }
  .meta-item .value {
    font-size: 13px;
    font-weight: 600;
    color: #0f172a;
  }
  table.items-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 16px;
  }
  table.items-table th {
    background: #f1f5f9;
    color: #334155;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    padding: 8px 10px;
    border: 1px solid #cbd5e1;
    text-align: left;
  }
  table.items-table td {
    padding: 7px 10px;
    border: 1px solid #e2e8f0;
    font-size: 12px;
  }
  table.items-table tr:nth-child(even) {
    background: #f8fafc;
  }
  .summary-container {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 28px;
  }
  .notes-box {
    width: 55%;
    font-size: 11px;
    color: #475569;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 8px 12px;
    background: #fafafa;
  }
  .totals-table {
    width: 38%;
    border-collapse: collapse;
  }
  .totals-table td {
    padding: 5px 8px;
    font-size: 12px;
  }
  .totals-table tr.grand-row td {
    border-top: 2px solid #0f172a;
    font-weight: 800;
    font-size: 14px;
    color: #1e3a8a;
  }
  .signatures {
    display: flex;
    justify-content: space-between;
    margin-top: 40px;
    padding-top: 10px;
  }
  .sig-block {
    width: 28%;
    text-align: center;
  }
  .sig-line {
    border-top: 1px dashed #64748b;
    margin-bottom: 6px;
    height: 1px;
  }
  .sig-label {
    font-size: 11px;
    font-weight: 600;
    color: #334155;
  }
  .sig-sub {
    font-size: 9px;
    color: #94a3b8;
  }
</style>
</head>
<body>
  <div class="header-container">
    <div class="company">
      <h1>${escapeHtml(activeStoreProfile.store_name)}</h1>
      <p>${escapeHtml(activeStoreProfile.address)}${activeStoreProfile.phone ? ` • Tel: ${escapeHtml(activeStoreProfile.phone)}` : ''}</p>
    </div>
    <div class="doc-title">
      <h2>GOODS RECEIVED NOTE (GRN)</h2>
      <p>Official Stock Inward & Delivery Voucher</p>
    </div>
  </div>

  <div class="meta-grid">
    <div class="meta-item">
      <div class="label">GRN Number</div>
      <div class="value" style="font-family: monospace; font-weight: 800; color: #1e40af;">${escapeHtml(header.grn_number)}</div>
    </div>
    <div class="meta-item">
      <div class="label">Received Date</div>
      <div class="value">${dateStr}</div>
    </div>
    <div class="meta-item">
      <div class="label">Supplier</div>
      <div class="value">${escapeHtml(header.supplier_name || 'Walk-in / Direct')}</div>
    </div>
    <div class="meta-item">
      <div class="label">Supplier Invoice / DN #</div>
      <div class="value" style="font-family: monospace; font-weight: 700;">${escapeHtml(header.supplier_invoice_no || '—')}</div>
    </div>
    <div class="meta-item">
      <div class="label">Payment Type</div>
      <div class="value">${header.payment_type}</div>
    </div>
    <div class="meta-item">
      <div class="label">Payment Status</div>
      <div class="value">${header.status}${header.payment_type === 'CREDIT' && header.due_date ? ` (Due: ${dueDateStr})` : ''}</div>
    </div>
    <div class="meta-item">
      <div class="label">Total Units Received</div>
      <div class="value">${totalQty} units (${items.length} items)</div>
    </div>
    <div class="meta-item">
      <div class="label">Grand Total Cost</div>
      <div class="value" style="color: #1e3a8a;">${money(header.total_amount)}</div>
    </div>
  </div>

  <table class="items-table">
    <thead>
      <tr>
        <th style="width: 32px; text-align: center;">#</th>
        <th style="width: 120px;">Barcode</th>
        <th>Item Description</th>
        <th style="width: 70px; text-align: center;">Qty</th>
        <th style="width: 100px; text-align: right;">Unit Cost</th>
        <th style="width: 120px; text-align: right;">Total Cost</th>
        <th style="width: 110px; text-align: right;">Retail Price</th>
      </tr>
    </thead>
    <tbody>
      ${itemRows}
    </tbody>
  </table>

  <div class="summary-container">
    <div class="notes-box">
      <strong>Notes / Remarks:</strong>
      <p style="margin: 4px 0 0 0;">${header.notes ? escapeHtml(header.notes) : 'Stock received in good condition and added to inventory.'}</p>
    </div>
    <table class="totals-table">
      <tr>
        <td style="color: #64748b;">Total Received Quantity:</td>
        <td style="text-align: right; font-weight: bold;">${totalQty}</td>
      </tr>
      <tr>
        <td style="color: #64748b;">Total Retail Value:</td>
        <td style="text-align: right; font-weight: 600; color: #1e40af;">${money(totalRetail)}</td>
      </tr>
      <tr class="grand-row">
        <td>TOTAL COST VALUE:</td>
        <td style="text-align: right;">${money(header.total_amount)}</td>
      </tr>
    </table>
  </div>

  <div class="signatures">
    <div class="sig-block">
      <div class="sig-line"></div>
      <div class="sig-label">Received By (Store Keeper)</div>
      <div class="sig-sub">Date & Signature</div>
    </div>
    <div class="sig-block">
      <div class="sig-line"></div>
      <div class="sig-label">Checked & Approved By</div>
      <div class="sig-sub">Management Signature</div>
    </div>
    <div class="sig-block">
      <div class="sig-line"></div>
      <div class="sig-label">Supplier / Delivery Rep</div>
      <div class="sig-sub">Handover Confirmation</div>
    </div>
  </div>

  <div style="margin-top: 25px; text-align: center; font-size: 10px; color: #94a3b8;">
    Generated on ${new Date().toLocaleString()} • ${escapeHtml(activeStoreProfile.store_name)} POS System &bull; Powered by inkoart.online
  </div>

  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 200); };<` + `/script>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  iframe.contentWindow?.addEventListener('afterprint', () => {
    document.body.removeChild(iframe);
  });
  setTimeout(() => {
    if (iframe.parentNode) document.body.removeChild(iframe);
  }, 60000);
}

export interface ReturnReceiptData {
  return_no: string;
  receipt_no: string;
  created_at: string;
  refund_method: string;
  reason: string;
  total_refund: number;
  items: Array<{
    title: string;
    quantity: number;
    unit_price: number;
    refund_amount: number;
  }>;
}

/**
 * Prints an 80mm / 58mm Thermal Roll Sales Return & Refund Voucher.
 */
export function printReturnReceipt(data: ReturnReceiptData): void {
  const date = new Date(data.created_at).toLocaleString('en-LK', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const rows = data.items.map((item, index) => `
    <tr>
      <td class="col-desc">
        <div class="item-title">${index + 1}. ${escapeHtml(item.title)}</div>
        <div class="item-sub">${item.quantity} &times; ${money(item.unit_price)}</div>
      </td>
      <td class="col-total">${money(item.refund_amount)}</td>
    </tr>
  `).join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Return Voucher - ${escapeHtml(data.return_no)}</title>
  <style>
    @page {
      size: 80mm auto;
      margin: 2mm;
    }
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      width: 100%;
      max-width: 76mm;
      margin: 0 auto;
      padding: 2mm;
      font-size: 11px;
      line-height: 1.3;
      color: #000000;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .voucher-header {
      text-align: center;
      border-bottom: 1px dashed #000000;
      padding-bottom: 6px;
      margin-bottom: 6px;
    }
    .voucher-header h1 {
      font-size: 14px;
      font-weight: 800;
      margin: 0 0 2px 0;
      color: #000000;
      text-transform: uppercase;
      word-break: break-word;
    }
    .voucher-header p {
      margin: 1px 0;
      color: #000000;
      font-size: 10px;
    }
    .voucher-title {
      display: inline-block;
      font-size: 10.5px;
      font-weight: 800;
      color: #000000;
      text-transform: uppercase;
      border: 1px solid #000000;
      padding: 2px 6px;
      margin: 5px 0 2px 0;
    }
    .voucher-number {
      font-family: monospace;
      font-size: 11px;
      font-weight: 700;
      color: #000000;
      margin: 2px 0 0 0;
    }

    .meta-container {
      border-bottom: 1px dashed #000000;
      padding-bottom: 5px;
      margin-bottom: 6px;
      font-size: 10px;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      gap: 6px;
      margin: 1.5px 0;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 6px;
    }
    th {
      border-top: 1px solid #000000;
      border-bottom: 1px dashed #000000;
      padding: 3px 2px;
      font-size: 9.5px;
      font-weight: 800;
      text-transform: uppercase;
      text-align: left;
    }
    th.col-total { text-align: right; }
    td {
      border-bottom: 1px dotted #999999;
      padding: 4px 2px;
      vertical-align: top;
      font-size: 10.5px;
    }
    .col-desc { text-align: left; word-break: break-word; }
    .item-title { font-weight: 700; color: #000000; }
    .item-sub { font-family: monospace; font-size: 9.5px; color: #000000; margin-top: 1px; }
    .col-total { width: 30%; text-align: right; font-family: monospace; font-weight: 700; color: #000000; white-space: nowrap; }

    .totals-box {
      border-top: 1px solid #000000;
      border-bottom: 1px solid #000000;
      padding: 4px 0;
      margin-top: 4px;
    }
    .total-line {
      display: flex;
      justify-content: space-between;
      font-size: 12.5px;
      font-weight: 800;
      color: #000000;
    }

    .sign-block {
      margin-top: 14px;
      text-align: center;
      font-size: 9.5px;
    }
    .sign-line {
      border-top: 1px dashed #000000;
      padding-top: 3px;
      margin: 18px auto 0 auto;
      width: 80%;
    }

    .footer {
      margin-top: 10px;
      text-align: center;
      border-top: 1px dashed #000000;
      padding-top: 6px;
      font-size: 9px;
      color: #000000;
    }
  </style>
</head>
<body>
  <div class="voucher-header">
    <h1>${escapeHtml(activeStoreProfile.store_name)}</h1>
    ${activeStoreProfile.tagline ? `<p>${escapeHtml(activeStoreProfile.tagline)}</p>` : ''}
    ${activeStoreProfile.address ? `<p>${escapeHtml(activeStoreProfile.address)}</p>` : ''}
    ${activeStoreProfile.phone ? `<p>Tel: <strong>${escapeHtml(activeStoreProfile.phone)}</strong></p>` : ''}
    <div class="voucher-title">SALES RETURN / CREDIT NOTE</div>
    <p class="voucher-number">${escapeHtml(data.return_no)}</p>
  </div>

  <div class="meta-container">
    <div class="meta-row">
      <span>Orig. Receipt:</span>
      <strong>${escapeHtml(data.receipt_no)}</strong>
    </div>
    <div class="meta-row">
      <span>Date:</span>
      <strong>${date}</strong>
    </div>
    <div class="meta-row">
      <span>Refund Method:</span>
      <strong style="text-transform:uppercase;">${escapeHtml(data.refund_method)}</strong>
    </div>
    <div class="meta-row">
      <span>Reason:</span>
      <span>${data.reason ? escapeHtml(data.reason) : 'Customer Return'}</span>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Returned Item / Qty</th>
        <th class="col-total">Refund</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>

  <div class="totals-box">
    <div class="total-line">
      <span>TOTAL REFUND PAID:</span>
      <span style="font-family:monospace;">${money(data.total_refund)}</span>
    </div>
  </div>

  <div class="sign-block">
    <div class="sign-line">Customer Signature (Refund Ack.)</div>
    <div class="sign-line">Cashier / Authorized Signatory</div>
  </div>

  <div class="footer">
    Items returned to stock &bull; Official Refund Voucher<br>
    <strong>POS Software Powered by Inkoart &bull; inkoart.online</strong>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 150);
    };
  </script>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  iframe.contentWindow?.addEventListener('afterprint', () => {
    document.body.removeChild(iframe);
  });
  setTimeout(() => {
    if (iframe.parentNode) document.body.removeChild(iframe);
  }, 60000);
}

// ── Daily Shift Close & Z-Report 80mm / 58mm Thermal Roll Printing ──────────

export interface ZReportData {
  closing_date: string;
  closed_at: string;
  opening_balance: number;
  pos_cash_sales: number;
  customer_debt_collected: number;
  supplier_cash_paid: number;
  expenses: number;
  other_in: number;
  other_out: number;
  expected_cash: number;
  counted_cash: number;
  variance: number;
  card_sales?: number;
  credit_sales?: number;
  total_gross_sales?: number;
  pos_sales_count: number;
  denominations?: Record<string, number>;
  notes?: string;
}

export function printZReport(data: ZReportData): void {
  const isMatch = Math.abs(data.variance) < 0.01;
  const isSurplus = data.variance > 0.01;
  const varianceStatus = isMatch
    ? 'EXACT MATCH (Balanced)'
    : isSurplus
      ? `SURPLUS (+${money(data.variance)})`
      : `SHORTAGE (-${money(Math.abs(data.variance))})`;

  let denomGrid = '';
  if (data.denominations) {
    const dKeys = ['5000', '1000', '500', '100', '50', '20', 'coins'];
    const renderedDenoms = dKeys
      .map(k => {
        const count = data.denominations![k] || 0;
        if (count <= 0) return '';
        const val = k === 'coins' ? count : Number(k) * count;
        const label = k === 'coins' ? 'Coins & Change' : `Rs. ${Number(k).toLocaleString()} x ${count}`;
        return `
          <div class="recon-row">
            <span>${label}</span>
            <span style="font-family:monospace; font-weight:700;">${money(val)}</span>
          </div>
        `;
      })
      .filter(Boolean)
      .join('');

    if (renderedDenoms) {
      denomGrid = `
        <div class="section-title">Cash Drawer Denominations</div>
        <div class="section-box">
          ${renderedDenoms}
        </div>
      `;
    }
  }

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Z-Report - ${escapeHtml(data.closing_date)}</title>
  <style>
    @page {
      size: 80mm auto;
      margin: 2mm;
    }
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      width: 100%;
      max-width: 76mm;
      margin: 0 auto;
      padding: 2mm;
      font-size: 10.5px;
      line-height: 1.3;
      color: #000000;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .z-header {
      text-align: center;
      border-bottom: 1px dashed #000000;
      padding-bottom: 6px;
      margin-bottom: 6px;
    }
    .z-header h1 {
      font-size: 14px;
      font-weight: 800;
      margin: 0 0 2px 0;
      text-transform: uppercase;
      word-break: break-word;
    }
    .z-header p {
      margin: 1px 0;
      font-size: 9.5px;
    }
    .z-title {
      display: inline-block;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      border: 1px solid #000000;
      padding: 2px 6px;
      margin: 5px 0 2px 0;
    }

    .meta-container {
      border-bottom: 1px dashed #000000;
      padding-bottom: 5px;
      margin-bottom: 6px;
      font-size: 10px;
    }
    .section-title {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      border-top: 1px solid #000000;
      border-bottom: 1px dashed #000000;
      padding: 3px 0;
      margin: 8px 0 4px 0;
    }
    .section-box {
      margin-bottom: 4px;
    }
    .recon-row {
      display: flex;
      justify-content: space-between;
      gap: 6px;
      font-size: 10px;
      padding: 2px 0;
    }
    .recon-row.total-line {
      font-weight: 800;
      font-size: 11px;
      border-top: 1px dashed #000000;
      border-bottom: 1px solid #000000;
      padding: 3px 0;
      margin: 3px 0;
    }
    .variance-box {
      border: 1px solid #000000;
      padding: 4px 6px;
      margin-top: 4px;
      text-align: center;
      font-weight: 800;
      font-family: monospace;
      font-size: 11px;
    }

    .notes-box {
      border: 1px dashed #000000;
      padding: 4px 6px;
      font-size: 9.5px;
      margin-top: 6px;
    }

    .sign-block {
      margin-top: 14px;
      text-align: center;
      font-size: 9px;
    }
    .sign-line {
      border-top: 1px dashed #000000;
      padding-top: 3px;
      margin: 18px auto 0 auto;
      width: 80%;
    }

    .footer {
      margin-top: 10px;
      text-align: center;
      border-top: 1px dashed #000000;
      padding-top: 6px;
      font-size: 8.5px;
    }
  </style>
</head>
<body>
  <div class="z-header">
    <h1>${escapeHtml(activeStoreProfile.store_name)}</h1>
    ${activeStoreProfile.tagline ? `<p>${escapeHtml(activeStoreProfile.tagline)}</p>` : ''}
    ${activeStoreProfile.address ? `<p>${escapeHtml(activeStoreProfile.address)}</p>` : ''}
    ${activeStoreProfile.phone ? `<p>Tel: <strong>${escapeHtml(activeStoreProfile.phone)}</strong></p>` : ''}
    <div class="z-title">DAILY SHIFT CLOSE / Z-REPORT</div>
  </div>

  <div class="meta-container">
    <div class="recon-row">
      <span>Closing Date:</span>
      <strong>${escapeHtml(data.closing_date)}</strong>
    </div>
    <div class="recon-row">
      <span>Closed At:</span>
      <strong>${escapeHtml(data.closed_at)}</strong>
    </div>
    <div class="recon-row">
      <span>POS Sales Count:</span>
      <strong>${data.pos_sales_count} bills</strong>
    </div>
    <div class="recon-row">
      <span>Status:</span>
      <strong>${isMatch ? 'BALANCED' : isSurplus ? 'SURPLUS' : 'SHORTAGE'}</strong>
    </div>
  </div>

  <div class="section-title">1. Expected Cash Flow</div>
  <div class="section-box">
    <div class="recon-row">
      <span>Opening Cash Balance:</span>
      <span style="font-family:monospace;">${money(data.opening_balance)}</span>
    </div>
    <div class="recon-row">
      <span>+ POS Cash Sales (${data.pos_sales_count}):</span>
      <span style="font-family:monospace;">+${money(data.pos_cash_sales)}</span>
    </div>
    <div class="recon-row">
      <span>+ Customer Debt Collected:</span>
      <span style="font-family:monospace;">+${money(data.customer_debt_collected)}</span>
    </div>
    ${data.other_in > 0 ? `
    <div class="recon-row">
      <span>+ Other Cash In:</span>
      <span style="font-family:monospace;">+${money(data.other_in)}</span>
    </div>` : ''}
    <div class="recon-row">
      <span>- Supplier Cash Paid:</span>
      <span style="font-family:monospace;">-${money(data.supplier_cash_paid)}</span>
    </div>
    <div class="recon-row">
      <span>- Expenses &amp; Drawings:</span>
      <span style="font-family:monospace;">-${money(data.expenses + data.other_out)}</span>
    </div>
    <div class="recon-row total-line">
      <span>EXPECTED DRAWER CASH:</span>
      <span style="font-family:monospace;">${money(data.expected_cash)}</span>
    </div>
  </div>

  <div class="section-title">2. Physical Count &amp; Variance</div>
  <div class="section-box">
    <div class="recon-row">
      <span>Physical Counted Total:</span>
      <strong style="font-family:monospace;">${money(data.counted_cash)}</strong>
    </div>
    <div class="recon-row">
      <span>Expected System Cash:</span>
      <span style="font-family:monospace;">${money(data.expected_cash)}</span>
    </div>
    <div class="variance-box">
      VARIANCE: ${varianceStatus}
    </div>
  </div>

  ${denomGrid}

  <div class="section-title">Daily Sales Channels</div>
  <div class="section-box">
    <div class="recon-row">
      <span>POS Cash Sales Revenue:</span>
      <span style="font-family:monospace;">${money(data.pos_cash_sales)}</span>
    </div>
    ${data.card_sales !== undefined ? `
    <div class="recon-row">
      <span>Card / Electronic Payments:</span>
      <span style="font-family:monospace;">${money(data.card_sales)}</span>
    </div>` : ''}
    ${data.credit_sales !== undefined ? `
    <div class="recon-row">
      <span>Credit Invoices Issued:</span>
      <span style="font-family:monospace;">${money(data.credit_sales)}</span>
    </div>` : ''}
    ${data.total_gross_sales !== undefined ? `
    <div class="recon-row total-line">
      <span>TOTAL GROSS SALES:</span>
      <span style="font-family:monospace;">${money(data.total_gross_sales)}</span>
    </div>` : ''}
  </div>

  ${data.notes ? `
  <div class="notes-box">
    <strong>Notes:</strong> ${escapeHtml(data.notes)}
  </div>` : ''}

  <div class="sign-block">
    <div class="sign-line">Cashier / Till Operator</div>
    <div class="sign-line">Store Manager / Owner</div>
  </div>

  <div class="footer">
    Official Shift Closure Document &bull; ${escapeHtml(activeStoreProfile.store_name)}<br>
    <strong>POS Software Powered by Inkoart &bull; inkoart.online</strong>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 150);
    };
  </script>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  iframe.contentWindow?.addEventListener('afterprint', () => {
    document.body.removeChild(iframe);
  });
  setTimeout(() => {
    if (iframe.parentNode) document.body.removeChild(iframe);
  }, 60000);
}
