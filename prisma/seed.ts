import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";

const prisma = new PrismaClient();

function encryptDemoToken(plain: string): string {
  const keyHex =
    process.env.ENCRYPTION_KEY && process.env.ENCRYPTION_KEY.length >= 32
      ? process.env.ENCRYPTION_KEY
      : "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  const key = crypto.createHash("sha256").update(keyHex).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

function getPeriodKey(date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function main() {
  console.log("Seeding SocialReply AI database...");

  // 1. Seed Subscription Plans (always upserted)
  const plans = [
    {
      code: "FREE",
      name: "Free",
      description: "Explore SocialReply AI and test automations with a single account.",
      priceMonthly: 0,
      priceAnnual: 0,
      maxAccounts: 1,
      maxAiRepliesPerMonth: 100,
      maxTeamMembers: 1,
      maxKbDocs: 10,
      features: JSON.stringify([
        "1 Instagram Professional account",
        "100 AI replies / month",
        "Basic comment & DM rules",
        "Unified inbox",
        "Up to 10 Knowledge Base docs",
        "Community support",
      ]),
      isPopular: false,
      sortOrder: 0,
    },
    {
      code: "STARTER",
      name: "Starter",
      description: "Perfect for growing creators and local businesses automating daily queries.",
      priceMonthly: 2900,
      priceAnnual: 2400,
      maxAccounts: 2,
      maxAiRepliesPerMonth: 1500,
      maxTeamMembers: 3,
      maxKbDocs: 50,
      features: JSON.stringify([
        "2 Instagram Professional accounts",
        "1,500 AI replies / month",
        "All 5 AI reply styles & tone rules",
        "Lead detection & spam filtering",
        "Up to 50 Knowledge Base docs",
        "3 team seats with roles",
        "Email support",
      ]),
      isPopular: false,
      sortOrder: 1,
    },
    {
      code: "PRO",
      name: "Pro",
      description: "Built for e-commerce brands scaling sales, support, and lead capture.",
      priceMonthly: 7900,
      priceAnnual: 6500,
      maxAccounts: 5,
      maxAiRepliesPerMonth: 7500,
      maxTeamMembers: 10,
      maxKbDocs: 200,
      features: JSON.stringify([
        "5 Instagram Professional accounts",
        "7,500 AI replies / month",
        "Priority automation engine",
        "Manual approval queue & AI drafts",
        "Up to 200 Knowledge Base docs",
        "10 team seats + audit logs",
        "Full analytics & export",
        "Priority support",
      ]),
      isPopular: true,
      sortOrder: 2,
    },
    {
      code: "AGENCY",
      name: "Agency",
      description: "Multi-brand automation power for agencies and social media teams.",
      priceMonthly: 19900,
      priceAnnual: 16500,
      maxAccounts: 20,
      maxAiRepliesPerMonth: 35000,
      maxTeamMembers: 50,
      maxKbDocs: 1000,
      features: JSON.stringify([
        "20 Instagram Professional accounts",
        "35,000 AI replies / month",
        "50 team seats & RBAC permissions",
        "1,000 Knowledge Base docs",
        "Dedicated onboarding & SLA",
        "Custom webhook integrations",
        "Advanced audit & retention controls",
      ]),
      isPopular: false,
      sortOrder: 3,
    },
  ];

  const planMap: Record<string, string> = {};
  for (const plan of plans) {
    const upserted = await prisma.subscriptionPlan.upsert({
      where: { code: plan.code },
      update: plan,
      create: plan,
    });
    planMap[plan.code] = upserted.id;
  }

  // 2. Seed Demo Workspace (clearly labeled as demo data)
  const demoEmail = "demo@socialreply.ai";
  const existingDemo = await prisma.user.findUnique({ where: { email: demoEmail } });
  if (existingDemo) {
    console.log("Demo workspace already exists. Skipping demo data creation.");
    return;
  }

  const passwordHash = await bcrypt.hash("DemoPass123!", 12);
  const agentPasswordHash = await bcrypt.hash("AgentPass123!", 12);

  const business = await prisma.business.create({
    data: {
      name: "Velour Botanicals (Demo)",
      slug: "velour-botanicals-demo",
      industry: "E-commerce & Skincare",
      website: "https://velourbotanicals.example.com",
      description:
        "Velour Botanicals crafts small-batch vegan skincare powered by cold-pressed botanical oils. Ships nationwide in 2-4 business days.",
      timezone: "America/New_York",
      supportEmail: "hello@velourbotanicals.example.com",
      onboardingStep: 4,
      onboardingCompleted: true,
    },
  });

  const owner = await prisma.user.create({
    data: {
      email: demoEmail,
      name: "Maya Patel",
      passwordHash,
      emailVerified: true,
      activeBusinessId: business.id,
      lastLoginAt: new Date(),
    },
  });

  const agent = await prisma.user.create({
    data: {
      email: "jordan@socialreply.ai",
      name: "Jordan Lee",
      passwordHash: agentPasswordHash,
      emailVerified: true,
      activeBusinessId: business.id,
    },
  });

  await prisma.teamMember.createMany({
    data: [
      {
        businessId: business.id,
        userId: owner.id,
        role: "OWNER",
        status: "ACTIVE",
        joinedAt: new Date(),
      },
      {
        businessId: business.id,
        userId: agent.id,
        role: "AGENT",
        status: "ACTIVE",
        joinedAt: new Date(),
      },
      {
        businessId: business.id,
        invitedEmail: "sofia.agency@example.com",
        role: "ADMIN",
        status: "INVITED",
        invitedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
    ],
  });

  await prisma.aISettings.create({
    data: {
      businessId: business.id,
      defaultStyle: "friendly",
      replyMode: "approval",
      commentAutoReply: true,
      dmAutoReply: true,
      customInstructions:
        "Warm, confident, skincare-savvy tone. Keep replies concise (1-3 sentences). Always cite exact prices from the Knowledge Base and never promise unverified medical claims.",
      ignoreSpam: true,
      preventDuplicates: true,
      confidenceThreshold: 0.65,
      handoffKeywords: JSON.stringify([
        "human",
        "agent",
        "refund",
        "allergic",
        "complaint",
        "damaged",
        "manager",
      ]),
      fallbackMessage:
        "Thanks for messaging Velour Botanicals! I want to make sure you get the exact right answer, so I've looped in our skincare specialist to reply shortly.",
      strictGrounding: true,
      model: "gpt-4o-mini",
    },
  });

  // Subscription (PRO plan in DEMO mode)
  const periodEnd = new Date();
  periodEnd.setDate(periodEnd.getDate() + 22);
  const sub = await prisma.subscription.create({
    data: {
      businessId: business.id,
      planId: planMap.PRO,
      status: "ACTIVE",
      billingCycle: "MONTHLY",
      billingMode: "DEMO",
      currentPeriodEnd: periodEnd,
    },
  });

  await prisma.usageRecord.create({
    data: {
      businessId: business.id,
      periodKey: getPeriodKey(),
      aiRepliesUsed: 412,
      commentsHandled: 238,
      dmsHandled: 174,
      leadsCaptured: 47,
    },
  });

  await prisma.payment.createMany({
    data: [
      {
        businessId: business.id,
        subscriptionId: sub.id,
        amountCents: 7900,
        status: "DEMO",
        invoiceNumber: "INV-2026-1002",
        description: "Pro Plan — Monthly (Demo Mode)",
        paidAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
      },
      {
        businessId: business.id,
        subscriptionId: sub.id,
        amountCents: 7900,
        status: "DEMO",
        invoiceNumber: "INV-2026-0902",
        description: "Pro Plan — Monthly (Demo Mode)",
        paidAt: new Date(Date.now() - 38 * 24 * 60 * 60 * 1000),
      },
    ],
  });

  // Demo Instagram Account
  const igAccount = await prisma.instagramAccount.create({
    data: {
      businessId: business.id,
      igUserId: "demo_ig_17841400991234",
      username: "velourbotanicals.demo",
      name: "Velour Botanicals",
      accountType: "BUSINESS",
      followersCount: 28450,
      mediaCount: 164,
      connectionMode: "DEMO",
      status: "CONNECTED",
      webhookSubscribed: true,
      permissions: JSON.stringify([
        "instagram_basic",
        "instagram_manage_comments",
        "instagram_manage_messages",
        "pages_manage_metadata",
      ]),
      lastSyncedAt: new Date(Date.now() - 15 * 60 * 1000),
    },
  });

  await prisma.oAuthToken.create({
    data: {
      instagramAccountId: igAccount.id,
      encryptedAccessToken: encryptDemoToken("DEMO_TOKEN_NOT_VALID_FOR_LIVE_META_API"),
      tokenType: "bearer",
      expiresAt: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
      scopes: JSON.stringify([
        "instagram_basic",
        "instagram_manage_comments",
        "instagram_manage_messages",
      ]),
    },
  });

  // Knowledge Base Documents
  await prisma.knowledgeDocument.createMany({
    data: [
      {
        businessId: business.id,
        title: "Product Catalogue & Pricing",
        category: "PRICING",
        content:
          "Radiance Vitamin C Serum (30ml): $48.00 — Brightening serum with 15% L-ascorbic acid and squalane. In stock.\nCloud Barrier Moisturizer (50ml): $42.00 — Ceramide-rich daily gel cream for sensitive skin. In stock.\nBotanical Cleansing Oil (120ml): $34.00 — Cold-pressed jojoba & chamomile makeup remover. In stock.\nGlow Starter Bundle (Serum + Moisturizer + Cleanser): $99.00 (Save $25). In stock.\nOvernight Repair Balm (40ml): $54.00 — Currently out of stock; restocking next Friday.",
        isActive: true,
        tokenEstimate: 98,
      },
      {
        businessId: business.id,
        title: "Shipping & Return Policy",
        category: "POLICY",
        content:
          "Standard US Shipping: $5.95 (Free on orders over $65). Delivery takes 2–4 business days after dispatch.\nExpress Shipping: $14.00 (1–2 business days).\nInternational Shipping: Available to Canada, UK, and EU ($18 flat rate, 7–12 business days).\nReturns: 30-day money-back guarantee on gently used or unopened products. Email hello@velourbotanicals.example.com with your order number to start a prepaid return label.",
        isActive: true,
        tokenEstimate: 84,
      },
      {
        businessId: business.id,
        title: "Business Hours & Contact Details",
        category: "CONTACT",
        content:
          "Support Hours: Monday to Friday, 9:00 AM – 6:00 PM EST. Saturday 10:00 AM – 3:00 PM EST. Closed Sundays.\nEmail: hello@velourbotanicals.example.com\nShowroom & Pickup Studio: 248 Mercer St, Suite 3B, New York, NY 10012 (appointments recommended).\nWebsite: https://velourbotanicals.example.com",
        isActive: true,
        tokenEstimate: 64,
      },
      {
        businessId: business.id,
        title: "Skin Safety & Ingredients FAQ",
        category: "FAQ",
        content:
          "Are products vegan and cruelty-free? Yes, 100% vegan, Leaping Bunny certified cruelty-free, paraben-free, and synthetic-fragrance free.\nSafe for sensitive skin? Yes, all formulas are dermatologist-tested for sensitive skin. We recommend patch-testing the Vitamin C Serum behind your ear first.\nHow long does one 30ml serum last? Approximately 6–8 weeks with daily morning use (3–4 drops).",
        isActive: true,
        tokenEstimate: 80,
      },
      {
        businessId: business.id,
        title: "Consultations & Skin Routine Bookings",
        category: "SERVICE",
        content:
          "We offer complimentary 15-minute virtual skincare consultations with our licensed esthetician every Tuesday and Thursday between 11 AM and 4 PM EST. Customers can share their email in DMs or book directly via https://velourbotanicals.example.com/consultations.",
        isActive: true,
        tokenEstimate: 52,
      },
    ],
  });

  // Automation Rules
  const priceRule = await prisma.automationRule.create({
    data: {
      businessId: business.id,
      name: "Price & Bundle Inquiries",
      description: "Answers pricing questions accurately from the Knowledge Base and highlights the $99 bundle.",
      templateKey: "price_inquiry",
      isActive: true,
      triggerEvent: "BOTH",
      matchType: "KEYWORDS",
      keywords: JSON.stringify(["price", "cost", "how much", "bundle", "discount", "rate"]),
      replyMode: "AI",
      replyStyle: "friendly",
      aiInstructions: "Share exact prices from the Knowledge Base and briefly mention the Glow Starter Bundle saves $25.",
      followUpActions: JSON.stringify(["tag:price-inquiry", "mark:lead"]),
      priority: 1,
      triggerCount: 148,
      lastTriggeredAt: new Date(Date.now() - 25 * 60 * 1000),
    },
  });

  const productRule = await prisma.automationRule.create({
    data: {
      businessId: business.id,
      name: "Product Availability & Ingredients",
      description: "Provides details on serum, moisturizer, cleansing oil, and restock dates.",
      templateKey: "product_inquiry",
      isActive: true,
      triggerEvent: "BOTH",
      matchType: "KEYWORDS",
      keywords: JSON.stringify(["serum", "moisturizer", "cleanser", "balm", "vegan", "stock", "available"]),
      replyMode: "AI",
      replyStyle: "friendly",
      aiInstructions: "Verify availability strictly from the KB. Note Overnight Repair Balm is out of stock until next Friday.",
      followUpActions: JSON.stringify(["tag:product-interest"]),
      priority: 2,
      triggerCount: 112,
      lastTriggeredAt: new Date(Date.now() - 60 * 60 * 1000),
    },
  });

  await prisma.automationRule.createMany({
    data: [
      {
        businessId: business.id,
        name: "Order & Shipping Tracker",
        description: "Shares shipping rates, delivery times, and escalates specific order issues.",
        templateKey: "order_inquiry",
        isActive: true,
        triggerEvent: "DM_RECEIVED",
        matchType: "KEYWORDS",
        keywords: JSON.stringify(["order", "shipping", "delivery", "track", "where is my", "return"]),
        replyMode: "HYBRID",
        replyTemplate: "Standard US shipping is $5.95 (free over $65) and arrives in 2–4 business days. If you're checking an existing order, share your order number and our team will look it up right away!",
        replyStyle: "professional",
        followUpActions: JSON.stringify(["tag:order-support"]),
        priority: 3,
        triggerCount: 64,
        lastTriggeredAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
      },
      {
        businessId: business.id,
        name: "Consultation Booking Flow",
        description: "Captures leads interested in 1-on-1 skincare consultations.",
        templateKey: "booking",
        isActive: true,
        triggerEvent: "BOTH",
        matchType: "KEYWORDS",
        keywords: JSON.stringify(["book", "consultation", "appointment", "routine", "recommend"]),
        replyMode: "TEMPLATE",
        replyTemplate: "We'd love to help build your routine! Our 15-minute virtual consultations are complimentary (Tue & Thu, 11 AM–4 PM EST). Drop your email here or book at https://velourbotanicals.example.com/consultations.",
        replyStyle: "friendly",
        followUpActions: JSON.stringify(["mark:lead", "tag:consultation"]),
        priority: 4,
        triggerCount: 39,
        lastTriggeredAt: new Date(Date.now() - 5 * 60 * 60 * 1000),
      },
      {
        businessId: business.id,
        name: "Escalation & Refund Handoff",
        description: "Automatically pauses AI and routes refund/allergy/complaint DMs to human team.",
        templateKey: "handoff",
        isActive: true,
        triggerEvent: "DM_RECEIVED",
        matchType: "KEYWORDS",
        keywords: JSON.stringify(["refund", "allergic", "damaged", "complaint", "speak to human"]),
        replyMode: "TEMPLATE",
        replyTemplate: "I'm so sorry for any trouble! I'm pausing our automated assistant and connecting you directly with a member of our care team right now.",
        replyStyle: "professional",
        followUpActions: JSON.stringify(["handoff:human", "tag:urgent"]),
        handoffToHuman: true,
        priority: 0,
        triggerCount: 11,
        lastTriggeredAt: new Date(Date.now() - 18 * 60 * 60 * 1000),
      },
    ],
  });

  // Reply Templates
  await prisma.replyTemplate.createMany({
    data: [
      {
        businessId: business.id,
        name: "Welcome & Bundle Offer",
        category: "sales",
        channel: "DM",
        body: "Hi {{name}}! Thanks for reaching out to Velour Botanicals. Our Glow Starter Bundle includes the Vitamin C Serum, Cloud Barrier Moisturizer, and Cleansing Oil for $99 (save $25). Want me to check if it fits your skin type?",
        variables: JSON.stringify(["name"]),
        usageCount: 31,
      },
      {
        businessId: business.id,
        name: "Comment Price Redirect",
        category: "pricing",
        channel: "COMMENT",
        body: "Hi @{{username}}! Our Radiance Vitamin C Serum is $48 and ships free on orders over $65. Feel free to DM us if you'd like help picking a bundle!",
        variables: JSON.stringify(["username"]),
        usageCount: 54,
      },
      {
        businessId: business.id,
        name: "Business Hours Quick Reply",
        category: "support",
        channel: "BOTH",
        body: "We're here Mon–Fri 9 AM–6 PM EST and Sat 10 AM–3 PM EST (closed Sundays). Our showroom is at 248 Mercer St, Suite 3B, NYC.",
        variables: JSON.stringify([]),
        usageCount: 19,
      },
    ],
  });

  // Demo Conversations & Messages
  const convo1 = await prisma.conversation.create({
    data: {
      businessId: business.id,
      instagramAccountId: igAccount.id,
      externalParticipantId: "demo_user_elena",
      participantUsername: "elena.glows",
      participantName: "Elena Ramirez",
      channel: "DM",
      status: "OPEN",
      intent: "price_inquiry",
      isLead: true,
      leadScore: 88,
      aiPaused: false,
      assignedToId: owner.id,
      lastMessagePreview: "How much is the Glow Starter Bundle and is shipping free?",
      lastMessageAt: new Date(Date.now() - 12 * 60 * 1000),
      unreadCount: 1,
      tags: JSON.stringify(["lead", "price-inquiry"]),
    },
  });

  await prisma.message.createMany({
    data: [
      {
        businessId: business.id,
        conversationId: convo1.id,
        direction: "INBOUND",
        senderType: "CUSTOMER",
        body: "Hi! I saw your reel about the Vitamin C serum. How much is the Glow Starter Bundle and is shipping free?",
        status: "SENT",
        intent: "price_inquiry",
        createdAt: new Date(Date.now() - 14 * 60 * 1000),
      },
      {
        businessId: business.id,
        conversationId: convo1.id,
        direction: "OUTBOUND",
        senderType: "AI",
        body: "Hi Elena! The Glow Starter Bundle (Vitamin C Serum + Cloud Barrier Moisturizer + Cleansing Oil) is $99, which saves you $25. Since it's over $65, standard US shipping (2–4 business days) is completely free! Would you like help checking if it suits your skin type?",
        status: "SENT",
        aiConfidence: 0.94,
        aiModel: "demo-grounded-kb",
        intent: "price_inquiry",
        ruleId: priceRule.id,
        kbSources: JSON.stringify(["Product Catalogue & Pricing", "Shipping & Return Policy"]),
        responseTimeMs: 1420,
        createdAt: new Date(Date.now() - 12 * 60 * 1000),
      },
    ],
  });

  const convo2 = await prisma.conversation.create({
    data: {
      businessId: business.id,
      instagramAccountId: igAccount.id,
      externalParticipantId: "demo_user_marcus",
      participantUsername: "marcus.k",
      participantName: "Marcus Kim",
      channel: "DM",
      status: "PENDING",
      intent: "support",
      isLead: false,
      leadScore: 25,
      aiPaused: true,
      assignedToId: agent.id,
      lastMessagePreview: "My bottle arrived slightly leaked — can I get a refund or replacement?",
      lastMessageAt: new Date(Date.now() - 48 * 60 * 1000),
      unreadCount: 2,
      tags: JSON.stringify(["urgent", "handoff"]),
    },
  });

  await prisma.message.createMany({
    data: [
      {
        businessId: business.id,
        conversationId: convo2.id,
        direction: "INBOUND",
        senderType: "CUSTOMER",
        body: "Hey, my bottle of Cleansing Oil arrived slightly leaked today. Can I get a refund or replacement?",
        status: "SENT",
        intent: "support",
        createdAt: new Date(Date.now() - 50 * 60 * 1000),
      },
      {
        businessId: business.id,
        conversationId: convo2.id,
        direction: "OUTBOUND",
        senderType: "AI",
        body: "I'm so sorry for any trouble! I'm pausing our automated assistant and connecting you directly with a member of our care team right now.",
        status: "SENT",
        aiConfidence: 0.91,
        aiModel: "demo-grounded-kb",
        intent: "support",
        responseTimeMs: 980,
        createdAt: new Date(Date.now() - 49 * 60 * 1000),
      },
    ],
  });

  await prisma.internalNote.create({
    data: {
      businessId: business.id,
      conversationId: convo2.id,
      authorId: agent.id,
      body: "Checking fulfillment log for Marcus — will issue replacement once order # is confirmed.",
    },
  });

  const convo3 = await prisma.conversation.create({
    data: {
      businessId: business.id,
      instagramAccountId: igAccount.id,
      externalParticipantId: "demo_user_priya",
      participantUsername: "priya.styles",
      participantName: "Priya Nair",
      channel: "DM",
      status: "OPEN",
      intent: "booking",
      isLead: true,
      leadScore: 92,
      aiPaused: false,
      lastMessagePreview: "Yes! I'd love a Tuesday afternoon consultation slot.",
      lastMessageAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
      unreadCount: 0,
      tags: JSON.stringify(["lead", "consultation"]),
    },
  });

  await prisma.message.createMany({
    data: [
      {
        businessId: business.id,
        conversationId: convo3.id,
        direction: "INBOUND",
        senderType: "CUSTOMER",
        body: "Do you offer skincare routine consultations? I have dry sensitive skin.",
        status: "SENT",
        intent: "booking",
        createdAt: new Date(Date.now() - 3.2 * 60 * 60 * 1000),
      },
      {
        businessId: business.id,
        conversationId: convo3.id,
        direction: "OUTBOUND",
        senderType: "AI",
        body: "We'd love to help build your routine! Our 15-minute virtual consultations are complimentary (Tue & Thu, 11 AM–4 PM EST). Drop your email here or book at https://velourbotanicals.example.com/consultations.",
        status: "SENT",
        aiConfidence: 0.92,
        aiModel: "demo-grounded-kb",
        intent: "booking",
        responseTimeMs: 1180,
        createdAt: new Date(Date.now() - 3.1 * 60 * 60 * 1000),
      },
      {
        businessId: business.id,
        conversationId: convo3.id,
        direction: "INBOUND",
        senderType: "CUSTOMER",
        body: "Yes! I'd love a Tuesday afternoon consultation slot. Email is priya.nair@example.com",
        status: "SENT",
        intent: "booking",
        createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
      },
    ],
  });

  // Demo Comments
  await prisma.comment.createMany({
    data: [
      {
        businessId: business.id,
        instagramAccountId: igAccount.id,
        externalCommentId: "demo_cmt_1001",
        mediaId: "demo_media_vitamin_c",
        mediaCaption: "Morning glow in 3 drops — meet our 15% Vitamin C Serum.",
        authorUsername: "chloe.b",
        text: "How much is the Vitamin C serum? Does it work for sensitive skin?",
        status: "PENDING_APPROVAL",
        isSpam: false,
        intent: "price_inquiry",
        replyText:
          "Hi @chloe.b! Our Radiance Vitamin C Serum (30ml) is $48 and is dermatologist-tested for sensitive skin (we recommend a quick patch test first). Let us know if you'd like the link!",
        replyMode: "APPROVAL",
        aiConfidence: 0.93,
        ruleId: priceRule.id,
        kbSources: JSON.stringify(["Product Catalogue & Pricing", "Skin Safety & Ingredients FAQ"]),
        createdAt: new Date(Date.now() - 22 * 60 * 1000),
      },
      {
        businessId: business.id,
        instagramAccountId: igAccount.id,
        externalCommentId: "demo_cmt_1002",
        mediaId: "demo_media_balm",
        mediaCaption: "Deep barrier recovery while you sleep.",
        authorUsername: "sienna_m",
        text: "Is the Overnight Repair Balm back in stock yet?",
        status: "PENDING_APPROVAL",
        isSpam: false,
        intent: "product_inquiry",
        replyText:
          "Hi @sienna_m! The Overnight Repair Balm ($54) is currently out of stock, and our next restock lands next Friday. Send us a DM if you'd like a reminder!",
        replyMode: "APPROVAL",
        aiConfidence: 0.91,
        ruleId: productRule.id,
        kbSources: JSON.stringify(["Product Catalogue & Pricing"]),
        createdAt: new Date(Date.now() - 55 * 60 * 1000),
      },
      {
        businessId: business.id,
        instagramAccountId: igAccount.id,
        externalCommentId: "demo_cmt_1003",
        mediaId: "demo_media_bundle",
        mediaCaption: "The 3-step routine your skin has been waiting for.",
        authorUsername: "nina.park",
        text: "Ordered the Glow Starter Bundle last week and my skin already feels softer!",
        status: "REPLIED",
        isSpam: false,
        intent: "general",
        replyText: "That makes our whole day, @nina.park! Thank you so much for sharing your glow with us.",
        replyMode: "AUTO",
        aiConfidence: 0.89,
        repliedAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
        createdAt: new Date(Date.now() - 4.2 * 60 * 60 * 1000),
      },
      {
        businessId: business.id,
        instagramAccountId: igAccount.id,
        externalCommentId: "demo_cmt_1004",
        mediaId: "demo_media_bundle",
        mediaCaption: "The 3-step routine your skin has been waiting for.",
        authorUsername: "crypto_profits_999",
        text: "DM me for guaranteed 10x returns $$$ click link in bio!",
        status: "IGNORED_SPAM",
        isSpam: true,
        intent: "spam",
        aiConfidence: 0.99,
        createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000),
      },
    ],
  });

  // Seed 30 days of realistic Analytics Events
  const intents = ["price_inquiry", "product_inquiry", "order_status", "booking", "lead", "general", "support"];
  const analyticsBatch = [];
  for (let dayOffset = 29; dayOffset >= 0; dayOffset--) {
    const baseDate = new Date(Date.now() - dayOffset * 24 * 60 * 60 * 1000);
    const dailyComments = 6 + ((dayOffset * 5) % 9);
    const dailyDms = 5 + ((dayOffset * 3) % 8);
    for (let i = 0; i < dailyComments; i++) {
      const intent = intents[(dayOffset + i) % intents.length];
      const isAutomated = i % 5 !== 0;
      const isLead = intent === "price_inquiry" || intent === "booking" || intent === "lead";
      const d = new Date(baseDate.getTime() - i * 45 * 60 * 1000);
      analyticsBatch.push({
        businessId: business.id,
        eventType: isAutomated ? "COMMENT_HANDLED" : "MANUAL_REPLY_SENT",
        channel: "COMMENT",
        intent,
        isAutomated,
        isLead: isLead && i % 2 === 0,
        isHandoff: intent === "support" && i % 3 === 0,
        responseTimeMs: 900 + ((i * 310 + dayOffset * 80) % 2400),
        createdAt: d,
      });
    }
    for (let i = 0; i < dailyDms; i++) {
      const intent = intents[(dayOffset * 2 + i) % intents.length];
      const isAutomated = i % 4 !== 0;
      const isLead = intent === "booking" || intent === "price_inquiry";
      const d = new Date(baseDate.getTime() - i * 60 * 60 * 1000);
      analyticsBatch.push({
        businessId: business.id,
        eventType: isAutomated ? "AI_REPLY_SENT" : "MANUAL_REPLY_SENT",
        channel: "DM",
        intent,
        isAutomated,
        isLead: isLead && i % 2 === 0,
        isHandoff: intent === "support",
        responseTimeMs: 1100 + ((i * 420 + dayOffset * 95) % 3100),
        createdAt: d,
      });
    }
  }
  await prisma.analyticsEvent.createMany({ data: analyticsBatch });

  await prisma.auditLog.createMany({
    data: [
      {
        businessId: business.id,
        userId: owner.id,
        action: "INSTAGRAM_CONNECTED",
        resourceType: "InstagramAccount",
        resourceId: igAccount.id,
        details: JSON.stringify({ username: "velourbotanicals.demo", mode: "DEMO" }),
        createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      },
      {
        businessId: business.id,
        userId: owner.id,
        action: "AUTOMATION_CREATED",
        resourceType: "AutomationRule",
        resourceId: priceRule.id,
        details: JSON.stringify({ name: "Price & Bundle Inquiries" }),
        createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      },
      {
        businessId: business.id,
        userId: owner.id,
        action: "TEAM_MEMBER_INVITED",
        resourceType: "TeamMember",
        details: JSON.stringify({ email: "sofia.agency@example.com", role: "ADMIN" }),
        createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
    ],
  });

  console.log("Seed complete! Demo login: demo@socialreply.ai / DemoPass123!");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
