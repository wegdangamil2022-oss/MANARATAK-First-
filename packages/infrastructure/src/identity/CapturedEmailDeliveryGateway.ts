import { IEmailDeliveryGateway, SendVerificationEmailInput, SendPasswordResetEmailInput } from '@manaratak/domain';

export interface CapturedEmailDeliveryOptions {
  logToConsole?: boolean;
}

export class CapturedEmailDeliveryGateway implements IEmailDeliveryGateway {
  private dispatchedEmails: SendVerificationEmailInput[] = [];
  private dispatchedResetEmails: SendPasswordResetEmailInput[] = [];

  constructor(private readonly options: CapturedEmailDeliveryOptions = {}) {}

  public async sendVerificationEmail(input: SendVerificationEmailInput): Promise<void> {
    this.dispatchedEmails.push({ ...input });
    if (this.options.logToConsole) {
      console.info(
        [
          '',
          '====================================================',
          '[MANARATAK DEV EMAIL] Verification Code (OTP)',
          `To      : ${input.email}`,
          `Name    : ${input.displayName}`,
          `Code    : ${input.token}`,
          'Expires : 15 minutes',
          '====================================================',
          '',
        ].join('\n'),
      );
    }
  }

  public getDispatchedEmails(): SendVerificationEmailInput[] {
    return [...this.dispatchedEmails];
  }

  public getLastDispatchedEmail(): SendVerificationEmailInput | undefined {
    return this.dispatchedEmails[this.dispatchedEmails.length - 1];
  }

  public async sendPasswordResetEmail(input: SendPasswordResetEmailInput): Promise<void> {
    this.dispatchedResetEmails.push({ ...input });
    if (this.options.logToConsole) {
      console.info(
        [
          '',
          '====================================================',
          '[MANARATAK DEV EMAIL] Password Reset Token',
          `To      : ${input.email}`,
          `Name    : ${input.displayName}`,
          `Token   : ${input.token}`,
          '====================================================',
          '',
        ].join('\n'),
      );
    }
  }

  public getDispatchedResetEmails(): SendPasswordResetEmailInput[] {
    return [...this.dispatchedResetEmails];
  }

  public getLastDispatchedResetEmail(): SendPasswordResetEmailInput | undefined {
    return this.dispatchedResetEmails[this.dispatchedResetEmails.length - 1];
  }

  public clear(): void {
    this.dispatchedEmails = [];
    this.dispatchedResetEmails = [];
  }
}
