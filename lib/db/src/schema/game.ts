import { pgTable, text, serial, integer, boolean, real, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const bingoCardsTable = pgTable("bingo_cards", {
  id: serial("id").primaryKey(),
  card_data: jsonb("card_data").notNull(),
});

export const gameRoomsTable = pgTable("game_rooms", {
  id: text("id").primaryKey(),
  bet_amount: integer("bet_amount").notNull(),
  status: text("status").notNull().default("waiting"), // waiting | starting | in_progress | finished
  current_round_id: text("current_round_id"),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const gameRoundsTable = pgTable("game_rounds", {
  id: serial("id").primaryKey(),
  round_id: text("round_id").notNull().unique(),
  room_id: text("room_id").notNull(),
  bet_amount: integer("bet_amount").notNull(),
  player_count: integer("player_count").notNull().default(0),
  pot: real("pot").notNull().default(0),
  house_cut: real("house_cut").notNull().default(0),
  called_numbers: jsonb("called_numbers").notNull().default([]),
  status: text("status").notNull().default("waiting"), // waiting | active | finished
  winner_id: integer("winner_id"),
  winner_username: text("winner_username"),
  prize: real("prize"),
  balls_called: integer("balls_called").notNull().default(0),
  started_at: timestamp("started_at", { withTimezone: true }),
  finished_at: timestamp("finished_at", { withTimezone: true }),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const roundPlayersTable = pgTable("round_players", {
  id: serial("id").primaryKey(),
  round_id: text("round_id").notNull(),
  user_id: integer("user_id").notNull(),
  card_ids: jsonb("card_ids").notNull().default([]),
  marked_numbers: jsonb("marked_numbers").notNull().default([]),
  is_winner: boolean("is_winner").notNull().default(false),
  joined_at: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
});

export const houseCutTable = pgTable("house_cut", {
  id: serial("id").primaryKey(),
  round_id: text("round_id").notNull(),
  amount: real("amount").notNull(),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type BingoCard = typeof bingoCardsTable.$inferSelect;
export type GameRoom = typeof gameRoomsTable.$inferSelect;
export type GameRound = typeof gameRoundsTable.$inferSelect;
export type RoundPlayer = typeof roundPlayersTable.$inferSelect;
