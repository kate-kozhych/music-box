import * as yup from "yup";

import { passwordRule } from "@/features/auth/authForms";

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const profileSchema = yup.object({
  display_name: yup
    .string()
    .trim()
    .required("Enter a display name.")
    .max(50, "Use at most 50 characters."),
  bio: yup.string().max(300, "Use at most 300 characters.").default(""),
});

export const passwordSchema = yup.object({
  current_password: yup.string().required("Enter your current password."),
  new_password: passwordRule.notOneOf(
    [yup.ref("current_password")],
    "Choose a password different from the current one.",
  ),
  confirm_password: yup
    .string()
    .required("Repeat the new password.")
    .oneOf([yup.ref("new_password")], "The passwords don't match."),
});

export const deleteSchema = yup.object({
  password: yup.string().required("Enter your password to confirm."),
  confirm: yup
    .boolean()
    .oneOf([true], "Confirm that you understand this can't be undone.")
    .required(),
});

export type ProfileValues = yup.InferType<typeof profileSchema>;
export type PasswordValues = yup.InferType<typeof passwordSchema>;
export type DeleteValues = yup.InferType<typeof deleteSchema>;

export function avatarProblem(file: File): string | null {
  if (!AVATAR_TYPES.includes(file.type)) {
    return "Choose a JPEG, PNG or WebP image.";
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return "Choose an image of 2 MB or less.";
  }
  return null;
}

export function avatarBody(file: File): { file: string } {
  const form = new FormData();
  form.append("file", file);
  return form as unknown as { file: string };
}
