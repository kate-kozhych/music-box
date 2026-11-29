import * as yup from "yup";

export const REVIEW_MAX = 5000;

export const reviewSchema = yup.object({
  body: yup
    .string()
    .required("Write something before publishing.")
    .test("not-blank", "Write something before publishing.", (value) => value.trim().length > 0)
    .test(
      "max-code-points",
      `Use at most ${REVIEW_MAX} characters.`,
      (value) => [...value].length <= REVIEW_MAX,
    ),
});

export type ReviewValues = yup.InferType<typeof reviewSchema>;

export function codePoints(value: string): number {
  return [...value].length;
}
