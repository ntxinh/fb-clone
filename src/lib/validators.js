const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * @param {{username:string,email:string,password:string,passwordConfirm:string}} input
 * @returns {Record<string,string>} map of field -> error message (empty when valid)
 */
export function validateSignup(input) {
  const errors = {};
  if (!input.username || input.username.trim().length < 3) {
    errors.username = "Username must be at least 3 characters.";
  }
  if (!input.email || !EMAIL_RE.test(input.email)) {
    errors.email = "Enter a valid email address.";
  }
  if (!input.password || input.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }
  if (input.passwordConfirm !== input.password) {
    errors.passwordConfirm = "Passwords do not match.";
  }
  return errors;
}

/**
 * @param {{identity:string,password:string}} input
 * @returns {Record<string,string>}
 */
export function validateLogin(input) {
  const errors = {};
  if (!input.identity || input.identity.trim() === "") {
    errors.identity = "Email or username is required.";
  }
  if (!input.password || input.password === "") {
    errors.password = "Password is required.";
  }
  return errors;
}
