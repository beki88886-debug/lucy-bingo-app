import { db } from "@workspace/db";
import { bingoCardsTable } from "@workspace/db";
import { generateCard } from "../../../artifacts/api-server/src/lib/bingo.js";

async function seed() {
  console.log("Seeding 200 bingo cards...");
  const cards = Array.from({ length: 200 }, (_, i) => generateCard(i + 1));
  await db.delete(bingoCardsTable);
  await db.insert(bingoCardsTable).values(
    cards.map((c, i) => ({
      id: i + 1,
      card_data: c as unknown as Record<string, unknown>,
      is_taken: false,
    }))
  );
  console.log("Done seeding 200 bingo cards.");
  process.exit(0);
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
