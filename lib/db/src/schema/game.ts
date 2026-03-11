import { pgTable, text, serial, integer, boolean, real, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const calledNumbersTable = pgTable("called_numbers", {
  id: serial("id").primaryKey(),
  number: integer("number").notNull(),
  called_at: timestamp("called_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCalledNumberSchema = createInsertSchema(calledNumbersTable).omit({ id: true, called_at: true });
export type InsertCalledNumber = z.infer<typeof insertCalledNumberSchema>;
export type CalledNumber = typeof calledNumbersTable.$inferSelect;

export const bingoCardsTable = pgTable("bingo_cards", {
  id: serial("id").primaryKey(),
  card_data: jsonb("card_data").notNull(),
  is_taken: boolean("is_taken").notNull().default(false),
});

export const insertBingoCardSchema = createInsertSchema(bingoCardsTable).omit({ id: true });
export type InsertBingoCard = z.infer<typeof insertBingoCardSchema>;
export type BingoCard = typeof bingoCardsTable.$inferSelect;

export const userCardsTable = pgTable("user_cards", {
  id: serial("id").primaryKey(),
  user_id: text("user_id").notNull(),
  card_id: integer("card_id").notNull(),
  purchased_at: timestamp("purchased_at", { withTimezone: true }).notNull().defaultNow(),
});

export const withdrawalRequestsTable = pgTable("withdrawal_requests", {
  id: serial("id").primaryKey(),
  user_id: text("user_id").notNull(),
  amount: real("amount").notNull().default(0),
  status: text("status").notNull().default("pending"),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertWithdrawalRequestSchema = createInsertSchema(withdrawalRequestsTable).omit({ id: true, created_at: true });
export type InsertWithdrawalRequest = z.infer<typeof insertWithdrawalRequestSchema>;
export type WithdrawalRequest = typeof withdrawalRequestsTable.$inferSelect;
