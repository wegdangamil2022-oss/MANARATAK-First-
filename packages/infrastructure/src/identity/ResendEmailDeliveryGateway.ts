import { createHash } from 'node:crypto';
import type {
  IEmailDeliveryGateway,
  SendPasswordResetEmailInput,
  SendVerificationEmailInput,
} from '@manaratak/domain';

export interface ResendEmailConfig {
  apiKey: string;
  from: string;
  publicWebUrl?: string;
}

const MAX_DELIVERY_ATTEMPTS = 3;
const RETRY_BACKOFF_MS = [300, 900];

function isRetryableHttpStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

export class ResendEmailDeliveryGateway implements IEmailDeliveryGateway {
  constructor(private readonly config: ResendEmailConfig) {
    if (!config.apiKey?.trim() || !config.from?.trim()) {
      throw new Error('Resend email configuration is incomplete');
    }
  }

  public async sendVerificationEmail(input: SendVerificationEmailInput): Promise<void> {
    const baseUrl = (this.config.publicWebUrl || '').replace(/\/$/, '');
    const verifyPage = baseUrl ? `${baseUrl}/ar/verify-email` : '/ar/verify-email';
    const text = [
      `مرحباً ${input.displayName}،`,
      '',
      'شكراً لتسجيلك في منصة منارتك.',
      `رمز التحقق الخاص بك (صالح لمدة 15 دقيقة): ${input.token}`,
      '',
      `أدخل الرمز في صفحة التفعيل: ${verifyPage}`,
      '',
      `Verification code: ${input.token}`,
    ].join('\n');
    const html = `<div dir="rtl" style="font-family:Cairo,Tahoma,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;background:#ffffff;color:#142B5F;">
      <h2 style="margin:0 0 12px;color:#142B5F;">تأكيد حسابك في منصة منارتك</h2>
      <p style="margin:0 0 12px;color:#5C707C;">مرحباً ${escapeHtml(input.displayName)}، استخدم رمز التحقق التالي لتفعيل حسابك (صالح لمدة 15 دقيقة):</p>
      <div style="margin:18px 0;padding:16px;border-radius:12px;background:#F6F8FA;border:1px solid #0E7C86;text-align:center;font-size:28px;font-weight:800;letter-spacing:8px;color:#142B5F;direction:ltr;">${escapeHtml(input.token)}</div>
      <p style="margin:0;font-size:13px;color:#5C707C;">إذا لم تقم بإنشاء هذا الحساب، يمكنك تجاهل هذه الرسالة.</p>
    </div>`;
    await this.deliver(
      input.email,
      'رمز التحقق من بريدك الإلكتروني - منارتك',
      text,
      html,
    );
  }

  public async sendPasswordResetEmail(input: SendPasswordResetEmailInput): Promise<void> {
    const baseUrl = (this.config.publicWebUrl || '').replace(/\/$/, '');
    const resetUrl = baseUrl ? `${baseUrl}/ar/reset-password?token=${encodeURIComponent(input.token)}` : '';
    const text = [
      `مرحباً ${input.displayName}،`,
      '',
      'تلقّينا طلباً لإعادة تعيين كلمة المرور لحسابك في منصة منارتك.',
      `رمز استعادة كلمة المرور: ${input.token}`,
      ...(resetUrl ? [`الرابط المباشر: ${resetUrl}`] : []),
      '',
      'إذا لم تطلب ذلك، يمكنك تجاهل هذه الرسالة بأمان.',
    ].join('\n');
    const html = `<div dir="rtl" style="font-family:Cairo,Tahoma,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;background:#ffffff;color:#142B5F;">
      <h2 style="margin:0 0 12px;color:#142B5F;">استعادة كلمة المرور — منصة منارتك</h2>
      <p style="margin:0 0 14px;color:#5C707C;line-height:1.7;">مرحباً ${escapeHtml(input.displayName)}، تلقّينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك.</p>
      ${resetUrl ? `<div style="margin:18px 0;text-align:center;"><a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:12px 28px;border-radius:12px;background:#0E7C86;color:#ffffff;font-weight:700;text-decoration:none;">إعادة تعيين كلمة المرور</a></div>` : ''}
      <p style="margin:14px 0 6px;font-size:13px;color:#5C707C;">أو استخدم رمز الاستعادة التالي:</p>
      <div style="margin:8px 0 18px;padding:12px;border-radius:10px;background:#F6F8FA;border:1px solid #0E7C86;text-align:center;font-size:15px;font-weight:700;color:#142B5F;direction:ltr;word-break:break-all;">${escapeHtml(input.token)}</div>
      <p style="margin:0;font-size:12px;color:#64748b;">إذا لم تطلب إعادة تعيين كلمة المرور، يمكنك تجاهل هذه الرسالة ولن يتغير أي شيء في حسابك.</p>
    </div>`;
    await this.deliver(input.email, 'استعادة كلمة المرور - منارتك', text, html);
  }

  private async deliver(to: string, subject: string, text: string, html?: string): Promise<void> {
    const idempotencyKey = createHash('sha256')
      .update(`${to.trim().toLowerCase()}|${subject}|${text}`)
      .digest('hex')
      .slice(0, 48);

    let lastError: Error | null = null;
    for (let attempt = 1; attempt <= MAX_DELIVERY_ATTEMPTS; attempt += 1) {
      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.config.apiKey.trim()}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify({
            from: this.config.from.trim(),
            to: [to],
            subject,
            text,
            ...(html ? { html } : {}),
          }),
          signal: AbortSignal.timeout(8_000),
        });
        if (response.ok) {
          return;
        }
        const detail = await response.text().catch(() => '');
        const err = new Error(
          `Resend email delivery failed (${response.status})${detail ? `: ${detail.slice(0, 160)}` : ''}`,
        );
        lastError = err;
        console.error(
          `[ResendEmailDeliveryGateway] attempt ${attempt}/${MAX_DELIVERY_ATTEMPTS} failed (HTTP ${response.status})`,
        );
        if (!isRetryableHttpStatus(response.status) || attempt === MAX_DELIVERY_ATTEMPTS) {
          throw err;
        }
      } catch (cause) {
        lastError = cause instanceof Error ? cause : new Error('Resend email network error');
        if (attempt === MAX_DELIVERY_ATTEMPTS) {
          console.error(
            `[ResendEmailDeliveryGateway] delivery failed permanently after ${MAX_DELIVERY_ATTEMPTS} attempts: ${lastError.message}`,
          );
          throw lastError;
        }
        console.error(
          `[ResendEmailDeliveryGateway] attempt ${attempt}/${MAX_DELIVERY_ATTEMPTS} error (${lastError.message}); retrying`,
        );
      }

      const delay = RETRY_BACKOFF_MS[attempt - 1] ?? 900;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    throw lastError ?? new Error('Resend email delivery failed');
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
