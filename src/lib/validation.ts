import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Password must contain at least one letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  businessName: z.string().trim().min(2, "Business name is required").max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, "Invalid reset token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Password must contain at least one letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
});

export const aiSettingsSchema = z.object({
  defaultStyle: z.enum([
    "friendly",
    "professional",
    "funny",
    "promotional",
    "short_direct",
  ]),
  replyMode: z.enum(["auto", "approval"]),
  commentAutoReply: z.boolean(),
  dmAutoReply: z.boolean(),
  customInstructions: z.string().max(2000).default(""),
  ignoreSpam: z.boolean(),
  preventDuplicates: z.boolean(),
  confidenceThreshold: z.number().min(0.1).max(0.99),
  handoffKeywords: z.array(z.string().trim().min(1).max(50)).max(50),
  fallbackMessage: z.string().trim().min(10).max(600),
  strictGrounding: z.boolean(),
  model: z.string().trim().min(3).max(60).optional(),
});

export const knowledgeDocSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(140),
  category: z.enum([
    "BUSINESS_INFO",
    "PRODUCT",
    "SERVICE",
    "PRICING",
    "FAQ",
    "POLICY",
    "CONTACT",
  ]),
  content: z.string().trim().min(10, "Content must be at least 10 characters").max(20000),
  sourceFileName: z.string().max(180).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const automationRuleSchema = z.object({
  name: z.string().trim().min(2, "Rule name is required").max(120),
  description: z.string().max(500).default(""),
  templateKey: z.string().max(60).optional().nullable(),
  isActive: z.boolean().default(true),
  triggerEvent: z.enum(["COMMENT_CREATED", "DM_RECEIVED", "BOTH"]),
  matchType: z.enum(["KEYWORDS", "INTENT", "ALL"]),
  keywords: z.array(z.string().trim().min(1).max(60)).max(40).default([]),
  conditions: z.record(z.unknown()).optional(),
  replyMode: z.enum(["AI", "TEMPLATE", "HYBRID"]),
  replyTemplate: z.string().max(1000).default(""),
  aiInstructions: z.string().max(1000).default(""),
  replyStyle: z
    .enum(["friendly", "professional", "funny", "promotional", "short_direct"])
    .default("friendly"),
  followUpActions: z.array(z.string().trim().max(80)).max(15).default([]),
  handoffToHuman: z.boolean().default(false),
  priority: z.number().int().min(0).max(100).default(10),
});

export const replyTemplateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.string().trim().max(50).default("general"),
  channel: z.enum(["DM", "COMMENT", "BOTH"]).default("BOTH"),
  body: z.string().trim().min(5).max(1000),
});

export const conversationUpdateSchema = z.object({
  status: z.enum(["OPEN", "PENDING", "RESOLVED"]).optional(),
  aiPaused: z.boolean().optional(),
  assignedToId: z.string().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
  isLead: z.boolean().optional(),
  unreadCount: z.number().int().min(0).optional(),
});

export const sendMessageSchema = z.object({
  body: z.string().trim().min(1, "Message cannot be empty").max(1500),
  approveDraftId: z.string().optional(),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: z.enum(["ADMIN", "AGENT"]),
});

export const businessProfileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  industry: z.string().trim().min(2).max(80),
  website: z
    .string()
    .trim()
    .max(250)
    .optional()
    .nullable()
    .refine(
      (v) => !v || /^https?:\/\//i.test(v),
      "Website must start with http:// or https://"
    ),
  description: z.string().max(1000).optional().nullable(),
  timezone: z.string().trim().min(2).max(60).default("UTC"),
  supportEmail: z
    .string()
    .trim()
    .email("Enter a valid support email")
    .optional()
    .nullable()
    .or(z.literal("")),
  dataRetentionDays: z.number().int().min(30).max(1095).optional(),
});

export const simulateEventSchema = z.object({
  type: z.enum(["COMMENT", "DM"]),
  username: z.string().trim().min(1).max(50).default("demo_customer"),
  text: z.string().trim().min(1).max(1000),
  mediaCaption: z.string().max(300).optional(),
});

export const supportTicketSchema = z.object({
  subject: z.string().trim().min(4).max(140),
  category: z.enum(["general", "meta_setup", "billing", "ai_quality", "bug"]),
  message: z.string().trim().min(10).max(3000),
});
