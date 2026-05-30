// ============================================================
//   NeuraFix v1.0 — InvoiceGenerator.ts
//   GST-ready Indian invoice generate করে।
//   PDF format — download করা যাবে।
// ============================================================

import { supabaseAdmin } from '../lib/supabase';

export interface InvoiceData {
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  // Company (NeuraFix)
  sellerName: string;
  sellerGST: string;
  sellerAddress: string;
  sellerEmail: string;
  // Customer
  buyerName: string;
  buyerEmail: string;
  buyerGST?: string;
  buyerAddress?: string;
  // Items
  items: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    gstRate: number;     // 18% for software
    amount: number;
    cgst: number;
    sgst: number;
    igst: number;
  }>;
  currency: 'INR' | 'USD';
  subtotal: number;
  totalGST: number;
  totalAmount: number;
  paymentId: string;
  planId: string;
}

export class InvoiceGenerator {
  private readonly NEURAFIX_GST = process.env.NEURAFIX_GST_NUMBER || 'PENDING_REGISTRATION';
  private readonly NEURAFIX_ADDRESS = 'NeuraFix Technologies, India';
  private readonly NEURAFIX_EMAIL = 'billing@neurafix.ai';
  private readonly GST_RATE = 18; // 18% for SaaS/software

  async generate(params: {
    userId: string;
    userName: string;
    userEmail: string;
    planId: string;
    amount: number;
    currency: 'INR' | 'USD';
    paymentId: string;
    gstNumber?: string;
    address?: string;
  }): Promise<{ invoiceNumber: string; htmlContent: string }> {
    const invoiceNumber = `NF-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;
    const invoiceDate   = new Date().toLocaleDateString('en-IN');
    const dueDate       = invoiceDate;

    let subtotal = params.amount;
    let gstAmount = 0;
    let cgst = 0, sgst = 0, igst = 0;

    // GST calculation (only for INR)
    if (params.currency === 'INR') {
      // Reverse calculate: amount already includes GST
      subtotal  = Math.round(params.amount / 1.18);
      gstAmount = params.amount - subtotal;
      // Same state = CGST + SGST, different state = IGST
      cgst  = Math.round(gstAmount / 2);
      sgst  = gstAmount - cgst;
    }

    const htmlContent = this.generateHTML({
      invoiceNumber,
      invoiceDate,
      dueDate,
      sellerName: 'NeuraFix Technologies',
      sellerGST: this.NEURAFIX_GST,
      sellerAddress: this.NEURAFIX_ADDRESS,
      sellerEmail: this.NEURAFIX_EMAIL,
      buyerName: params.userName,
      buyerEmail: params.userEmail,
      buyerGST: params.gstNumber,
      buyerAddress: params.address,
      items: [{
        description: `NeuraFix ${params.planId.replace('_', ' ').toUpperCase()} Plan — Monthly Subscription`,
        quantity: 1,
        unitPrice: subtotal,
        gstRate: this.GST_RATE,
        amount: subtotal,
        cgst, sgst, igst,
      }],
      currency: params.currency,
      subtotal,
      totalGST: gstAmount,
      totalAmount: params.amount,
      paymentId: params.paymentId,
      planId: params.planId,
    });

    // Save invoice to DB
    await supabaseAdmin.from('payments').update({
      metadata: { invoice_number: invoiceNumber, gst_amount: gstAmount }
    }).eq('payment_id', params.paymentId);

    return { invoiceNumber, htmlContent };
  }

  private generateHTML(data: InvoiceData): string {
    const formatINR = (n: number) => `₹${n.toLocaleString('en-IN')}`;
    const formatUSD = (n: number) => `$${n.toFixed(2)}`;
    const fmt = (n: number) => data.currency === 'INR' ? formatINR(n) : formatUSD(n);

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Invoice ${data.invoiceNumber} — NeuraFix</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Arial', sans-serif; background: #f8fafc; color: #1e293b; }
  .invoice { max-width: 800px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08); }
  .header { background: linear-gradient(135deg, #1F4E8A, #0B7B9E); color: white; padding: 40px; display: flex; justify-content: space-between; align-items: flex-start; }
  .brand { font-size: 28px; font-weight: 800; letter-spacing: -0.5px; }
  .brand-sub { font-size: 12px; opacity: 0.8; margin-top: 4px; }
  .invoice-meta { text-align: right; }
  .invoice-num { font-size: 20px; font-weight: 700; }
  .invoice-date { font-size: 13px; opacity: 0.85; margin-top: 4px; }
  .body { padding: 40px; }
  .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-bottom: 40px; }
  .party h3 { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-bottom: 12px; }
  .party p { font-size: 14px; line-height: 1.6; color: #334155; }
  .party .name { font-size: 16px; font-weight: 700; color: #0f172a; margin-bottom: 4px; }
  .party .gst { display: inline-block; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 4px; padding: 3px 8px; font-size: 12px; font-family: monospace; margin-top: 6px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 32px; }
  th { background: #f8fafc; border-bottom: 2px solid #e2e8f0; padding: 12px 16px; text-align: left; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; }
  td { padding: 16px; border-bottom: 1px solid #f1f5f9; font-size: 14px; color: #334155; }
  .totals { margin-left: auto; width: 280px; }
  .total-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f1f5f9; font-size: 14px; color: #475569; }
  .total-final { display: flex; justify-content: space-between; padding: 14px 16px; background: #1F4E8A; border-radius: 8px; margin-top: 8px; color: white; font-weight: 700; font-size: 18px; }
  .footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 24px 40px; text-align: center; font-size: 12px; color: #94a3b8; }
  .status-badge { display: inline-block; background: #dcfce7; color: #16a34a; padding: 6px 16px; border-radius: 20px; font-weight: 700; font-size: 13px; }
  .payment-ref { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-top: 24px; font-size: 13px; }
  .payment-ref strong { color: #1F4E8A; }
  @media print { body { background: white; } .invoice { box-shadow: none; } }
</style>
</head>
<body>
<div class="invoice">
  <div class="header">
    <div>
      <div class="brand">NeuraFix</div>
      <div class="brand-sub">Autonomous AI Software Factory</div>
    </div>
    <div class="invoice-meta">
      <div class="invoice-num">TAX INVOICE</div>
      <div class="invoice-date">${data.invoiceNumber}</div>
      <div class="invoice-date">Date: ${data.invoiceDate}</div>
      <div style="margin-top: 10px;"><span class="status-badge">✓ PAID</span></div>
    </div>
  </div>

  <div class="body">
    <div class="parties">
      <div class="party">
        <h3>From (Seller)</h3>
        <p class="name">${data.sellerName}</p>
        <p>${data.sellerAddress}</p>
        <p>${data.sellerEmail}</p>
        ${data.currency === 'INR' ? `<span class="gst">GSTIN: ${data.sellerGST}</span>` : ''}
      </div>
      <div class="party">
        <h3>To (Bill To)</h3>
        <p class="name">${data.buyerName}</p>
        <p>${data.buyerEmail}</p>
        ${data.buyerAddress ? `<p>${data.buyerAddress}</p>` : ''}
        ${data.buyerGST ? `<span class="gst">GSTIN: ${data.buyerGST}</span>` : ''}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th>Qty</th>
          <th style="text-align:right">Unit Price</th>
          ${data.currency === 'INR' ? '<th style="text-align:right">CGST (9%)</th><th style="text-align:right">SGST (9%)</th>' : ''}
          <th style="text-align:right">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${data.items.map(item => `
        <tr>
          <td>${item.description}</td>
          <td>${item.quantity}</td>
          <td style="text-align:right">${fmt(item.unitPrice)}</td>
          ${data.currency === 'INR' ? `<td style="text-align:right">${fmt(item.cgst)}</td><td style="text-align:right">${fmt(item.sgst)}</td>` : ''}
          <td style="text-align:right"><strong>${fmt(item.amount)}</strong></td>
        </tr>`).join('')}
      </tbody>
    </table>

    <div style="display:flex; justify-content:flex-end;">
      <div class="totals">
        <div class="total-row"><span>Subtotal</span><span>${fmt(data.subtotal)}</span></div>
        ${data.currency === 'INR' && data.totalGST > 0 ? `
        <div class="total-row"><span>CGST (9%)</span><span>${fmt(Math.round(data.totalGST / 2))}</span></div>
        <div class="total-row"><span>SGST (9%)</span><span>${fmt(data.totalGST - Math.round(data.totalGST / 2))}</span></div>
        ` : ''}
        <div class="total-final"><span>Total Due</span><span>${fmt(data.totalAmount)}</span></div>
      </div>
    </div>

    <div class="payment-ref">
      <strong>Payment Reference:</strong> ${data.paymentId}<br>
      <strong>Plan:</strong> NeuraFix ${data.planId.replace('_', ' ').toUpperCase()}<br>
      <strong>Status:</strong> <span style="color:#16a34a; font-weight:700;">✓ Payment Successful</span>
    </div>
  </div>

  <div class="footer">
    Thank you for choosing NeuraFix! · ${data.sellerEmail} · This is a computer-generated invoice.
    ${data.currency === 'INR' ? '· GST Invoice as per Indian Tax Laws' : ''}
  </div>
</div>
</body>
</html>`;
  }
}

export const invoiceGenerator = new InvoiceGenerator();
