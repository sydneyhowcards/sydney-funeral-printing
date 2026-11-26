import nodemailer from 'nodemailer';
import config from '../config';
import { ISendEmail } from '../types/email';
import { debug } from '../shared/debug';

let cachedTransporter: nodemailer.Transporter | null = null;
let cachedTransportKey = '';

const createConfiguredTransporter = async () => {
  const hasSmtpConfig =
    !!config.email.host && !!config.email.user && !!config.email.pass;
  if (hasSmtpConfig) {
    const parsedPort = Number(String(config.email.port ?? '').trim() || '587');
    const port =
      Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 587;
    const key = `${config.email.host}:${port}:${config.email.user}`;
    if (!cachedTransporter || cachedTransportKey !== key) {
      cachedTransporter = nodemailer.createTransport({
        pool: true,
        host: config.email.host,
        port,
        secure: port === 465 || port === 2465,
        auth: {
          user: config.email.user,
          pass: config.email.pass,
        },
      });
      cachedTransportKey = key;
    }
    return cachedTransporter;
  }

  if (process.env.NODE_ENV !== 'production') {
    const testAccount = await nodemailer.createTestAccount();
    return nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
  }

  return null;
};

const sendEmail = async (values: ISendEmail) => {
  try {
    const transporter = await createConfiguredTransporter();
    if (!transporter) {
      console.error('[email] SMTP transport configuration is missing');
      if (process.env.NODE_ENV !== 'production') {
        debug('email.dev.dump', { to: values.to, subject: values.subject });
      }
      return;
    }
    const fromAddress =
      values.from ||
      config.email.from ||
      '"Sydney Funeral Printing" <no-reply@sydneyfuneralprinting.com.au>';
    const info = await transporter.sendMail({
      from: fromAddress,
      to: values.to,
      replyTo: values.replyTo || 'support@sydneyfuneralprinting.com.au',
      subject: values.subject,
      html: values.html,
    });
    const preview = nodemailer.getTestMessageUrl(info);
    if (preview) {
      debug('email.preview', preview);
    }
  } catch (error) {
    console.error('[email] Failed to send email:', {
      to: values.to,
      subject: values.subject,
      message: error instanceof Error ? error.message : String(error),
    });
    if (process.env.NODE_ENV !== 'production') {
      debug('email.dev.dump', { to: values.to, subject: values.subject });
    }
  }
};

export const emailHelper = {
  sendEmail,
};
