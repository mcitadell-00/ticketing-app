import { z } from "zod";

const GHS_PRICE_PATTERN = /^\d+(?:\.\d{1,2})?$/;
const MAX_PRICE_PESEWAS = 1_000_000_000; // GH₵10,000,000.00
export const MAX_TICKETS_PER_USER_PER_EVENT = 4;

/**
 * Converts a GH₵ string (e.g. "0", "50", "150.5", "150.50") to exact integer pesewas.
 * Returns null when the input is invalid, negative, has more than 2 decimal places,
 * or exceeds the database limit.
 */
export function parseGhsToPesewas(raw: string): number | null {
  const cleaned = raw.trim();
  if (!GHS_PRICE_PATTERN.test(cleaned)) {
    return null;
  }

  const [wholePart, fractionalPart = ""] = cleaned.split(".");
  const paddedFraction = fractionalPart.padEnd(2, "0");
  const whole = Number(wholePart);
  const fraction = Number(paddedFraction);

  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(fraction)) {
    return null;
  }

  const pesewas = whole * 100 + fraction;
  if (!Number.isSafeInteger(pesewas) || pesewas < 0 || pesewas > MAX_PRICE_PESEWAS) {
    return null;
  }

  return pesewas;
}

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const signupSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters.")
    .max(72, "Password must be 72 characters or fewer."),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(6, "Password must be at least 6 characters.")
      .max(72, "Password must be 72 characters or fewer."),
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const ticketTypeInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a ticket type name.")
    .max(80, "Ticket type name must be 80 characters or fewer."),
  price: z
    .string()
    .trim()
    .min(1, "Enter a price in GH₵ (use 0 for Free).")
    .refine((value) => parseGhsToPesewas(value) !== null, {
      message: "Enter a valid non-negative GH₵ amount (up to 2 decimal places).",
    }),
  quantityLimit: z
    .string()
    .trim()
    .min(1, "Enter a quantity limit.")
    .refine((value) => /^\d+$/.test(value), {
      message: "Quantity limit must be a whole number.",
    })
    .transform((value) => Number(value))
    .refine((value) => Number.isSafeInteger(value) && value >= 1 && value <= 1_000_000, {
      message: "Quantity limit must be between 1 and 1,000,000.",
    }),
});

export const createEventInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter an event name.")
      .max(120, "Event name must be 120 characters or fewer."),
    description: z
      .string()
      .trim()
      .max(2000, "Description must be 2,000 characters or fewer.")
      .optional()
      .default(""),
    eventDateIso: z
      .string()
      .trim()
      .min(1, "Choose the event date and time.")
      .refine((value) => !Number.isNaN(Date.parse(value)), {
        message: "Choose a valid date and time.",
      }),
    venue: z
      .string()
      .trim()
      .min(1, "Enter the event venue.")
      .max(200, "Venue must be 200 characters or fewer."),
    capacity: z
      .string()
      .trim()
      .min(1, "Enter the event capacity.")
      .refine((value) => /^\d+$/.test(value), {
        message: "Capacity must be a whole number.",
      })
      .transform((value) => Number(value))
      .refine((value) => Number.isSafeInteger(value) && value >= 1 && value <= 1_000_000, {
        message: "Capacity must be between 1 and 1,000,000.",
      }),
    ticketTypes: z
      .array(ticketTypeInputSchema)
      .min(1, "Add at least one ticket type.")
      .max(20, "You can add up to 20 ticket types."),
  })
  .superRefine((data, ctx) => {
    data.ticketTypes.forEach((tier, index) => {
      if (tier.quantityLimit > data.capacity) {
        ctx.addIssue({
          code: "custom",
          path: ["ticketTypes", index, "quantityLimit"],
          message: `Quantity limit cannot exceed event capacity (${data.capacity}).`,
        });
      }
    });
  });

export const claimFreeTicketsSchema = z.object({
  eventId: z.string().uuid("Invalid event."),
  ticketTypeId: z.string().uuid("Invalid ticket type."),
  quantity: z
    .string()
    .trim()
    .refine((value) => /^\d+$/.test(value), {
      message: "Choose a valid ticket quantity.",
    })
    .transform((value) => Number(value))
    .refine(
      (value) =>
        Number.isSafeInteger(value) &&
        value >= 1 &&
        value <= MAX_TICKETS_PER_USER_PER_EVENT,
      {
        message: `You can claim between 1 and ${MAX_TICKETS_PER_USER_PER_EVENT} tickets at a time.`,
      }
    ),
});

export const checkInCodeSchema = z.object({
  eventId: z.string().uuid("Invalid event."),
  code: z
    .string()
    .trim()
    .min(1, "Enter or scan a ticket code.")
    .max(200, "Ticket code is too long."),
});

export const walkInDeltaSchema = z.object({
  eventId: z.string().uuid("Invalid event."),
  delta: z.union([z.literal(1), z.literal(-1)]),
});

export type CreateEventFormValues = {
  name: string;
  description: string;
  eventDateIso: string;
  venue: string;
  capacity: string;
  ticketTypes: Array<{ name: string; price: string; quantityLimit: string }>;
};

export function sanitizeNextPath(nextPath: string | null | undefined): string {
  if (!nextPath) return "/";
  const trimmed = nextPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return "/";
  }
  return trimmed;
}
