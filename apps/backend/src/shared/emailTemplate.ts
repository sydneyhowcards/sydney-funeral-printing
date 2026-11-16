import {
  ICreateAccount,
  IResetPassword,
  IOrderConfirmation,
} from '../types/emailTamplate';
import { ISendEmail } from '../types/email';

const escapeHtml = (value: string) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const LOGO_URL = 'https://sydneyfuneralprinting.com.au/logo.png';
const SITE_URL = 'https://sydneyfuneralprinting.com.au';

const renderEmailWrapper = (title: string, subtitle: string, bodyContent: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F1F5F9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; color: #1E293B;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #F1F5F9; padding: 32px 12px;">
    <tr>
      <td align="center">
        <!-- Main Card -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px; width: 100%; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05); border: 1px solid #E2E8F0; border-top: 5px solid #1C75BC;">
          
          <!-- Header -->
          <tr>
            <td style="padding: 32px 28px 24px 28px; text-align: center; background-color: #FFFFFF; border-bottom: 1px solid #F1F5F9;">
              <a href="${SITE_URL}" target="_blank" style="text-decoration: none; display: inline-block;">
                <img src="${LOGO_URL}" alt="Sydney Funeral Printing" width="100" style="display: block; margin: 0 auto 12px auto; width: 100px; max-width: 100px; height: auto;" />
              </a>
              <h1 style="margin: 0; font-size: 22px; font-weight: 800; color: #1C75BC; letter-spacing: -0.3px;">
                Sydney Funeral Printing
              </h1>
              ${subtitle ? `<p style="margin: 6px 0 0 0; font-size: 13px; font-weight: 600; color: #64748B; text-transform: uppercase; letter-spacing: 1px;">${escapeHtml(subtitle)}</p>` : ''}
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 32px 28px 36px 28px;">
              ${bodyContent}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #F8FAFC; padding: 24px 28px; border-top: 1px solid #E2E8F0; text-align: center;">
              <p style="margin: 0 0 8px 0; font-size: 13px; font-weight: 600; color: #475569;">
                Need help or have questions?
              </p>
              <p style="margin: 0 0 16px 0; font-size: 13px; color: #64748B;">
                Email our support team directly at 
                <a href="mailto:support@sydneyfuneralprinting.com.au" style="color: #1C75BC; font-weight: 700; text-decoration: underline;">
                  support@sydneyfuneralprinting.com.au
                </a>
              </p>
              <div style="height: 1px; background-color: #E2E8F0; margin: 16px auto; width: 80%;"></div>
              <p style="margin: 0; font-size: 12px; color: #94A3B8; line-height: 1.5;">
                &copy; ${new Date().getFullYear()} Sydney Funeral Printing. All rights reserved.<br>
                Supporting families across Australia with compassionate, premium memorial printing.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

const createAccount = (values: ICreateAccount): ISendEmail => {
  const safeName = escapeHtml(values.name || 'Customer');
  const body = `
    <h2 style="margin: 0 0 12px 0; font-size: 20px; font-weight: 700; color: #0F172A;">
      Welcome to Sydney Funeral Printing
    </h2>
    <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #475569;">
      Hello ${safeName}, thank you for registering. Please use the single-use verification passcode below to verify your email address and activate your account:
    </p>

    <!-- OTP Card -->
    <div style="background-color: #F0F7FF; border: 2px dashed #93C5FD; border-radius: 12px; padding: 24px 16px; text-align: center; margin: 28px 0;">
      <span style="display: block; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #1C75BC; margin-bottom: 8px;">
        Your Verification Code
      </span>
      <div style="font-family: 'SF Pro Display', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, monospace; font-size: 38px; font-weight: 800; letter-spacing: 10px; color: #1C75BC; padding: 4px 0;">
        ${values.otp}
      </div>
      <div style="display: inline-block; background-color: #DBEAFE; color: #1E40AF; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 9999px; margin-top: 10px;">
        ⏱ Valid for 3 minutes
      </div>
    </div>

    <p style="margin: 0 0 8px 0; font-size: 13px; line-height: 1.5; color: #64748B;">
      If you did not request this verification code, please ignore this email or contact our support team.
    </p>
  `;

  return {
    to: values.email,
    from: '"Sydney Funeral Printing" <no-reply@sydneyfuneralprinting.com.au>',
    replyTo: 'support@sydneyfuneralprinting.com.au',
    subject: 'Verify your account - Sydney Funeral Printing',
    html: renderEmailWrapper('Verify Your Account', 'Account Verification', body),
  };
};

const resetPassword = (values: IResetPassword): ISendEmail => {
  const body = `
    <h2 style="margin: 0 0 12px 0; font-size: 20px; font-weight: 700; color: #0F172A;">
      Password Reset Request
    </h2>
    <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #475569;">
      We received a request to reset the password for your Sydney Funeral Printing account. Use the one-time code below to proceed:
    </p>

    <!-- OTP Card -->
    <div style="background-color: #F0F7FF; border: 2px dashed #93C5FD; border-radius: 12px; padding: 24px 16px; text-align: center; margin: 28px 0;">
      <span style="display: block; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #1C75BC; margin-bottom: 8px;">
        Password Reset Code
      </span>
      <div style="font-family: 'SF Pro Display', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, monospace; font-size: 38px; font-weight: 800; letter-spacing: 10px; color: #1C75BC; padding: 4px 0;">
        ${values.otp}
      </div>
      <div style="display: inline-block; background-color: #DBEAFE; color: #1E40AF; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 9999px; margin-top: 10px;">
        ⏱ Valid for 3 minutes
      </div>
    </div>

    <p style="margin: 0 0 8px 0; font-size: 13px; line-height: 1.5; color: #64748B;">
      If you did not request a password reset, you can safely disregard this message. Your password will remain unchanged.
    </p>
  `;

  return {
    to: values.email,
    from: '"Sydney Funeral Printing" <no-reply@sydneyfuneralprinting.com.au>',
    replyTo: 'support@sydneyfuneralprinting.com.au',
    subject: 'Reset your password - Sydney Funeral Printing',
    html: renderEmailWrapper('Reset Password', 'Security Notification', body),
  };
};

const verifyEmailChange = (values: ICreateAccount): ISendEmail => {
  const safeName = escapeHtml(values.name || 'Customer');
  const body = `
    <h2 style="margin: 0 0 12px 0; font-size: 20px; font-weight: 700; color: #0F172A;">
      Verify Your New Email Address
    </h2>
    <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #475569;">
      Hello ${safeName}, please use the code below to confirm and activate this email address on your account:
    </p>

    <div style="background-color: #F0F7FF; border: 2px dashed #93C5FD; border-radius: 12px; padding: 24px 16px; text-align: center; margin: 28px 0;">
      <span style="display: block; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #1C75BC; margin-bottom: 8px;">
        Confirmation Code
      </span>
      <div style="font-family: 'SF Pro Display', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, monospace; font-size: 38px; font-weight: 800; letter-spacing: 10px; color: #1C75BC; padding: 4px 0;">
        ${values.otp}
      </div>
      <div style="display: inline-block; background-color: #DBEAFE; color: #1E40AF; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 9999px; margin-top: 10px;">
        ⏱ Valid for 3 minutes
      </div>
    </div>

    <p style="margin: 0 0 8px 0; font-size: 13px; line-height: 1.5; color: #64748B;">
      If you did not initiate this change, please contact our support team immediately.
    </p>
  `;

  return {
    to: values.email,
    from: '"Sydney Funeral Printing" <no-reply@sydneyfuneralprinting.com.au>',
    replyTo: 'support@sydneyfuneralprinting.com.au',
    subject: 'Verify your new email address - Sydney Funeral Printing',
    html: renderEmailWrapper('Email Verification', 'Account Update', body),
  };
};

const orderConfirmation = (values: IOrderConfirmation): ISendEmail => {
  const safeName = escapeHtml(values.customerName || 'Customer');
  const safeOrderNumber = escapeHtml(values.orderNumber);

  const itemsRows = (values.items || [])
    .map(
      item => `
      <tr style="border-bottom: 1px solid #E2E8F0;">
        <td style="padding: 14px 12px; vertical-align: top;">
          <div style="font-size: 14px; font-weight: 700; color: #0F172A; margin-bottom: 4px;">
            ${escapeHtml(item.title)}
          </div>
          <div style="font-size: 12px; color: #64748B;">
            <span style="display: inline-block; background-color: #EFF6FF; color: #1C75BC; padding: 2px 8px; border-radius: 4px; font-weight: 600; margin-right: 6px;">
              ${escapeHtml(item.category || 'Custom Design')}
            </span>
            ${item.pageCount ? `<span>${item.pageCount} Pages</span> &bull; ` : ''}
            <span>Quantity: <strong>${item.quantity}</strong> copies</span>
          </div>
        </td>
        <td style="padding: 14px 12px; text-align: right; vertical-align: top; white-space: nowrap;">
          <div style="font-size: 14px; font-weight: 700; color: #0F172A;">
            $${Number(item.price * item.quantity).toFixed(2)} AUD
          </div>
          <div style="font-size: 11px; color: #94A3B8; margin-top: 2px;">
            ($${Number(item.price).toFixed(2)} / copy)
          </div>
        </td>
      </tr>`,
    )
    .join('');

  const body = `
    <!-- Confirmation Banner -->
    <div style="background-color: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 12px; padding: 16px 20px; margin-bottom: 24px; text-align: center;">
      <div style="display: inline-block; font-size: 16px; font-weight: 800; color: #065F46; letter-spacing: -0.2px;">
        ✓ Order Confirmed & Payment Received
      </div>
      <p style="margin: 4px 0 0 0; font-size: 13px; color: #047857;">
        Order #${safeOrderNumber}
      </p>
    </div>

    <p style="margin: 0 0 12px 0; font-size: 16px; font-weight: 700; color: #0F172A;">
      Dear ${safeName},
    </p>
    <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.6; color: #475569;">
      Thank you for trusting Sydney Funeral Printing. We understand how important these memorial items are, and our production team is preparing your order with the highest precision, respect, and care.
    </p>

    <!-- Order Items Table -->
    <div style="border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden; margin-bottom: 24px;">
      <div style="background-color: #F8FAFC; padding: 12px 16px; border-bottom: 1px solid #E2E8F0;">
        <span style="font-size: 13px; font-weight: 700; color: #1E293B; text-transform: uppercase; letter-spacing: 0.5px;">
          Ordered Items
        </span>
      </div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse;">
        ${itemsRows}
        <!-- Total Row -->
        <tr style="background-color: #F8FAFC;">
          <td style="padding: 16px 12px; font-size: 15px; font-weight: 800; color: #0F172A;">
            Total Paid:
          </td>
          <td style="padding: 16px 12px; text-align: right; font-size: 18px; font-weight: 800; color: #1C75BC;">
            $${Number(values.totalPrice).toFixed(2)} AUD
          </td>
        </tr>
      </table>
    </div>

    <!-- Shipping & Next Steps Grid -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 24px;">
      <tr>
        <td style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 16px 18px;">
          <div style="font-size: 12px; font-weight: 700; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">
            📍 Delivery Address
          </div>
          <div style="font-size: 14px; font-weight: 600; color: #0F172A; line-height: 1.4;">
            ${escapeHtml(values.shippingAddress.street)}<br>
            ${escapeHtml(values.shippingAddress.city)}, ${escapeHtml(values.shippingAddress.state)} ${escapeHtml(values.shippingAddress.zipCode)}<br>
            <span style="font-weight: 500; color: #475569;">${escapeHtml(values.shippingAddress.country || 'Australia')}</span>
          </div>
        </td>
      </tr>
    </table>

    <!-- Production Workflow Notice -->
    <div style="background-color: #EFF6FF; border-left: 4px solid #1C75BC; border-radius: 0 8px 8px 0; padding: 14px 18px; margin-bottom: 20px;">
      <div style="font-size: 13px; font-weight: 700; color: #1E40AF; margin-bottom: 4px;">
        Production & Dispatch Timeline
      </div>
      <p style="margin: 0; font-size: 13px; color: #1E3A8A; line-height: 1.5;">
        Our technicians are performing a final pre-press quality check before printing on premium card stock. Once packed and dispatched, tracking details will be updated.
      </p>
    </div>

    <!-- Time Sensitive Changes -->
    <div style="text-align: center; padding: 16px 12px; background-color: #FFFBEB; border: 1px solid #FDE68A; border-radius: 12px;">
      <p style="margin: 0 0 6px 0; font-size: 13px; font-weight: 700; color: #92400E;">
        Need to make urgent adjustments?
      </p>
      <p style="margin: 0; font-size: 12px; color: #B45309; line-height: 1.4;">
        Because funeral services operate on tight schedules, please reply directly to 
        <a href="mailto:order@sydneyfuneralprinting.com.au" style="color: #92400E; font-weight: 700; text-decoration: underline;">
          order@sydneyfuneralprinting.com.au
        </a> 
        or contact 
        <a href="mailto:support@sydneyfuneralprinting.com.au" style="color: #92400E; font-weight: 700; text-decoration: underline;">
          support@sydneyfuneralprinting.com.au
        </a>.
      </p>
    </div>
  `;

  return {
    to: values.email,
    from: '"Sydney Funeral Printing" <order@sydneyfuneralprinting.com.au>',
    replyTo: 'order@sydneyfuneralprinting.com.au',
    subject: `Order Confirmation #${safeOrderNumber} - Sydney Funeral Printing`,
    html: renderEmailWrapper('Order Confirmation', 'Order Confirmation', body),
  };
};

export const emailTemplate = {
  createAccount,
  resetPassword,
  verifyEmailChange,
  orderConfirmation,
};
