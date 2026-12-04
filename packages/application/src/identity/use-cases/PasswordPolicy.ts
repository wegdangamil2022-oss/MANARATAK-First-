const COMMON_WEAK_PASSWORDS = new Set([
  '12345678',
  '123456789',
  '1234567890',
  '00000000',
  '11111111',
  'password',
  'password1',
  'password123',
  'qwerty123',
  'qwertyuiop',
  'admin123',
  'letmein123',
  'iloveyou',
  'welcome123',
]);

/** Shared registration, reset and authenticated change policy. Passwords are never trimmed. */
export function assertPasswordPolicy(password: string): void {
  if (typeof password !== 'string' || password.length < 8) {
    throw Object.assign(new Error('Password must be at least 8 characters long'), { code: 'PASSWORD_TOO_SHORT' });
  }
  if (password.length > 128) {
    throw Object.assign(new Error('Password must not exceed 128 characters'), { code: 'PASSWORD_TOO_LONG' });
  }
  const lowered = password.trim().toLowerCase();
  if (!lowered || /^(.)\1+$/.test(password) || COMMON_WEAK_PASSWORDS.has(lowered)) {
    throw Object.assign(
      new Error('Password is too weak; choose a stronger combination of characters'),
      { code: 'PASSWORD_TOO_WEAK' },
    );
  }
}
