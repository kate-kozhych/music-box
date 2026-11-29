import * as yup from "yup";

export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,30}$/;

export const passwordRule = yup
  .string()
  .required("Choose a password.")
  .min(8, "Use at least 8 characters.")
  .max(128, "Use at most 128 characters.")
  .matches(/[a-z]/, "Include a lower-case letter.")
  .matches(/[A-Z]/, "Include an upper-case letter.")
  .matches(/\d/, "Include a digit.");

export const loginSchema = yup.object({
  identifier: yup.string().trim().required("Enter your username or email.").max(254),
  password: yup.string().required("Enter your password.").max(128),
});

export const registerSchema = yup.object({
  username: yup
    .string()
    .trim()
    .required("Choose a username.")
    .matches(USERNAME_PATTERN, "Use 3–30 letters, digits or underscores."),
  display_name: yup
    .string()
    .trim()
    .required("Enter a display name.")
    .max(50, "Use at most 50 characters."),
  email: yup
    .string()
    .trim()
    .required("Enter your email.")
    .email("Enter a valid email address.")
    .max(254),
  password: passwordRule,
});

export type LoginValues = yup.InferType<typeof loginSchema>;
export type RegisterValues = yup.InferType<typeof registerSchema>;
