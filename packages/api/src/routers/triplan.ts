import prisma from "@triplanner/db";
import z from "zod";

import { protectedProcedure } from "../index";

const RACE_PRESETS = {
  sprint: { swim: 0.75, bike: 20, run: 5, weeks: 8 },
  olympic: { swim: 1.5, bike: 40, run: 10, weeks: 10 },
  "70.3": { swim: 1.9, bike: 90, run: 21.1, weeks: 12 },
  ironman: { swim: 3.8, bike: 180, run: 42.2, weeks: 16 },
};

const ICU_BASE = "https://intervals.icu/api/v1";

function icuHeaders(apiKey: string) {
  const token = btoa(`API_KEY:${apiKey}`);
  return {
    Authorization: `Basic ${token}`,
    "Content-Type": "application/json",
  };
}

const SessionSchema = z.object({
  type: z.string(),
  name: z.string(),
  duration: z.string(),
  steps: z.array(z.string()),
});

function groupSessions(
  sessions: {
    weekIndex: number;
    dayIndex: number;
    type: string;
    name: string;
    duration: string;
    steps: string[];
  }[],
) {
  const grid: Record<string, (typeof sessions)[number]> = {};
  for (const s of sessions) {
    grid[`${s.weekIndex}-${s.dayIndex}`] = s;
  }
  if (sessions.length === 0) return [];
  const maxW = Math.max(...sessions.map((s) => s.weekIndex)) + 1;
  return Array.from({ length: maxW }, (_, w) =>
    Array.from({ length: 7 }, (_, d) =>
      grid[`${w}-${d}`] || {
        type: "rest",
        name: "Rest",
        duration: "—",
        steps: [],
        weekIndex: w,
        dayIndex: d,
      },
    ),
  );
}

type PlanFull = NonNullable<
  Awaited<ReturnType<typeof getPlanOrThrow>>
>;

function planToDict(plan: PlanFull) {
  const weeks = groupSessions(plan.sessions);
  return {
    id: plan.id,
    userId: plan.userId,
    raceName: plan.raceName,
    raceType: plan.raceType,
    raceDate: plan.raceDate.toISOString().slice(0, 10),
    planStart: plan.planStart.toISOString().slice(0, 10),
    athleteId: plan.athleteId,
    swimKm: plan.swimKm,
    bikeKm: plan.bikeKm,
    runKm: plan.runKm,
    weeks,
    feedbackLog: plan.feedback.map((f) => ({
      week: f.week,
      date: f.date.toISOString().slice(0, 10),
      feedback: f.feedback,
    })),
  };
}

async function getPlanOrThrow(planId: number, userId: string) {
  const plan = await prisma.plan.findUnique({
    where: { id: planId, userId },
    include: { sessions: true, feedback: true },
  });
  if (!plan) throw new Error("Plan not found");
  return plan;
}

async function getIcuCredentials(userId: string) {
  const integration = await prisma.userIntegration.findUnique({
    where: { userId },
  });
  if (!integration?.icuApiKey) throw new Error("intervals.icu API key not configured. Go to Settings to add your credentials.");
  return {
    apiKey: integration.icuApiKey,
    athleteId: integration.icuAthleteId || "",
  };
}

export const triplanRouter = {
  getRacePresets: protectedProcedure.handler(() => {
    return RACE_PRESETS;
  }),

  getIntegration: protectedProcedure.handler(async ({ context }) => {
    const integration = await prisma.userIntegration.findUnique({
      where: { userId: context.session.user.id },
    });
    if (!integration) return { hasCredentials: false, icuAthleteId: "" };
    return {
      hasCredentials: !!integration.icuApiKey,
      icuAthleteId: integration.icuAthleteId,
    };
  }),

  saveIntegration: protectedProcedure
    .input(
      z.object({
        icuApiKey: z.string().min(1),
        icuAthleteId: z.string().min(1),
      }),
    )
    .handler(async ({ input, context }) => {
      await prisma.userIntegration.upsert({
        where: { userId: context.session.user.id },
        update: {
          icuApiKey: input.icuApiKey,
          icuAthleteId: input.icuAthleteId,
        },
        create: {
          userId: context.session.user.id,
          icuApiKey: input.icuApiKey,
          icuAthleteId: input.icuAthleteId,
        },
      });
      return { ok: true };
    }),

  listPlans: protectedProcedure.handler(async ({ context }) => {
    const plans = await prisma.plan.findMany({
      where: { userId: context.session.user.id },
      orderBy: { raceDate: "asc" },
      include: { sessions: { select: { weekIndex: true } } },
    });
    return plans.map((p) => ({
      id: p.id,
      raceName: p.raceName,
      raceType: p.raceType,
      raceDate: p.raceDate.toISOString().slice(0, 10),
      planStart: p.planStart.toISOString().slice(0, 10),
      numWeeks:
        p.sessions.length > 0
          ? Math.max(...p.sessions.map((s) => s.weekIndex)) + 1
          : 0,
    }));
  }),

  getPlan: protectedProcedure
    .input(z.object({ planId: z.number() }))
    .handler(async ({ input, context }) => {
      const plan = await getPlanOrThrow(input.planId, context.session.user.id);
      return planToDict(plan);
    }),

  createPlan: protectedProcedure
    .input(
      z.object({
        raceName: z.string().min(1),
        raceType: z.string(),
        raceDate: z.string(),
        planStart: z.string(),
        athleteId: z.string().optional(),
        swimKm: z.number(),
        bikeKm: z.number(),
        runKm: z.number(),
      }),
    )
    .handler(async ({ input, context }) => {
      const plan = await prisma.plan.create({
        data: {
          userId: context.session.user.id,
          raceName: input.raceName,
          raceType: input.raceType,
          raceDate: new Date(input.raceDate),
          planStart: new Date(input.planStart),
          athleteId: input.athleteId || "",
          swimKm: input.swimKm,
          bikeKm: input.bikeKm,
          runKm: input.runKm,
        },
      });
      return { id: plan.id };
    }),

  savePlan: protectedProcedure
    .input(
      z.object({
        planId: z.number(),
        planStart: z.string(),
        raceDate: z.string(),
        athleteId: z.string(),
        weeks: z.array(z.array(SessionSchema)),
        feedbackLog: z.array(
          z.object({ week: z.number(), date: z.string(), feedback: z.string() }),
        ),
      }),
    )
    .handler(async ({ input, context }) => {
      const plan = await getPlanOrThrow(input.planId, context.session.user.id);

      await prisma.$transaction([
        prisma.plan.update({
          where: { id: plan.id },
          data: {
            planStart: new Date(input.planStart),
            raceDate: new Date(input.raceDate),
            athleteId: input.athleteId,
          },
        }),
        prisma.planSession.deleteMany({ where: { planId: plan.id } }),
        prisma.feedbackEntry.deleteMany({ where: { planId: plan.id } }),
      ]);

      await prisma.$transaction([
        ...input.weeks.flatMap((week, wi) =>
          week.map((s, di) =>
            prisma.planSession.create({
              data: {
                planId: plan.id,
                weekIndex: wi,
                dayIndex: di,
                type: s.type,
                name: s.name,
                duration: s.duration,
                steps: s.steps,
              },
            }),
          ),
        ),
        ...input.feedbackLog.map((f) =>
          prisma.feedbackEntry.create({
            data: {
              planId: plan.id,
              week: f.week,
              date: new Date(f.date),
              feedback: f.feedback,
            },
          }),
        ),
      ]);

      return { ok: true };
    }),

  deletePlan: protectedProcedure
    .input(z.object({ planId: z.number() }))
    .handler(async ({ input, context }) => {
      await getPlanOrThrow(input.planId, context.session.user.id);
      await prisma.plan.delete({ where: { id: input.planId } });
      return { ok: true };
    }),

  getActivities: protectedProcedure
    .input(z.object({ weeks: z.number().default(4) }))
    .handler(async ({ input, context }) => {
      const { apiKey, athleteId } = await getIcuCredentials(context.session.user.id);
      if (!athleteId) throw new Error("intervals.icu Athlete ID not configured");
      const weeks = input?.weeks ?? 4;
      const oldest = new Date(Date.now() - weeks * 7 * 86400000)
        .toISOString()
        .slice(0, 10);
      const url = `${ICU_BASE}/athlete/${athleteId}/activities?oldest=${oldest}&limit=60`;
      const res = await fetch(url, { headers: icuHeaders(apiKey) });
      if (!res.ok) throw new Error(`ICU error: ${res.status}`);
      const data = (await res.json()) as Record<string, unknown>[];
      return data.map((a) => ({
        id: a.id,
        date: String(a.start_date_local || "").slice(0, 10),
        name: a.name,
        type: a.type,
        durationMin: Math.round((Number(a.moving_time) || 0) / 60),
        distanceKm: Math.round((Number(a.distance) || 0) / 100) / 10,
        avgHr: a.average_heartrate,
        trainingLoad: a.icu_training_load,
        fitness: a.icu_fitness,
        fatigue: a.icu_fatigue,
        rpe: a.icu_rpe,
      }));
    }),

  exportPrompt: protectedProcedure
    .input(
      z.object({
        planId: z.number(),
        fromWeek: z.number(),
        feedback: z.string().optional(),
        recentActivities: z
          .array(
            z.object({
              date: z.string(),
              name: z.string(),
              type: z.string(),
              durationMin: z.number(),
              distanceKm: z.number(),
              trainingLoad: z.unknown().optional(),
              rpe: z.unknown().optional(),
            }),
          )
          .optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      const plan = await getPlanOrThrow(input.planId, context.session.user.id);
      const allWeeks = groupSessions(plan.sessions);
      const totalWeeks = allWeeks.length;
      const remaining =
        input.fromWeek < totalWeeks ? allWeeks.slice(input.fromWeek) : [];

      const today = new Date();
      const todayStr = today.toISOString().slice(0, 10);
      const todayDay = today.toLocaleDateString("en-US", { weekday: "long" });
      const daysSinceStart = Math.floor(
        (today.getTime() - plan.planStart.getTime()) / 86400000,
      );
      const currentActualWeek =
        daysSinceStart >= 0 ? Math.max(0, Math.floor(daysSinceStart / 7)) : 0;

      const activitiesSection = input.recentActivities?.length
        ? `\n## Recent Activities (from intervals.icu)\n${JSON.stringify(input.recentActivities, null, 2)}\n`
        : "";

      const feedbackSection = input.feedback
        ? `\n## Athlete Feedback\n${input.feedback}\n`
        : "";

      const raceDesc = `Race: ${plan.raceName}
Type: ${plan.raceType}
Race date: ${plan.raceDate.toISOString().slice(0, 10)}
Distances: Swim ${plan.swimKm} km / Bike ${plan.bikeKm} km / Run ${plan.runKm} km
Plan start: ${plan.planStart.toISOString().slice(0, 10)}
Today: ${todayStr} (${todayDay})
Current actual week: ${currentActualWeek + 1} of ${totalWeeks || "?"}`;

      const icuSyntax = `## intervals.icu Workout Builder Syntax

The \`steps\` array in each session will be synced to intervals.icu as structured workouts. Write steps using this text syntax so they become interactive workout builder entries:

### Bike workouts (use power targets as % of FTP):
- \`Warmup 10:00\` — warmup ramping up
- \`Steady 40:00 @ 65% FTP\` — steady state at percentage of FTP
- \`Steady 3:00 @ 105% FTP\` — interval above FTP
- \`Ramp 5:00 from 50% FTP to 75% FTP\` — progressive ramp
- \`Recovery 2:00 @ 50% FTP\` — recovery between intervals
- \`Cooldown 10:00\` — cooldown ramping down
- Repeats: \`5x 3:00 @ 250W / 2:00 @ 150W\` or \`5x 3:00 @ 105% FTP / Recovery 2:00 @ 50% FTP\`
- Absolute watts: \`@ 250W\` instead of \`% FTP\`

### Run workouts (use pace or HR targets):
- \`Warmup 10:00\` — warmup
- \`Steady 35:00 @ Z2\` — zone-based (Z1–Z5)
- \`Steady 12:00 @ 5:00/km\` — pace target
- \`6x 20s @ 4:20/km / Recovery 40s\` — strides/short intervals
- \`5x 3:00 @ 5:00/km / Recovery 2:00 @ Z1\` — longer intervals
- \`Cooldown 5:00\`
- You can mix: \`Steady 30:00 @ HR 145\` — heart rate target

### Swim workouts (use distance-based with rest):
- \`400m easy\` — easy swim
- \`4x 50m catch-up drill / rest 15s\` — drills with rest
- \`4x 100m @ 1:55/100m / rest 20s\` — pace target with rest
- \`6x 100m @ 1:52/100m / rest 15s\` — interval training
- \`200m pull\` — pull buoy
- \`200m cooldown\`

### Brick workouts:
Write steps like: \`75 min bike Z2 (155–185 W)\` — these go in the description field as text since intervals.icu doesn't support multi-sport structured workouts natively.

### Strength / Rest:
Keep as simple descriptive text (no structured format needed).

### Key rules:
- Every step should be a single actionable line
- Use realistic power/pace/HR targets for a competitive amateur triathlete
- Bike: assume FTP ~250W. Use \`% FTP\` or absolute watts.
- Run: use pace per km (e.g., \`5:20/km\`) or zones (\`Z1\`–\`Z5\`)
- Swim: use pace per 100m (e.g., \`1:55/100m\`) and always include rest intervals`;

      const exampleSession = `\`\`\`json
{
  "type": "bike",
  "name": "Bike sweet spot",
  "duration": "90 min",
  "steps": [
    "Warmup 15:00",
    "3x 15:00 @ 85% FTP / Recovery 5:00 @ 50% FTP",
    "Cooldown 15:00"
  ]
}
\`\`\``;

      const exampleSwim = `\`\`\`json
{
  "type": "swim",
  "name": "Swim intervals",
  "duration": "50 min · 1800m",
  "steps": [
    "400m easy warmup",
    "4x 200m @ 1:45/100m / rest 30s",
    "4x 50m max effort / rest 30s",
    "200m cooldown"
  ]
}
\`\`\``;

      if (remaining.length > 0) {
        const prompt = `You are an expert triathlon coach AI. I need you to replan the remaining weeks of my training plan.

${raceDesc}
${feedbackSection}${activitiesSection}
## Remaining Plan (weeks ${input.fromWeek + 1} to ${totalWeeks})

${JSON.stringify(remaining, null, 2)}

${icuSyntax}

## Output Format

Return ONLY a valid JSON array of ${remaining.length} weeks. Each week is an array of exactly 7 session objects (Mon–Sun). Each session object has:
- \`type\`: one of swim, bike, run, strength, brick, rest, race
- \`name\`: short session name (e.g. "Bike Z2 endurance", "Interval run", "Technique swim")
- \`duration\`: estimated total duration (e.g. "60 min", "45 min · 1500m")
- \`steps\`: array of strings using the intervals.icu workout builder syntax above

Example session:
${exampleSession}

Example swim session:
${exampleSwim}

## Constraints
- Week ${totalWeeks} day 6 (Sunday) MUST be race day (type: "race")
- Respect progressive overload and recovery patterns
- Adjust based on the athlete feedback above
- Maintain 1–2 rest days per week
- Use the intervals.icu workout builder syntax for all bike, run, and swim steps
- Do not add any commentary, return ONLY the JSON array`;

        return { prompt };
      }

      const numWeeks =
        Math.max(
          1,
          Math.floor(
            (plan.raceDate.getTime() - plan.planStart.getTime()) /
              (7 * 86400000),
          ),
        );

      const prompt = `You are an expert triathlon coach AI. Generate a complete ${numWeeks}-week training plan for me.

${raceDesc}
${feedbackSection}${activitiesSection}
${icuSyntax}

## Output Format

Return ONLY a valid JSON array of ${numWeeks} weeks. Each week is an array of exactly 7 session objects (Mon–Sun). Each session object has:
- \`type\`: one of swim, bike, run, strength, brick, rest, race
- \`name\`: short session name (e.g. "Bike Z2 endurance", "Interval run", "Technique swim")
- \`duration\`: estimated total duration (e.g. "60 min", "45 min · 1500m")
- \`steps\`: array of strings using the intervals.icu workout builder syntax above

Example session:
${exampleSession}

Example swim session:
${exampleSwim}

## Constraints
- Build progressively: base → build → peak → taper → race
- Week ${numWeeks} day 6 (Sunday) MUST be race day (type: "race")
- Include 1–2 rest days per week
- Include brick workouts (bike+run) in later weeks
- Include strength sessions
- Use the intervals.icu workout builder syntax for all bike, run, and swim steps
- Do not add any commentary, return ONLY the JSON array`;

      return { prompt };
    }),

  importPlan: protectedProcedure
    .input(
      z.object({
        planId: z.number(),
        fromWeek: z.number(),
        feedback: z.string().optional(),
        newWeeks: z.array(z.array(SessionSchema)),
      }),
    )
    .handler(async ({ input, context }) => {
      const plan = await getPlanOrThrow(input.planId, context.session.user.id);
      const allWeeks = groupSessions(plan.sessions);

      if (allWeeks.length > 0 && input.fromWeek < allWeeks.length) {
        if (input.newWeeks.length !== allWeeks.length - input.fromWeek) {
          throw new Error(
            `Expected ${allWeeks.length - input.fromWeek} weeks, got ${input.newWeeks.length}`,
          );
        }
        await prisma.planSession.deleteMany({
          where: { planId: plan.id, weekIndex: { gte: input.fromWeek } },
        });
      } else {
        await prisma.planSession.deleteMany({ where: { planId: plan.id } });
      }

      await prisma.$transaction([
        ...input.newWeeks.flatMap((week, wiOffset) =>
          week.map((s, di) =>
            prisma.planSession.create({
              data: {
                planId: plan.id,
                weekIndex: input.fromWeek + wiOffset,
                dayIndex: di,
                type: s.type,
                name: s.name,
                duration: s.duration,
                steps: s.steps,
              },
            }),
          ),
        ),
        ...(input.feedback
          ? [
              prisma.feedbackEntry.create({
                data: {
                  planId: plan.id,
                  week: input.fromWeek,
                  date: new Date(),
                  feedback: input.feedback,
                },
              }),
            ]
          : []),
      ]);

      return { ok: true, weeksUpdated: input.newWeeks.length };
    }),

  syncWeek: protectedProcedure
    .input(
      z.object({
        planId: z.number(),
        weekIndex: z.number(),
      }),
    )
    .handler(async ({ input, context }) => {
      const { apiKey, athleteId } = await getIcuCredentials(context.session.user.id);
      if (!athleteId) throw new Error("intervals.icu Athlete ID not configured");
      const plan = await getPlanOrThrow(input.planId, context.session.user.id);
      const sessions = plan.sessions.filter(
        (s) => s.weekIndex === input.weekIndex,
      );
      const typeMap: Record<string, string | null> = {
        swim: "Swim",
        bike: "Ride",
        run: "Run",
        brick: "Ride",
        strength: "WeightTraining",
        rest: null,
        race: "Run",
      };

      let created = 0;
      let skipped = 0;

      for (const s of sessions) {
        const icuType = typeMap[s.type];
        if (!icuType) {
          skipped++;
          continue;
        }
        const dt = new Date(
          plan.planStart.getTime() + (s.weekIndex * 7 + s.dayIndex) * 86400000,
        );
        const steps = s.steps || [];
        const payload: Record<string, unknown> = {
          category: "WORKOUT",
          start_date_local: `${dt.toISOString().slice(0, 10)}T07:00:00`,
          type: icuType,
          name: s.name,
          description: steps.join("\n"),
        };
        const res = await fetch(`${ICU_BASE}/athlete/${athleteId}/events`, {
          method: "POST",
          headers: icuHeaders(apiKey),
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          created++;
        } else {
          throw new Error(
            `ICU error day ${s.dayIndex}: ${await res.text()}`,
          );
        }
      }

      return { ok: true, created, skipped };
    }),
};
