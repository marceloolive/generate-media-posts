import { demoReviewers, type DemoAccountContent } from "./content";

export type PostFormat = "carousel" | "image" | "reels";
export type PostStatus = "generating" | "waiting" | "approved" | "rejected" | "published";
export type ReelsStage = "script" | "silent_video" | "audio" | "captions" | "final_video";
export type StageStatus = "pending" | "working" | "needs_person" | "done" | "rejected";

export const REELS_STAGES: ReelsStage[] = [
  "script",
  "silent_video",
  "audio",
  "captions",
  "final_video",
];

export const CALENDAR_DAYS = 90;
export const SLOT_HOURS = [12, 19] as const;

export type DemoVersion = {
  version: number;
  hook: string;
  caption: string;
  hashtags: string;
  altText: string;
  slideCount: number;
  slides: { title: string; body: string }[] | null;
  script: { at: string; line: string }[] | null;
  review?: {
    decision: "approved" | "rejected";
    reasonIndex?: number;
    note?: string;
    authorName: string;
  };
};

export type DemoPost = {
  scheduledAt: Date;
  format: PostFormat;
  contentLineIndex: number;
  status: PostStatus;
  versions: DemoVersion[];
  reelsStages?: Record<ReelsStage, StageStatus>;
};

const FORMAT_PATTERN: PostFormat[] = ["carousel", "image", "carousel", "reels", "image"];

const REJECTION_NOTES = [
  "Falta um número ou um detalhe concreto.",
  "A capa ficou escura demais.",
  "Não combina com a linha desta semana.",
];

/** The first day of the calendar: midnight, three days before `today`. */
export function calendarStart(today: Date): Date {
  const start = new Date(today);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 3);
  return start;
}

/** Status of a slot, based on how many days it is from the calendar start. */
export function statusForSlot(dayIndex: number, slot: number): PostStatus | null {
  if (dayIndex < 3) return "published";
  if (dayIndex < 9) return "approved";
  if (dayIndex < 16) {
    if ((dayIndex + slot) % 7 === 0) return "rejected";
    if ((dayIndex * 2 + slot) % 9 === 0) return "generating";
    return "waiting";
  }
  if (dayIndex < 24) return "generating";
  return null; // empty slot: nothing planned yet
}

function reelsStagesFor(status: PostStatus, seed: number): Record<ReelsStage, StageStatus> {
  const stages = Object.fromEntries(REELS_STAGES.map((s) => [s, "pending"])) as Record<
    ReelsStage,
    StageStatus
  >;
  if (status === "published" || status === "approved") {
    // Approved Reels are partway through production; published ones are done.
    const doneCount = status === "published" ? 5 : 1 + (seed % 4);
    REELS_STAGES.forEach((stage, i) => {
      if (i < doneCount) stages[stage] = "done";
      else if (i === doneCount) stages[stage] = stage === "audio" ? "needs_person" : "working";
    });
  } else if (status === "rejected") {
    stages.script = "rejected";
  } else if (status === "generating") {
    stages.script = "working";
  } else {
    stages.script = "done";
  }
  return stages;
}

export function makeVersion(
  hook: string,
  version: number,
  format: PostFormat,
  seed: number,
): DemoVersion {
  const slideCount = format === "carousel" ? 4 + (seed % 4) : 1;
  return {
    version,
    hook,
    caption: `${hook}.\n\nSalve este post para ver depois e conte nos comentários o que você achou.`,
    hashtags: "",
    altText: `Imagem de capa do post: ${hook}.`,
    slideCount,
    slides:
      format === "carousel"
        ? [
            { title: hook, body: "" },
            ...Array.from({ length: slideCount - 2 }, (_, i) => ({
              title: `Ponto ${i + 1}`,
              body: "Texto de exemplo. Com o provedor de IA configurado, cada tela traz um ponto do post.",
            })),
            { title: "Gostou?", body: "Salve para ver depois e mande para quem precisa ver isto." },
          ]
        : null,
    script:
      format === "reels"
        ? [
            { at: "0:00", line: hook },
            { at: "0:04", line: "Cena de exemplo: o que aparece e o que é dito." },
            { at: "0:15", line: "Segunda cena de exemplo." },
            { at: "0:25", line: "Fechamento com um convite para salvar o vídeo." },
          ]
        : null,
  };
}

/**
 * Builds 90 days of sample posts (two slots a day) for one account.
 * The output is deterministic for a given account index and start date.
 */
export function generateDemoPosts(
  account: DemoAccountContent,
  accountIndex: number,
  start: Date,
): DemoPost[] {
  const posts: DemoPost[] = [];

  for (let day = 0; day < CALENDAR_DAYS; day++) {
    for (let slot = 0; slot < SLOT_HOURS.length; slot++) {
      const status = statusForSlot(day, slot);
      if (!status) continue;

      const n = day * SLOT_HOURS.length + slot + accountIndex * 7;
      const format = FORMAT_PATTERN[n % FORMAT_PATTERN.length];
      const scheduledAt = new Date(start);
      scheduledAt.setDate(start.getDate() + day);
      scheduledAt.setHours(SLOT_HOURS[slot], 0, 0, 0);

      const hook = account.hooks[n % account.hooks.length];
      const reviewer = demoReviewers[n % demoReviewers.length];
      const versions: DemoVersion[] = [];

      // Some posts went through a rejection before the current version.
      const hadEarlierRejection = n % 4 === 1 && status !== "generating";
      if (hadEarlierRejection) {
        const first = makeVersion(
          account.hooks[(n + 5) % account.hooks.length],
          1,
          format,
          n,
        );
        first.review = {
          decision: "rejected",
          reasonIndex: n % 3,
          note: REJECTION_NOTES[n % REJECTION_NOTES.length],
          authorName: reviewer,
        };
        versions.push(first);
      }

      if (status !== "generating" || hadEarlierRejection) {
        const current = makeVersion(hook, versions.length + 1, format, n);
        if (status === "approved" || status === "published") {
          current.review = { decision: "approved", authorName: reviewer };
        } else if (status === "rejected") {
          current.review = {
            decision: "rejected",
            reasonIndex: (n + 1) % 3,
            note: REJECTION_NOTES[(n + 1) % REJECTION_NOTES.length],
            authorName: reviewer,
          };
        }
        versions.push(current);
      }

      posts.push({
        scheduledAt,
        format,
        contentLineIndex: n % account.contentLines.length,
        status,
        versions,
        reelsStages: format === "reels" ? reelsStagesFor(status, n) : undefined,
      });
    }
  }

  return posts;
}
