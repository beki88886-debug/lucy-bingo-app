import { pgTable, text, serial, real, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const depositsTable = pgTable("deposits", {
  id: serial("id").primaryKey(),
  user_id: integer("user_id").notNull(),
  amount: real("amount").notNull(),
  method: text("method").notNull(), // telebirr | cbe
  sms_text: text("sms_text").notNull(),
  status: text("status").notNull().default("pending"), // pending | approved | rejected
  reviewed_at: timestamp("reviewed_at", { withTimezone: true }),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const withdrawalsTable = pgTable("withdrawals", {
  id: serial("id").primaryKey(),
  user_id: integer("user_id").notNull(),
  amount: real("amount").notNull(),
  phone_number: text("phone_number").notNull(),
  status: text("status").notNull().default("pending"), // pending | approved | rejected
  reviewed_at: timestamp("reviewed_at", { withTimezone: true }),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const transactionsTable = pgTable("transactions", {
  id: serial("id").primaryKey(),
  user_id: integer("user_id").notNull(),
  type: text("type").notNull(), // deposit | withdrawal | bet | prize | bonus | referral
  amount: real("amount").notNull(),
  status: text("status").notNull().default("completed"),
  description: text("description").notNull().default(""),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const referralsTable = pgTable("referrals", {
  id: serial("id").primaryKey(),
  referrer_id: integer("referrer_id").notNull(),
  referred_id: integer("referred_id").notNull(),
  daily_earned: real("daily_earned").notNull().default(0),
  total_earned: real("total_earned").notNull().default(0),
  last_reward_date: text("last_reward_date"),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDepositSchema = createInsertSchema(depositsTable).omit({ id: true, created_at: true });
export type InsertDeposit = z.infer<typeof insertDepositSchema>;
export type Deposit = typeof depositsTable.$inferSelect;

export const insertWithdrawalSchema = createInsertSchema(withdrawalsTable).omit({ id: true, created_at: true });
export type InsertWithdrawal = z.infer<typeof insertWithdrawalSchema>;
export type Withdrawal = typeof withdrawalsTable.$inferSelect;
