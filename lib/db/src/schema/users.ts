import { pgTable, text, serial, boolean, real, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  telegram_id: text("telegram_id").notNull().unique(),
  username: text("username").notNull(),
  full_name: text("full_name").notNull().default(""),
  real_balance: real("real_balance").notNull().default(0),
  bonus_balance: real("bonus_balance").notNull().default(20),
  lifetime_deposit: real("lifetime_deposit").notNull().default(0),
  is_premium: boolean("is_premium").notNull().default(false),
  referral_code: text("referral_code").notNull().unique(),
  referred_by: text("referred_by"),
  is_banned: boolean("is_banned").notNull().default(false),
  last_active: timestamp("last_active", { withTimezone: true }).notNull().defaultNow(),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({ id: true, created_at: true, last_active: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
