const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateLogin(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];

  const rawEmail = input.email;
  const email = typeof rawEmail === 'string' ? rawEmail.trim() : '';
  if (typeof rawEmail !== 'string') {
    errors.push({ field: 'email', message: 'Email is required' });
  } else if (!EMAIL_REGEX.test(email)) {
    errors.push({ field: 'email', message: 'Enter a valid email address' });
  }

  const password = input.password;
  if (typeof password !== 'string' || password.length === 0) {
    errors.push({ field: 'password', message: 'Password is required' });
  } else if (password.length > 128) {
    errors.push({ field: 'password', message: 'Password is too long' });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return { data: { email, password }, errors: null };
}

module.exports = { validateLogin };
