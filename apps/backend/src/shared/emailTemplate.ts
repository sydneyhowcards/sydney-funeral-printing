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

const createAccount = (values: ICreateAccount): ISendEmail => {
  const safeName = escapeHtml(values.name || 'Customer');
  return {
    to: values.email,
    from: '"Sydney Funeral Printing" <no-reply@sydneyfuneralprinting.com.au>',
    replyTo: 'support@sydneyfuneralprinting.com.au',
    subject: 'Verify your account - Sydney Funeral Printing',
    html: `<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f6f9; margin: 0; padding: 40px 16px; color: #374151;">
    <div style="width: 100%; max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 16px rgba(0,0,0,0.06); padding: 32px; border: 1px solid #e5e7eb;">
        <div style="text-align: center; margin-bottom: 24px;">
            <h1 style="color: #1C75BC; font-size: 24px; font-weight: 800; margin: 0 0 6px 0;">Sydney Funeral Printing</h1>
            <p style="color: #6b7280; font-size: 14px; margin: 0;">Account Verification</p>
        </div>
        <h2 style="color: #1f2937; font-size: 18px; margin-bottom: 12px;">Hello, ${safeName}</h2>
        <p style="color: #4b5563; font-size: 15px; line-height: 1.5; margin-bottom: 20px;">Use the one-time verification code below to verify your email address:</p>
        <div style="text-align: center; margin: 28px 0;">
            <div style="display: inline-block; background-color: #1C75BC; padding: 14px 28px; border-radius: 8px; color: #ffffff; font-size: 28px; font-weight: 800; letter-spacing: 6px;">${values.otp}</div>
            <p style="color: #6b7280; font-size: 13px; line-height: 1.5; margin-top: 12px;">This code expires in 3 minutes.</p>
        </div>
        <p style="color: #6b7280; font-size: 13px; line-height: 1.5; margin-bottom: 24px;">If you didn't create an account with Sydney Funeral Printing, you can safely ignore this message.</p>
        <div style="border-top: 1px solid #e5e7eb; padding-top: 18px; text-align: center; font-size: 12px; color: #9ca3af;">
            <p style="margin: 0;">Need help? Contact <a href="mailto:support@sydneyfuneralprinting.com.au" style="color: #1C75BC; text-decoration: underline;">support@sydneyfuneralprinting.com.au</a></p>
        </div>
    </div>
</body>`,
  };
};

const resetPassword = (values: IResetPassword): ISendEmail => {
  return {
    to: values.email,
    from: '"Sydney Funeral Printing" <no-reply@sydneyfuneralprinting.com.au>',
    replyTo: 'support@sydneyfuneralprinting.com.au',
    subject: 'Reset your password - Sydney Funeral Printing',
    html: `<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f6f9; margin: 0; padding: 40px 16px; color: #374151;">
    <div style="width: 100%; max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 16px rgba(0,0,0,0.06); padding: 32px; border: 1px solid #e5e7eb;">
        <div style="text-align: center; margin-bottom: 24px;">
            <h1 style="color: #1C75BC; font-size: 24px; font-weight: 800; margin: 0 0 6px 0;">Sydney Funeral Printing</h1>
            <p style="color: #6b7280; font-size: 14px; margin: 0;">Password Reset Request</p>
        </div>
        <p style="color: #4b5563; font-size: 15px; line-height: 1.5; margin-bottom: 20px;">Use the one-time code below to reset your account password:</p>
        <div style="text-align: center; margin: 28px 0;">
            <div style="display: inline-block; background-color: #1C75BC; padding: 14px 28px; border-radius: 8px; color: #ffffff; font-size: 28px; font-weight: 800; letter-spacing: 6px;">${values.otp}</div>
            <p style="color: #6b7280; font-size: 13px; line-height: 1.5; margin-top: 12px;">This code expires in 3 minutes.</p>
        </div>
        <p style="color: #6b7280; font-size: 13px; line-height: 1.5; margin-bottom: 24px;">If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.</p>
        <div style="border-top: 1px solid #e5e7eb; padding-top: 18px; text-align: center; font-size: 12px; color: #9ca3af;">
            <p style="margin: 0;">Need help? Contact <a href="mailto:support@sydneyfuneralprinting.com.au" style="color: #1C75BC; text-decoration: underline;">support@sydneyfuneralprinting.com.au</a></p>
        </div>
    </div>
</body>`,
  };
};

const verifyEmailChange = (values: ICreateAccount): ISendEmail => {
  const safeName = escapeHtml(values.name || 'Customer');
  return {
    to: values.email,
    from: '"Sydney Funeral Printing" <no-reply@sydneyfuneralprinting.com.au>',
    replyTo: 'support@sydneyfuneralprinting.com.au',
    subject: 'Verify your new email address - Sydney Funeral Printing',
    html: `<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f6f9; margin: 0; padding: 40px 16px; color: #374151;">
    <div style="width: 100%; max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 16px rgba(0,0,0,0.06); padding: 32px; border: 1px solid #e5e7eb;">
        <div style="text-align: center; margin-bottom: 24px;">
            <h1 style="color: #1C75BC; font-size: 24px; font-weight: 800; margin: 0 0 6px 0;">Sydney Funeral Printing</h1>
            <p style="color: #6b7280; font-size: 14px; margin: 0;">Email Update Verification</p>
        </div>
        <h2 style="color: #1f2937; font-size: 18px; margin-bottom: 12px;">Hello, ${safeName}</h2>
        <p style="color: #4b5563; font-size: 15px; line-height: 1.5; margin-bottom: 20px;">Use the single-use code below to confirm and activate your new email address:</p>
        <div style="text-align: center; margin: 28px 0;">
            <div style="display: inline-block; background-color: #1C75BC; padding: 14px 28px; border-radius: 8px; color: #ffffff; font-size: 28px; font-weight: 800; letter-spacing: 6px;">${values.otp}</div>
            <p style="color: #6b7280; font-size: 13px; line-height: 1.5; margin-top: 12px;">This code expires in 3 minutes.</p>
        </div>
        <p style="color: #6b7280; font-size: 13px; line-height: 1.5; margin-bottom: 24px;">If you didn't initiate this change, please contact us immediately.</p>
        <div style="border-top: 1px solid #e5e7eb; padding-top: 18px; text-align: center; font-size: 12px; color: #9ca3af;">
            <p style="margin: 0;">Need help? Contact <a href="mailto:support@sydneyfuneralprinting.com.au" style="color: #1C75BC; text-decoration: underline;">support@sydneyfuneralprinting.com.au</a></p>
        </div>
    </div>
</body>`,
  };
};

const orderConfirmation = (values: IOrderConfirmation): ISendEmail => {
  const safeName = escapeHtml(values.customerName || 'Customer');
  const safeOrderNumber = escapeHtml(values.orderNumber);
  const itemsRows = (values.items || [])
    .map(
      item => `
      <tr style="border-bottom: 1px solid #f1f5f9;">
        <td style="padding: 12px 8px; text-align: left; vertical-align: top;">
          <strong style="color: #1f2937; font-size: 14px;">${escapeHtml(item.title)}</strong>
          <div style="color: #64748b; font-size: 12px; margin-top: 2px;">${escapeHtml(item.category || 'Custom Design')} &bull; Quantity: ${item.quantity} copies</div>
        </td>
        <td style="padding: 12px 8px; text-align: right; vertical-align: top; font-weight: 700; color: #1e293b; font-size: 14px;">
          $${Number(item.price * item.quantity).toFixed(2)} AUD
        </td>
      </tr>`,
    )
    .join('');

  return {
    to: values.email,
    from: '"Sydney Funeral Printing" <order@sydneyfuneralprinting.com.au>',
    replyTo: 'order@sydneyfuneralprinting.com.au',
    subject: `Order Confirmation #${safeOrderNumber} - Sydney Funeral Printing`,
    html: `<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f6f9; margin: 0; padding: 40px 16px; color: #374151;">
    <div style="width: 100%; max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 16px rgba(0,0,0,0.06); padding: 32px; border: 1px solid #e5e7eb;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h1 style="color: #1C75BC; font-size: 26px; font-weight: 800; margin: 0 0 6px 0;">Sydney Funeral Printing</h1>
        <div style="display: inline-block; background-color: #ecfdf5; color: #047857; font-size: 13px; font-weight: 700; padding: 4px 12px; border-radius: 9999px; border: 1px solid #a7f3d0; margin-top: 4px;">
          ✓ Order Confirmed & Paid
        </div>
      </div>

      <p style="font-size: 16px; color: #1f2937; margin-bottom: 12px;">Hello ${safeName},</p>
      <p style="font-size: 14px; line-height: 1.6; color: #4b5563; margin-bottom: 20px;">
        Thank you for choosing Sydney Funeral Printing. We have received your order <strong>#${safeOrderNumber}</strong> and our team is preparing it with utmost care and attention.
      </p>

      <div style="margin: 24px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px 20px;">
        <h3 style="margin: 0 0 12px 0; color: #1C75BC; font-size: 15px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">Order Details</h3>
        <table style="width: 100%; border-collapse: collapse;">
          ${itemsRows}
          <tr>
            <td style="padding: 16px 8px 4px 8px; text-align: left; font-weight: 800; font-size: 16px; color: #0f172a;">Total Amount:</td>
            <td style="padding: 16px 8px 4px 8px; text-align: right; font-weight: 800; font-size: 18px; color: #1C75BC;">
              $${Number(values.totalPrice).toFixed(2)} AUD
            </td>
          </tr>
        </table>
      </div>

      <div style="margin-bottom: 24px; padding: 16px 20px; background-color: #f8fafc; border-radius: 10px; border: 1px solid #e2e8f0;">
        <h3 style="margin: 0 0 8px 0; color: #1C75BC; font-size: 15px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">Shipping Address</h3>
        <p style="margin: 4px 0; font-size: 14px; color: #334155;">${escapeHtml(values.shippingAddress.street)}</p>
        <p style="margin: 4px 0; font-size: 14px; color: #334155;">
          ${escapeHtml(values.shippingAddress.city)}, ${escapeHtml(values.shippingAddress.state)} ${escapeHtml(values.shippingAddress.zipCode)}
        </p>
        <p style="margin: 4px 0; font-size: 14px; color: #334155;">${escapeHtml(values.shippingAddress.country || 'Australia')}</p>
      </div>

      <div style="border-top: 1px solid #e5e7eb; padding-top: 20px; text-align: center; font-size: 13px; color: #6b7280; line-height: 1.5;">
        <p style="margin: 0 0 6px 0;">Need to update your order or have questions?</p>
        <p style="margin: 0;">Our support team is ready to help at <a href="mailto:support@sydneyfuneralprinting.com.au" style="color: #1C75BC; font-weight: 600; text-decoration: underline;">support@sydneyfuneralprinting.com.au</a></p>
      </div>
    </div>
</body>`,
  };
};

export const emailTemplate = {
  createAccount,
  resetPassword,
  verifyEmailChange,
  orderConfirmation,
};
