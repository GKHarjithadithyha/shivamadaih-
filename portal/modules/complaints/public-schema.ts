import { z } from "zod";

import { uuidSchema } from "@/lib/validation/common";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null);

const coordinate = (limit: number) =>
  z.union([
    z
      .literal("")
      .nullish()
      .transform(() => null),
    z
      .union([z.number(), z.string().trim().min(1)])
      .pipe(z.coerce.number<string | number>().min(-limit).max(limit)),
  ]);

/** Indian mobile number, ten digits, as the form asks for it. */
export const mobileSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number.");

export const complaintSubmissionSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    phone: mobileSchema,
    categoryId: uuidSchema,
    departmentId: z.union([
      z
        .literal("")
        .nullish()
        .transform(() => null),
      uuidSchema,
    ]),
    description: z.string().trim().min(5).max(4000),
    address: z.string().trim().min(1).max(200),
    landmark: optionalText(200),
    latitude: coordinate(90),
    longitude: coordinate(180),
    consent: z.literal("true", "Consent is required."),
    // Hidden from people. Only automated form fillers write here.
    website: z.literal("").nullish(),
  })
  .refine((value) => (value.latitude === null) === (value.longitude === null), {
    path: ["longitude"],
    message: "Send both coordinates or neither.",
  });

export type ComplaintSubmission = z.output<typeof complaintSubmissionSchema>;

export const trackRequestSchema = z.object({
  reference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^RSM-\d{4}-\d{6,}$/),
  phone: mobileSchema,
});

export const verifyRequestSchema = z.object({
  challenge: uuidSchema,
  code: z.string().regex(/^\d{6}$/),
});

export const trackingLinkSchema = z.object({ token: z.string().trim().min(1).max(200) });

export const citizenCodeSchema = z.object({ phone: mobileSchema });

export const citizenVerifySchema = z.object({
  phone: mobileSchema,
  code: z.string().regex(/^\d{6}$/),
  challenge: z.string().max(200),
});

export const citizenOpenSchema = z.object({ reference: trackRequestSchema.shape.reference });

export const respondRequestSchema = z.discriminatedUnion("choice", [
  z.object({
    choice: z.literal("feedback"),
    rating: z.number().int().min(1).max(5),
    note: optionalText(2000),
  }),
  z.object({ choice: z.literal("reopen"), note: z.string().trim().min(1).max(2000) }),
]);

export type CitizenResponse = z.output<typeof respondRequestSchema>;
