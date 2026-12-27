// The backend's own rules, checked in the form so that people see them before
// they submit. The backend still has the last word.

export const USERNAME_PATTERN = "[a-zA-Z0-9_]{3,}";
export const USERNAME_HINT =
  "At least 3 characters: letters, numbers and underscores.";

export const PASSWORD_PATTERN = "(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}";
export const PASSWORD_HINT =
  "At least 8 characters, with an uppercase letter, a lowercase letter and a number.";
