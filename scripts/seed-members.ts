/**
 * Adds 10 sample members (Bengali names, generated placeholder photos) for local testing.
 * Members are added as active, created and approved by the first manager (or the owner).
 * No staff, loans or transactions are created. Never run this on live data.
 *   npx tsx scripts/seed-members.ts
 */
import { randomInt } from "node:crypto";
import { deflateSync } from "node:zlib";
import { eq, sql } from "drizzle-orm";
import { db, pool, schema } from "./db";

const { staff, members, files, counters } = schema;

// ---------- Minimal PNG encoder for placeholder avatars ----------
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Buffer) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
type RGB = [number, number, number];
function png(w: number, h: number, pixel: (x: number, y: number) => RGB) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const [r, g, b] = pixel(x, y);
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** A simple passport-style silhouette: background, shoulders, head, hair or scarf. */
function avatar(bg: RGB, cloth: RGB, skin: RGB, hair: RGB, female: boolean) {
  const W = 240, H = 300;
  const hx = 120, hy = 120, hr = 52;
  return png(W, H, (x, y) => {
    const dHead = Math.hypot(x - hx, (y - hy) * 0.9);
    // Shoulders: a wide ellipse at the bottom.
    const inBody = ((x - 120) / 115) ** 2 + ((y - 320) / 120) ** 2 <= 1;
    // Neck
    const inNeck = Math.abs(x - 120) < 20 && y > hy + 30 && y < 215;
    if (female) {
      // Scarf around the head and over the shoulders.
      const inScarf = Math.hypot(x - hx, (y - hy + 8) * 0.88) <= hr + 14 || (y > hy && Math.abs(x - 120) < 70 - (y - hy) * 0.1 && y < 230);
      if (dHead <= hr - 4 && y > hy - 30) return skin;
      if (inScarf) return hair;
      if (inBody) return cloth;
      return bg;
    }
    const inHair = dHead <= hr + 2 && y < hy - 18;
    if (inHair) return hair;
    if (dHead <= hr) return skin;
    if (inNeck) return skin;
    if (inBody) return cloth;
    return bg;
  });
}

// ---------- Sample data ----------
const BG: RGB[] = [[214, 234, 248], [232, 245, 233], [255, 243, 224], [243, 229, 245], [224, 242, 241]];
const SKIN: RGB[] = [[198, 140, 100], [176, 120, 85], [210, 160, 120], [160, 105, 75]];
const CLOTH: RGB[] = [[46, 94, 170], [120, 60, 140], [30, 120, 90], [170, 60, 60], [90, 90, 100]];
const SCARF: RGB[] = [[180, 40, 90], [40, 110, 160], [140, 90, 40], [60, 130, 70], [110, 50, 130]];

// name, father, mother, female, plan, amount, village, nominee, relation
const SAMPLE = [
  ["রহিমা বেগম", "মো. আব্দুল হক", "জোবেদা খাতুন", true, "daily", 50, "দক্ষিণপাড়া", "মো. সাইফুল ইসলাম", "স্বামী"],
  ["মো. জালাল উদ্দিন", "মো. ফজলুল করিম", "আমেনা বেগম", false, "weekly", 300, "মধ্যপাড়া", "শিরিন আক্তার", "স্ত্রী"],
  ["শাহানা আক্তার", "মো. সিরাজুল ইসলাম", "রাবেয়া খাতুন", true, "monthly", 1000, "পূর্বপাড়া", "মো. মনিরুল ইসলাম", "স্বামী"],
  ["আবুল কাশেম", "মো. ইউনুস আলী", "সালেহা বেগম", false, "daily", 200, "উত্তরপাড়া", "মো. রাশেদুল ইসলাম", "ছেলে"],
  ["কামরুল হাসান", "মো. নজরুল ইসলাম", "হালিমা খাতুন", false, "weekly", 200, "বাজারপাড়া", "নাজমা বেগম", "স্ত্রী"],
  ["ফাতেমা খাতুন", "মো. রমজান আলী", "মরিয়ম বেগম", true, "monthly", 500, "দক্ষিণপাড়া", "মো. আনোয়ার হোসেন", "স্বামী"],
  ["মো. হাবিবুর রহমান", "মো. আজিজুর রহমান", "খাদিজা বেগম", false, "weekly", 100, "মধ্যপাড়া", "রোকসানা বেগম", "স্ত্রী"],
  ["আমেনা খাতুন", "মো. সোলায়মান", "জাহানারা বেগম", true, "daily", 100, "দক্ষিণপাড়া", "মো. শফিকুল ইসলাম", "স্বামী"],
  ["সুফিয়া বেগম", "মো. আলাউদ্দিন", "রহিমা খাতুন", true, "daily", 50, "উত্তরপাড়া", "মো. জাহাঙ্গীর আলম", "ছেলে"],
  ["মো. রফিকুল ইসলাম", "মো. আব্দুর রশিদ", "নূরজাহান বেগম", false, "weekly", 200, "পূর্বপাড়া", "পারভীন আক্তার", "স্ত্রী"],
] as const;

const tenDigits = () => String(randomInt(1_000_000_000, 10_000_000_000));
const phone = () => `01${randomInt(3, 10)}${String(randomInt(10_000_000, 100_000_000))}`;

async function main() {
  const [manager] = await db.select().from(staff).where(eq(staff.role, "manager")).limit(1);
  const [owner] = await db.select().from(staff).where(eq(staff.role, "owner")).limit(1);
  const creator = manager ?? owner;
  if (!creator) throw new Error("Create the owner first: npm run db:owner");

  await db.transaction(async (tx) => {
    for (const [i, [name, father, mother, female, plan, amount, village, nominee, relation]] of SAMPLE.entries()) {
      const photo = avatar(BG[i % BG.length], CLOTH[i % CLOTH.length], SKIN[i % SKIN.length], female ? SCARF[i % SCARF.length] : [35, 30, 28], female);
      const nomineeFemale = !female;
      const nomineePhoto = avatar(BG[(i + 2) % BG.length], CLOTH[(i + 3) % CLOTH.length], SKIN[(i + 1) % SKIN.length], nomineeFemale ? SCARF[(i + 2) % SCARF.length] : [35, 30, 28], nomineeFemale);
      const [p] = await tx.insert(files).values({ mimeType: "image/png", data: photo }).returning({ id: files.id });
      const [np] = await tx.insert(files).values({ mimeType: "image/png", data: nomineePhoto }).returning({ id: files.id });

      const [c] = await tx
        .insert(counters)
        .values({ key: "member", value: 1001 })
        .onConflictDoUpdate({ target: counters.key, set: { value: sql`${counters.value} + 1` } })
        .returning({ value: counters.value });

      await tx.insert(members).values({
        code: `GB-${String(c.value).padStart(4, "0")}`,
        name,
        fatherName: father,
        motherName: mother,
        nid: tenDigits(),
        phone: phone(),
        address: `${village}, শিবগঞ্জ, বগুড়া`,
        photoId: p.id,
        nomineeName: nominee,
        nomineeRelation: relation,
        nomineeNid: tenDigits(),
        nomineePhone: phone(),
        nomineePhotoId: np.id,
        savingsPlan: plan,
        savingsAmount: amount,
        status: "active",
        createdById: creator.id,
        approvedById: creator.id,
      });
      console.log(`  GB-${String(c.value).padStart(4, "0")}  ${name}`);
    }
  });
  console.log(`10 sample members added (created by the ${creator.role}).`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
