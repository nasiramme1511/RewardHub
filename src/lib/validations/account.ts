import { z } from "zod";

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must contain at least 2 characters.")
    .max(100, "Full name cannot exceed 100 characters."),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Enter your current password.")
      .max(128, "Password is too long."),

    newPassword: z
      .string()
      .min(10, "New password must contain at least 10 characters.")
      .max(128, "Password cannot exceed 128 characters."),

    confirmNewPassword: z.string(),
  })
  .refine(
    (data) => data.newPassword === data.confirmNewPassword,
    {
      message: "New passwords do not match.",
      path: ["confirmNewPassword"],
    }
  )
  .refine(
    (data) => data.currentPassword !== data.newPassword,
    {
      message: "Choose a different password from your current one.",
      path: ["newPassword"],
    }
  );
