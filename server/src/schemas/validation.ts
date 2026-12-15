import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().email("Email không hợp lệ."),
  password: z
    .string()
    .min(6, "Mật khẩu phải có ít nhất 6 ký tự.")
    .max(72, "Mật khẩu tối đa 72 ký tự."),
  fullName: z
    .string()
    .trim()
    .min(2, "Họ tên phải có ít nhất 2 ký tự.")
    .max(80, "Họ tên tối đa 80 ký tự."),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Email không hợp lệ."),
  password: z.string().min(1, "Vui lòng nhập mật khẩu."),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự.").max(80).optional(),
  avatarUrl: z.string().url("URL ảnh đại diện không hợp lệ.").nullable().optional(),
  travelProfile: z
    .object({
      defaultOrigin: z.string().trim().min(2).max(80).optional(),
      defaultTravelers: z.number().int().min(1).max(30).optional(),
      typicalBudgetVnd: z.number().int().min(300_000).max(500_000_000).optional(),
      favoriteStyles: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
      preferredTransport: z.string().trim().min(1).max(80).optional(),
      preferredAccommodation: z.string().trim().min(1).max(80).optional(),
      avoidConditions: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
    })
    .optional(),
});

export const aiChatSchema = z
  .object({
    message: z.string().max(4000, "Tin nhắn quá dài.").optional().default(""),
    tripId: z.string().trim().nullable().optional(),
    threadId: z.string().trim().nullable().optional(),
    selectedPackageTier: z.enum(["budget", "balanced", "experience"]).nullable().optional(),
    useTravelProfile: z.boolean().optional().default(true),
    language: z.enum(["vi", "en"]).optional().default("vi"),
  })
  .refine(
    (val) => Boolean(val.message.trim() || val.selectedPackageTier),
    "Vui lòng nhập nội dung yêu cầu hoặc chọn một gói du lịch."
  );

export const claimTripSchema = z.object({
  threadId: z.string().trim().min(3, "threadId không hợp lệ."),
  customTitle: z.string().trim().max(140).nullable().optional(),
});

const checklistItemSchema = z.object({
  id: z.string().trim().min(1).max(64),
  label: z.string().trim().min(1, "Nội dung checklist không được trống.").max(200),
  category: z.enum(["booking", "packing", "document", "other"]).default("other"),
  completed: z.boolean().default(false),
});

const expenseItemSchema = z.object({
  id: z.string().trim().min(1).max(64),
  category: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1, "Tên khoản chi không được trống.").max(160),
  amountVnd: z.number().min(0, "Số tiền không được âm.").max(500_000_000),
  paidBy: z.string().trim().max(80).default(""),
  spentAt: z.string().datetime().optional(),
});

export const updateTripEditsSchema = z.object({
  status: z.enum(["draft", "comparing", "planned", "completed"]).optional(),
  customTitle: z.string().trim().max(140).nullable().optional(),
  coverImageUrl: z.string().max(500).nullable().optional(),
  startDate: z.string().datetime().nullable().optional(),
  endDate: z.string().datetime().nullable().optional(),
  personalNotes: z.string().max(5000).optional(),
  manualItineraryMarkdown: z.string().max(60000).nullable().optional(),
  preferManualItinerary: z.boolean().optional(),
  checklist: z.array(checklistItemSchema).max(100).optional(),
  actualExpenses: z.array(expenseItemSchema).max(200).optional(),
});

export const toggleShareSchema = z.object({
  isPublic: z.boolean(),
});

export const favoriteBodySchema = z.object({
  note: z.string().trim().max(300).optional().default(""),
});

export const destinationsQuerySchema = z.object({
  search: z.string().trim().optional(),
  macroRegion: z.enum(["Miền Bắc", "Miền Trung", "Tây Nguyên", "Miền Nam"]).optional(),
  region: z.string().trim().optional(),
  tag: z.string().trim().optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(65),
});
