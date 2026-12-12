import { randomBytes } from "crypto";
import { eq, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db } from "@/db";
import { ensureSchema } from "./schema";
import {
  circles,
  memberships,
  notifications,
  posts,
  replies,
  reactions,
  saves,
  users,
} from "@/db/schema";

const HANDLES = [
  "halflight",
  "nightport",
  "quiet_engine",
  "ninth_ward_84",
  "under_the_sink",
  "slow_recovery",
  "paper_bag",
  "long_divide",
  "ash_and_oats",
  "fourth_train",
  "borrowed_room",
  "soft_launch_2019",
  "unmade_bed",
  "tin_kitchen",
];

const CIRCLE_SEED = [
  {
    slug: "caregivers-3am",
    name: "Caregivers at 3am",
    blurb: "For the ones doing the night shift for people who cannot say thank you.",
    rule: "No advice unless asked. No comparing. You may say 'me too' at any hour.",
  },
  {
    slug: "90-days-sober",
    name: "90 Days Sober",
    blurb: "Day counts welcome. Day counts not required. Relapse is not a reset of your worth.",
    rule: "We do not drink together here. We do not count for each other.",
  },
  {
    slug: "first-gen-at-work",
    name: "First-Gen at Work",
    blurb: "For the first in the family to sit in the meeting where decisions get made.",
    rule: "Names of employers stay out. Everything else is fair.",
  },
  {
    slug: "after-the-loss",
    name: "After the Loss",
    blurb: "The second month, the eleventh month, the anniversary nobody else remembered.",
    rule: "There is no timeline. There is no 'at least'.",
  },
  {
    slug: "money-and-shame",
    name: "Money & Shame",
    blurb: "The numbers you have never said out loud to anyone who knows your last name.",
    rule: "Figures are allowed here. Names are not.",
  },
  {
    slug: "leaving-somewhere",
    name: "Leaving Somewhere",
    blurb: "Visas, exits, the country you left and the one that will not quite have you.",
    rule: "Nobody here is illegal. Do not argue about who has it worse.",
  },
];

type Seed = {
  handle: string;
  circle?: string;
  title: string;
  body: string;
  tags: string[];
  warning?: boolean;
  warningLabel?: string;
  hours: number;
  held: number;
  replies: { handle: string; body: string; hours: number }[];
};

const POST_SEED: Seed[] = [
  {
    handle: "halflight",
    circle: "caregivers-3am",
    title: "Nineteen days",
    body: "My mother stopped recognizing the dog on the eighteenth. She asked the dog's name four times and each time I said it like it was the first time, because that is what the hospice nurse taught us.\n\nI am not brave. I am just the only one awake. People keep telling me I am handling it well, which I have learned means I am quiet at the right moments.\n\nThe hospice worker said that people grieve the living for years before the living die. I thought that was cruel when she said it. It is the truest thing anyone has said to me this month.",
    tags: ["caregiving", "grief"],
    warning: true,
    warningLabel: "terminal diagnosis",
    hours: 3,
    held: 64,
    replies: [
      {
        handle: "ash_and_oats",
        body: "The dog name thing. I did that with a crossword for six weeks. You are not quiet at the right moments — you are surviving the moments. There is a difference and no one sees it.",
        hours: 2,
      },
      {
        handle: "under_the_sink",
        body: "'Handling it well' is what people say when they need you to be fine. You are allowed to not be fine in here.",
        hours: 1,
      },
      {
        handle: "unmade_bed",
        body: "Nineteen days is its own kind of country. I lived in it. The nurse was right and also wrong, because it does not stop afterwards.",
        hours: 1,
      },
    ],
  },
  {
    handle: "ninth_ward_84",
    circle: "money-and-shame",
    title: "I make $142,000 and I still eat gas station sushi",
    body: "Nobody at work knows I have $11 in checking until Thursday. I do not take the 401k match because I need the money in the paycheck, which is the most expensive free thing I own.\n\nMy coworker complained about her nanny's rate today and I laughed in the right place at the right time. I have become extremely good at the right place and the right time.\n\nI am not telling you this for pity. I am telling you because I have never typed it. Not to a bank, not to a therapist, not to my sister.",
    tags: ["money", "shame", "work"],
    hours: 5,
    held: 132,
    replies: [
      {
        handle: "long_divide",
        body: "Eleven dollars has a specific texture to it. Everyone who has had it recognizes the sentence before the number. You typed it. That is the whole point of this wall.",
        hours: 4,
      },
      {
        handle: "tin_kitchen",
        body: "The laughing in the right place is the part nobody warns you about. It is not the money, it is the performance.",
        hours: 3,
      },
    ],
  },
  {
    handle: "slow_recovery",
    circle: "90-days-sober",
    title: "Day 61, then day 1",
    body: "I had sixty-one days. I told eleven people, including my boss, because I thought accountability was a wall I could lean on.\n\nOn day sixty-one my landlord called about the roof and something in me just went flat, and I walked to the store like a person running an errand.\n\nI am back at one. I am not going to pretend the sixty-one did not count. They counted. They are still mine. I am writing this before I decide to hide it.",
    tags: ["sobriety", "relapse"],
    warning: true,
    warningLabel: "relapse detail",
    hours: 7,
    held: 210,
    replies: [
      {
        handle: "paper_bag",
        body: "Eleven people is not failure, that is a person who wanted out. Day 61 and day 1 are the same person and that person is still here typing.",
        hours: 6,
      },
      {
        handle: "nightport",
        body: "The flatness before the walk to the store — I know that exact weather. Thank you for naming it instead of skipping to the redemption.",
        hours: 5,
      },
      {
        handle: "fourth_train",
        body: "Nobody in this circle is going to ask you to start over. You did not erase anything.",
        hours: 2,
      },
    ],
  },
  {
    handle: "tin_kitchen",
    circle: "first-gen-at-work",
    title: "My father thinks I sit at a computer and make things up",
    body: "He calls my job 'the typing.' Every Sunday he asks how the typing is going. I have explained databases, product, roadmaps, stakeholders. He nods warmly. Next Sunday: the typing.\n\nI am the first person in my family to have a salary with a decimal point in the bonus, and I cannot explain to anyone what I actually do. There is no word for it in my first language that does not translate to 'office'.\n\nIt is funny. It is also the loneliest sentence in my week.",
    tags: ["first-gen", "family", "work"],
    hours: 9,
    held: 178,
    replies: [
      {
        handle: "soft_launch_2019",
        body: "Mine says 'the computer job' and I have stopped correcting him. The nod is love. The nod is genuinely love. It just does not have vocabulary yet.",
        hours: 8,
      },
      {
        handle: "ninth_ward_84",
        body: "'The typing' is going great, dad. Meanwhile you are the one holding up three people's rent. Both things are true.",
        hours: 4,
      },
    ],
  },
  {
    handle: "unmade_bed",
    circle: "after-the-loss",
    title: "Eleven months",
    body: "People have started saying 'your late husband' in the gentle voice. Eleven months ago I would have corrected them and said his name out loud so it stayed in the room.\n\nI still set two places sometimes. Not because I forget. Because for four seconds the kitchen is better.\n\nMy sister-in-law has started referring to him in the past tense properly and I noticed I am not ready for her to be right.",
    tags: ["grief", "marriage"],
    warning: true,
    warningLabel: "suicide loss",
    hours: 11,
    held: 96,
    replies: [
      {
        handle: "halflight",
        body: "Say his name in here whenever you want. Four seconds of a better kitchen is not denial, it is maintenance.",
        hours: 10,
      },
      {
        handle: "quiet_engine",
        body: "The gentle voice arrives around month nine and it is somehow worse than the raw one. It means people have moved on to managing you.",
        hours: 7,
      },
    ],
  },
  {
    handle: "borrowed_room",
    circle: "leaving-somewhere",
    title: "I have been 'about to move back' for six years",
    body: "My mother packs a bag when I visit. She does it every time. She says it is for the airport but we both know it is not — she folds things that would not be allowed on a return flight and she does it while I am in the other room.\n\nI have a permanent residency card and a houseplant I have kept alive for four years and a dentist I like, and I still tell people I am probably going home soon.\n\nHome is a verb I have been conjugating wrong for six years.",
    tags: ["immigration", "home", "family"],
    hours: 13,
    held: 143,
    replies: [
      {
        handle: "soft_launch_2019",
        body: "'Home is a verb I have been conjugating wrong' — I had to put the phone down. My aunt does the bag too. She puts in the coffee nobody drinks here.",
        hours: 12,
      },
      {
        handle: "paper_bag",
        body: "Six years of the future tense. It is a place you live and nobody can visit you there.",
        hours: 6,
      },
    ],
  },
  {
    handle: "ash_and_oats",
    circle: "caregivers-3am",
    title: "The spreadsheet nobody asked me to make",
    body: "My father has dementia and I am the executor of a life I never wanted to manage. Memory care is $4,180 a month. The facility is good. He asks for my mother every morning at 7:10 and every morning I say she is coming, because the truth is a door we have already walked through twice.\n\nI made a spreadsheet with tabs for insurance, medications, and 'things to hide from him'.\n\nIt is the only thing holding me upright this month.",
    tags: ["caregiving", "money"],
    hours: 16,
    held: 88,
    replies: [
      {
        handle: "nightport",
        body: "Tab three is the one that got me. Everyone builds that tab. Nobody tells you it has a name.",
        hours: 15,
      },
      {
        handle: "under_the_sink",
        body: "4,180 is a number you will now carry in your body. It gets lighter when someone else has said it back to you. Consider it said.",
        hours: 9,
      },
    ],
  },
  {
    handle: "fourth_train",
    title: "I quit on a Tuesday with no plan and everyone called it brave",
    body: "It was not brave. It was the third night in a row I sat in the parking garage for twenty minutes because I could not make myself go up to the floor.\n\nNobody asks what the job was like. They ask what I am going to do next. I do not know. I know I can sleep until 8 now and that my hands have stopped shaking on Sundays.\n\nBrave would have been saying something in month two. I said nothing for fourteen months.",
    tags: ["burnout", "work"],
    hours: 19,
    held: 254,
    replies: [
      {
        handle: "tin_kitchen",
        body: "Month two is when you still believe it will get fixed. That is not cowardice, that is a person doing their job.",
        hours: 18,
      },
      {
        handle: "ninth_ward_84",
        body: "The parking garage detail is going to live in me. Everyone knows that garage and nobody says it.",
        hours: 14,
      },
      {
        handle: "long_divide",
        body: "Fourteen months of quiet is not a failure of nerve. It is what a mortgage does to a mouth.",
        hours: 5,
      },
    ],
  },
  {
    handle: "paper_bag",
    circle: "90-days-sober",
    title: "My son asked me why there are no beer cans anymore",
    body: "He is nine. He said it like he was reporting a missing item from the fridge inventory. I said I decided not to drink anymore and he said 'oh, okay' and went back to his video.\n\nThat was the whole conversation. I sat in the bathroom after and cried for a while, because I had rehearsed a speech for a kid who did not need one.\n\nHe has not mentioned it again in three weeks. He does mention that I come to his games now.",
    tags: ["sobriety", "family"],
    hours: 22,
    held: 187,
    replies: [
      {
        handle: "slow_recovery",
        body: "The rehearsed speech for the kid who did not need one. I have a speech for people who have not asked me anything in four years.",
        hours: 21,
      },
      {
        handle: "nightport",
        body: "'He does mention that I come to his games now' — that is the entire review. Five stars.",
        hours: 11,
      },
    ],
  },
  {
    handle: "long_divide",
    circle: "money-and-shame",
    title: "The mediator asked for our numbers and I lied by omission",
    body: "I have $30,000 my wife does not know about. It is not affair money. It is money I quietly kept from the sale of my mother's house because I was afraid of being completely alone at forty-six with nothing behind me.\n\nI am not proud of it. But I have never in my life had a buffer, and I am not giving up the only buffer I have ever had in a room with a man in a tie and a notepad.\n\nI will tell her. I am writing this so that 'will tell her' has witnesses.",
    tags: ["money", "divorce", "shame"],
    warning: true,
    warningLabel: "financial deception",
    hours: 26,
    held: 71,
    replies: [
      {
        handle: "ninth_ward_84",
        body: "A buffer you have never had is not greed, it is a nervous system. Tell her. But understand why the hands were on it.",
        hours: 25,
      },
      {
        handle: "unmade_bed",
        body: "Witnesses is a good word for what this place is. Not permission — witnesses.",
        hours: 20,
      },
    ],
  },
  {
    handle: "tin_kitchen",
    title: "I got the promotion and felt nothing for six days",
    body: "I told my parents. My mother cried and called relatives in two countries before I had finished the sentence. I sat there with the phone on speaker feeling like a fraud in my own kitchen.\n\nOn day seven it arrived — a small, hot, real satisfaction, like a kettle going. It took six days for my body to believe the news my mouth had already announced.\n\nI think I have been congratulated into numbness my whole life. The applause always arrived for the family, not for me.",
    tags: ["first-gen", "identity", "work"],
    hours: 30,
    held: 119,
    replies: [
      {
        handle: "soft_launch_2019",
        body: "The kettle going. Yes. Mine took eleven days and I kept checking whether I was allowed to be pleased.",
        hours: 28,
      },
      {
        handle: "fourth_train",
        body: "Applause for the family. I had not found that sentence yet. Thank you.",
        hours: 12,
      },
    ],
  },
  {
    handle: "under_the_sink",
    circle: "caregivers-3am",
    title: "I understand now why people say they cannot do this anymore",
    body: "Not a plan. A sentence. Just the honest arithmetic of a person who has not slept more than four hours in eleven weeks.\n\nI am writing it down because saying it out loud to someone who would panic is worse. I called the caregiver helpline at 2:40am and a woman named Deb stayed on the line for forty minutes while I did dishes, and she never once tried to fix me.\n\nEleven weeks. Deb. The dishes. That is the whole record.",
    tags: ["caregiving", "mental-health"],
    warning: true,
    warningLabel: "crisis thoughts",
    hours: 34,
    held: 302,
    replies: [
      {
        handle: "halflight",
        body: "Deb did the thing no family member can do: she did not need you to be okay. I am glad you called. I am glad you wrote it here.",
        hours: 33,
      },
      {
        handle: "ash_and_oats",
        body: "Eleven weeks is not a character flaw, it is a sleep debt with interest. Reading this at 3am myself. You are not the only one on this shift.",
        hours: 30,
      },
      {
        handle: "nightport",
        body: "'The honest arithmetic.' That is what it is. You did the sum out loud where someone could see it. That is the opposite of giving up.",
        hours: 26,
      },
      {
        handle: "slow_recovery",
        body: "Thank you for the sentence without a plan in it. Most posts skip to the rescue. Yours just told the truth and stopped.",
        hours: 15,
      },
    ],
  },
  {
    handle: "soft_launch_2019",
    circle: "leaving-somewhere",
    title: "I lost my accent on purpose and now I cannot get it back",
    body: "At fourteen I decided to sound like everyone else. It took two years and it worked completely. At thirty-one my sister says I sound like a newsreader calling home.\n\nLanguage was the last room in the house I could still get to on my own. I gave it away for a lunch table.\n\nI can still hear my grandmother's exact voice, but when I try to answer her in it, what comes out is a translation with my name on it.",
    tags: ["identity", "home", "immigration"],
    hours: 40,
    held: 165,
    replies: [
      {
        handle: "borrowed_room",
        body: "'A translation with my name on it.' I am saving that. My English is fine and my other language now belongs to my mother's voicemail.",
        hours: 38,
      },
      {
        handle: "tin_kitchen",
        body: "The lunch table is such a small price and such a large one. Fourteen-year-olds are not consulted about that trade.",
        hours: 31,
      },
    ],
  },
  {
    handle: "quiet_engine",
    circle: "after-the-loss",
    title: "He died in April and I have not listened to the voicemail",
    body: "It is 14 seconds. I know because I watched the counter before I turned the phone off. April 12, 9:41am — he was calling about the lawnmower.\n\nI will listen on a day when I can afford it. Today is not that day and I am allowed to decide that, despite four people telling me it will be a comfort.\n\nIt is still on the phone. The phone has not been reset. That is deliberate too.",
    tags: ["grief", "family"],
    hours: 46,
    held: 221,
    replies: [
      {
        handle: "unmade_bed",
        body: "Fourteen seconds you control is better than fourteen minutes you do not. Keep the phone. There is no deadline on it.",
        hours: 45,
      },
      {
        handle: "halflight",
        body: "'A day when I can afford it' is the most accurate description of grief I have read on this wall.",
        hours: 44,
      },
      {
        handle: "long_divide",
        body: "Nobody gets to schedule your fourteen seconds. Not even well-meaning ones with a casserole.",
        hours: 29,
      },
    ],
  },
  {
    handle: "nightport",
    circle: "money-and-shame",
    title: "Third shift, and the shame only shows up in daylight",
    body: "I stock shelves from 10pm to 6am. In the dark it is honest work — the aisle is empty, the truck comes, the floor gets done. At 7am, in daylight, I am a thirty-four-year-old man with a broom and a college loan I have not paid since 2019.\n\nMy daughter's school thinks I work days. I have never corrected the form.\n\nI am not ashamed of the work. I am ashamed of the arithmetic around it. Those are two different men and only one of them gets to sleep.",
    tags: ["money", "work", "shame"],
    hours: 52,
    held: 147,
    replies: [
      {
        handle: "ninth_ward_84",
        body: "Two men, one broom. I know both of them. The daylight one is a liar and he is also trying to protect a seven-year-old. Neither of those is a crime.",
        hours: 50,
      },
      {
        handle: "fourth_train",
        body: "The aisle is empty is such a peaceable sentence. I have had a dozen good jobs that only made sense after dark.",
        hours: 41,
      },
    ],
  },
];

let seeding: Promise<boolean> | null = null;

/**
 * Memoised: concurrent requests (a cold page load fires several at once) must
 * not race each other into duplicate rows or duplicate seed inserts.
 */
export function ensureSeeded(): Promise<boolean> {
  if (!seeding) {
    seeding = runSeed().catch((err) => {
      seeding = null; // allow a retry instead of staying broken forever
      throw err;
    });
  }
  return seeding;
}

async function runSeed(): Promise<boolean> {
  await ensureSchema();
  // EXISTS stops at the first row (index scan) rather than counting every
  // user. At a million members that is the difference between microseconds
  // and a full table scan on every cold start.
  const [existing] = await db
    .select({ any: sql<boolean>`exists (select 1 from ${users} limit 1)` })
    .from(users);
  if (existing?.any) {
    await seedPersonalData();
    return false;
  }

  /**
   * Seeded members are fictional, so their passwords must be unknowable —
   * otherwise anyone who reads this repository could sign in as one and post
   * under a handle that looks like a real person. A fresh random value per
   * member, never logged, never returned.
   */
  const passwordHash = await bcrypt.hash(randomBytes(24).toString("base64url"), 10);

  const insertedUsers = await db
    .insert(users)
    .values(
      HANDLES.map((handle, i) => ({
        handle,
        // these addresses are fictional and unreachable; they exist only to
        // satisfy the unique constraint
        email: `${handle.replace(/_/g, ".")}@members.legion.org`,
        passwordHash,
        carries:
          i === 0
            ? ["caregiving", "grief", "burnout"]
            : ([
                "grief",
                "money",
                "sobriety",
                "caregiving",
                "burnout",
                "immigration",
                "first-gen",
                "divorce",
                "identity",
                "family",
              ] as string[]).slice(i % 5, (i % 5) + 3),
        note: "",
      })),
    )
    .returning({ id: users.id, handle: users.handle });

  const byHandle = new Map(insertedUsers.map((u) => [u.handle, u.id]));

  const insertedCircles = await db
    .insert(circles)
    .values(CIRCLE_SEED)
    .returning({ id: circles.id, slug: circles.slug });
  const circleBySlug = new Map(insertedCircles.map((c) => [c.slug, c.id]));

  // everyone belongs to a couple of circles
  for (const u of insertedUsers) {
    const picks = CIRCLE_SEED.filter((_, i) => (i + u.handle.length) % 3 !== 0);
    await db.insert(memberships).values(
      picks.map((c) => ({ circleId: circleBySlug.get(c.slug)!, userId: u.id })),
    );
  }

  const now = Date.now();
  for (const p of POST_SEED) {
    const [row] = await db
      .insert(posts)
      .values({
        userId: byHandle.get(p.handle)!,
        circleId: p.circle ? circleBySlug.get(p.circle)! : null,
        title: p.title,
        body: p.body,
        tags: p.tags,
        warning: !!p.warning,
        warningLabel: p.warningLabel ?? "",
        heldCount: p.held,
        createdAt: new Date(now - p.hours * 3600_000),
        updatedAt: new Date(now - p.hours * 3600_000),
      })
      .returning({ id: posts.id });

    for (const r of p.replies) {
      const uid = byHandle.get(r.handle);
      if (!uid) continue;
      await db.insert(replies).values({
        postId: row.id,
        userId: uid,
        body: r.body,
        createdAt: new Date(now - r.hours * 3600_000),
      });
    }

    // a couple of solidarity marks from other members
    const markers = insertedUsers
      .filter((u) => u.handle !== p.handle)
      .slice(0, 3);
    if (markers.length) {
      await db.insert(reactions).values(
        markers.map((m) => ({ postId: row.id, userId: m.id })),
      );
    }
  }

  await seedPersonalData();

  return true;
}

/** Pocket + notices for the demo member. Safe to call on any database. */
async function seedPersonalData() {
  const [{ kept }] = await db
    .select({ kept: sql<boolean>`exists (select 1 from ${saves} limit 1)` })
    .from(users)
    .limit(1);
  if (kept) return;

  const [demo] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.handle, "halflight"))
    .limit(1);
  if (!demo) return;
  const demoId = demo.id;

  const people = await db.select({ id: users.id }).from(users);
  const allPosts = await db.select({ id: posts.id, userId: posts.userId }).from(posts);
  const mine = allPosts.filter((p) => p.userId === demoId);

  const saveValues = allPosts
    .filter((p) => p.userId !== demoId)
    .slice(0, 3)
    .map((p) => ({ postId: p.id, userId: demoId }));
  for (const p of mine.slice(0, 2)) {
    for (const u of people.filter((x) => x.id !== demoId).slice(0, 3)) {
      saveValues.push({ postId: p.id, userId: u.id });
    }
  }
  if (saveValues.length) await db.insert(saves).values(saveValues);

  const noticeValues: { userId: string; actorId: string; postId: string; kind: string; read: boolean }[] = [];
  for (const p of mine.slice(0, 3)) {
    const rs = await db
      .select({ actorId: replies.userId })
      .from(replies)
      .where(eq(replies.postId, p.id));
    rs.forEach((r, i) => {
      if (r.actorId !== demoId)
        noticeValues.push({
          userId: demoId,
          actorId: r.actorId,
          postId: p.id,
          kind: "reply",
          read: i > 0,
        });
    });
  }
  if (noticeValues.length) await db.insert(notifications).values(noticeValues);
}
