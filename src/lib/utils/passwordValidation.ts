import { z } from "zod";

/**
 * Ported 1-to-1 from:
 * - twttr-clone-central/src/lib/utils/passwordValidation.ts
 * - twttr-clone-central/src/pages/Auth.tsx (signInSchema, signUpSchema, strength meter)
 */

export const STRONG_PASSWORD_REGEX = {
  upper: /[A-Z]/,
  lower: /[a-z]/,
  number: /[0-9]/,
  symbol: /[!@#$%^&*()_\-+=\[\]{};:'",.<>/?\\|`~]/,
  noSpace: /^\S+$/,
};

export const strongPasswordSchema = z
  .string()
  .min(10, "Must be at least 10 characters")
  .max(64, "Must be 64 characters or fewer")
  .regex(STRONG_PASSWORD_REGEX.noSpace, "Spaces are not allowed")
  .regex(STRONG_PASSWORD_REGEX.upper, "Must include an uppercase letter")
  .regex(STRONG_PASSWORD_REGEX.lower, "Must include a lowercase letter")
  .regex(STRONG_PASSWORD_REGEX.number, "Must include a number")
  .regex(STRONG_PASSWORD_REGEX.symbol, "Must include a symbol (e.g. !@#$%)");

export const signInSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const signUpSchema = z
  .object({
    username: z
      .string()
      .min(3, "Username must be at least 3 characters")
      .max(20, "Username must be less than 20 characters")
      .regex(
        /^[a-zA-Z0-9_]+$/,
        "Username can only contain letters, numbers, and underscores"
      ),
    email: z.string().email("Invalid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirmPassword: z.string(),
    acceptTerms: z.boolean().refine((val) => val === true, {
      message: "You must accept the terms and conditions",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

export function calculatePasswordStrength(password: string): number {
  let strength = 0;
  if (password.length >= 8) strength += 25;
  if (password.length >= 12) strength += 25;
  if (STRONG_PASSWORD_REGEX.upper.test(password)) strength += 15;
  if (STRONG_PASSWORD_REGEX.lower.test(password)) strength += 15;
  if (STRONG_PASSWORD_REGEX.number.test(password)) strength += 10;
  if (STRONG_PASSWORD_REGEX.symbol.test(password)) strength += 10;
  return Math.min(strength, 100);
}

export function getStrengthLabel(strength: number): {
  label: "Weak" | "Medium" | "Strong";
  colorClass: string;
  barClass: string;
} {
  if (strength < 40) {
    return {
      label: "Weak",
      colorClass: "text-destructive",
      barClass: "bg-destructive",
    };
  }
  if (strength < 70) {
    return {
      label: "Medium",
      colorClass: "text-amber-500",
      barClass: "bg-amber-500",
    };
  }
  return {
    label: "Strong",
    colorClass: "text-emerald-500",
    barClass: "bg-emerald-500",
  };
}
