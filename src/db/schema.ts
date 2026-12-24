import {
  pgTable,
  pgEnum,
  uuid,
  text,
  boolean,
  timestamp,
  varchar,
  uniqueIndex,
  index,
  integer,
} from "drizzle-orm/pg-core";

export const memberRole = pgEnum("member_role", ["member", "moderator", "admin"]);
export const memberStatus = pgEnum("member_status", ["active", "suspended", "banned"]);
export const reportStatus = pgEnum("report_status", ["open", "actioned", "dismissed"]);
export const circleState = pgEnum("circle_state", ["open", "archived"]);
export const circleKind = pgEnum("circle_kind", ["open", "closed"]);


export const circles = pgTable(
  "circles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 60 }).notNull(),
    name: varchar("name", { length: 80 }).notNull(),
    blurb: text("blurb").notNull(),
    rule: text("rule").notNull(),
    kind: circleKind("kind").notNull().default("open"),
    state: circleState("state").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [uniqueIndex("circles_slug_uq").on(t.slug)],
);

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    circleId: uuid("circle_id")
      .notNull()
      .references(() => circles.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("memberships_uq").on(t.circleId, t.userId),
    index("memberships_user_idx").on(t.userId),
  ],
);

export const posts = pgTable(
  "posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    circleId: uuid("circle_id").references(() => circles.id, {
      onDelete: "set null",
    }),
    title: varchar("title", { length: 140 }).notNull().default(""),
    body: text("body").notNull(),
    tags: text("tags").array().notNull().default([]),
    warning: boolean("warning").notNull().default(false),
    warningLabel: varchar("warning_label", { length: 60 })
      .notNull()
      .default(""),
    heldCount: integer("held_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("posts_created_idx").on(t.createdAt)],
);

export const replies = pgTable(
  "replies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("replies_post_idx").on(t.postId)],
);

export const reactions = pgTable(
  "reactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("reactions_uq").on(t.postId, t.userId),
    index("reactions_user_idx").on(t.userId),
  ],
);

export const saves = pgTable(
  "saves",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("saves_uq").on(t.postId, t.userId),
    index("saves_user_idx").on(t.userId),
  ],
);


export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 255 }).notNull(),
    passwordHash: text("password_hash").notNull().default(""),
    /**
     * Google's immutable subject id, when the member signed in with Google.
     * Separate from the email so an address change on Google's side does not
     * orphan the account. Nullable — password accounts never have one.
     */
    googleId: varchar("google_id", { length: 64 }),
    /**
     * Firebase Authentication's uid, when the member signed in through the
     * Firebase Google provider. Distinct from `google_id`: raw OAuth yields
     * Google's `sub`, Firebase yields its own stable uid for the same person,
     * and conflating them would create duplicate accounts.
     */
    firebaseUid: varchar("firebase_uid", { length: 64 }),
    handle: varchar("handle", { length: 40 }).notNull(),
    carries: text("carries").array().notNull().default([]),
    note: text("note").notNull().default(""),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    role: memberRole("role").notNull().default("member"),
    status: memberStatus("status").notNull().default("active"),
    suspendedUntil: timestamp("suspended_until", { withTimezone: true }),
    /**
     * Moderator's private annotation. Deliberately distinct from `note`,
     * which is the member's own public bio — an internal note about someone
     * must never leak into their profile.
     */
    adminNote: text("admin_note").notNull().default(""),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email), uniqueIndex("users_handle_uq").on(t.handle)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    token: text("token").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [uniqueIndex("sessions_token_uq").on(t.token)],
);


/**
 * Every administrative action, in order.
 *
 * An admin panel that can delete stories and members without keeping a record
 * is not auditable, and an unauditable admin panel is not something anyone
 * should trust with a support community. Every mutation writes here.
 */
export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: varchar("action", { length: 64 }).notNull(),
    targetType: varchar("target_type", { length: 24 }),
    targetId: uuid("target_id"),
    detail: text("detail").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("audit_action_idx").on(t.action),
    index("audit_created_idx").on(t.createdAt),
  ],
);

/**
 * Aggregate page views, by day.
 *
 * Deliberately no cookies, no identifiers and no personal data: one row per
 * day per path per referrer host. It answers "how many people read the wall,
 * from where" and nothing about any individual — which keeps it inside the
 * privacy-respecting design of the rest of the app and out of the consent
 * question that third-party trackers raise.
 */
export const analyticsDaily = pgTable(
  "analytics_daily",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    day: timestamp("day", { withTimezone: true }).notNull(),
    path: varchar("path", { length: 200 }).notNull(),
    referrer: varchar("referrer", { length: 200 }).notNull().default("direct"),
    views: integer("views").notNull().default(0),
    holds: integer("holds").notNull().default(0),
    signups: integer("signups").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("analytics_daily_uq").on(t.day, t.path, t.referrer),
    index("analytics_day_idx").on(t.day),
  ],
);

export const settings = pgTable("settings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: text("value").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const mediaKind = pgEnum("media_kind", ["image", "audio", "video"]);

/**
 * Uploaded images, audio and video.
 *
 * The bytes live in Vercel Blob; this table holds only metadata and the URL,
 * so Postgres stays small and a media row can be deleted or re-pointed
 * without touching large binary data. `postId` is nullable while a file is
 * still pending upload in the compose form, and is set when the story is
 * published.
 */
export const media = pgTable(
  "media",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    postId: uuid("post_id").references(() => posts.id, { onDelete: "cascade" }),
    uploaderId: uuid("uploader_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: mediaKind("kind").notNull(),
    url: text("url").notNull(),
    pathname: text("pathname").notNull(),
    mimeType: varchar("mime_type", { length: 128 }).notNull(),
    bytes: integer("bytes").notNull(),
    alt: text("alt").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("media_post_idx").on(t.postId),
    index("media_uploader_idx").on(t.uploaderId),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 24 }).notNull().default("reply"),
    read: boolean("read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.read)],
);

export const rateLimits = pgTable(
  "rate_limits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: varchar("key", { length: 128 }).notNull(),
    count: integer("count").notNull().default(0),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (t) => [uniqueIndex("rate_limits_key_uq").on(t.key)],
);

/**
 * Moderation.
 *
 * Google Play's User Generated Content policy requires an in-app way to
 * report objectionable content and to block users, and an app without one
 * cannot ship. Beyond the policy, a support community for crisis has to have
 * this — a member facing harassment needs somewhere to send it.
 *
 * Both tables store a handle-level reference rather than a display name so a
 * moderator never needs the underlying identity to act.
 */
export const reports = pgTable(
  "reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetType: varchar("target_type", { length: 16 }).notNull(), // "post" | "reply" | "member"
    targetId: uuid("target_id").notNull(),
    targetOwner: uuid("target_owner").references(() => users.id, {
      onDelete: "set null",
    }),
    reason: varchar("reason", { length: 64 }).notNull(),
    note: text("note").notNull().default(""),
    status: varchar("status", { length: 16 }).notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("reports_status_idx").on(t.status)],
);

export const blocks = pgTable(
  "blocks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    blockerId: uuid("blocker_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blockedId: uuid("blocked_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("blocks_pair_uq").on(t.blockerId, t.blockedId),
    index("blocks_blocked_idx").on(t.blockedId),
  ],
);

export type User = typeof users.$inferSelect;
export type Post = typeof posts.$inferSelect;
export type Reply = typeof replies.$inferSelect;
export type Circle = typeof circles.$inferSelect;
