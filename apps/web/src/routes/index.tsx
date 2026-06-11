import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import { Button } from "@triplanner/ui/components/button";
import { authClient } from "@/lib/auth-client";

export const Route = createFileRoute("/")({
  component: LandingPage,
  beforeLoad: async () => {
    const session = await authClient.getSession();
    if (session.data) {
      throw redirect({ to: "/plan" });
    }
  },
});

function LandingPage() {
  return (
    <div className="min-h-svh flex flex-col bg-background text-foreground">
      <nav className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <span className="font-semibold tracking-tight">△ TriPlan</span>
          <div className="flex items-center gap-3">
            <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors hidden sm:block">
              Features
            </a>
            <a href="#how-it-works" className="text-sm text-muted-foreground hover:text-foreground transition-colors hidden sm:block">
              How it works
            </a>
            <a href="#presets" className="text-sm text-muted-foreground hover:text-foreground transition-colors hidden sm:block">
              Race types
            </a>
            <Link to="/login">
              <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-500/10 via-transparent to-transparent" />
        <div className="max-w-6xl mx-auto px-6 pt-24 pb-20 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border bg-muted/50 px-3 py-1 text-xs text-muted-foreground mb-6">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Free &amp; open source
          </div>
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight mb-5 leading-[1.1]">
            Your triathlon coach,{" "}
            <br className="hidden sm:block" />
            <span className="text-emerald-500">powered by AI</span>
          </h1>
          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-8 leading-relaxed">
            Build periodized training plans in seconds. Drag-and-drop to
            customize. Sync structured workouts to intervals.icu with power,
            pace, and heart rate targets.
          </p>
          <div className="flex gap-3 justify-center">
            <Link to="/login">
              <Button size="lg" className="bg-emerald-600 hover:bg-emerald-700 text-base px-8 h-12">
                Start Planning — Free
              </Button>
            </Link>
            <a href="#how-it-works">
              <Button variant="outline" size="lg" className="text-base px-8 h-12">
                See how it works
              </Button>
            </a>
          </div>
        </div>
      </section>

      <section className="border-y bg-muted/30">
        <div className="max-w-6xl mx-auto px-6 py-12">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-center">
            <Stat value="4" label="Race distances" />
            <Stat value="12" label="Default plan (weeks)" />
            <Stat value="7" label="Session types" />
            <Stat value="∞" label="AI replans" />
          </div>
        </div>
      </section>

      <section id="features" className="max-w-6xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="text-3xl font-bold mb-3">Everything you need to train smart</h2>
          <p className="text-muted-foreground max-w-lg mx-auto">
            From base building to race day, TriPlan keeps your training
            structured, adaptable, and synced.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <FeatureCard
            icon="🤖"
            title="AI-Assisted Replanning"
            description="Write feedback, generate a ChatGPT prompt with your plan context, then paste the response back. Your plan updates instantly."
          />
          <FeatureCard
            icon="📊"
            title="intervals.icu Sync"
            description="Push structured workouts directly — bike intervals with %FTP targets, run sessions with pace zones, swim sets with rest timers."
          />
          <FeatureCard
            icon="🗓️"
            title="Periodized Week Grid"
            description="Color-coded 7-day view with drag-and-drop. See base → build → peak → taper phases at a glance."
          />
          <FeatureCard
            icon="🏊"
            title="Swim Workout Builder"
            description="Structured swim sets with pace/100m targets, rest intervals, and drills. Synced as proper workouts to intervals.icu."
          />
          <FeatureCard
            icon="🚴"
            title="Bike Power Targets"
            description="Sweet spot, threshold, VO2max — all written in intervals.icu workout builder syntax with %FTP or absolute watts."
          />
          <FeatureCard
            icon="🏃"
            title="Run Pace & HR Zones"
            description="Easy Z2 runs, tempo intervals, race-pace bricks. Specify by pace per km or heart rate zone."
          />
          <FeatureCard
            icon="🔄"
            title="Drag & Drop Editing"
            description="Move sessions between days to fit your schedule. Changes save instantly."
          />
          <FeatureCard
            icon="📋"
            title="Feedback Log"
            description="Record how training went. Your feedback is automatically included in replan prompts so the AI adapts."
          />
          <FeatureCard
            icon="⚡"
            title="Race Presets"
            description="Sprint, Olympic, 70.3, or Ironman — pick your distance and get a properly periodized plan in one click."
          />
        </div>
      </section>

      <section id="how-it-works" className="border-y bg-muted/30">
        <div className="max-w-6xl mx-auto px-6 py-20">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold mb-3">How it works</h2>
            <p className="text-muted-foreground max-w-lg mx-auto">
              Three steps from zero to a full training plan.
            </p>
          </div>
          <div className="grid sm:grid-cols-3 gap-8">
            <Step
              number="1"
              title="Create your plan"
              description="Pick your race type, set the date, and choose your distances. TriPlan auto-calculates the plan start date and number of weeks."
            />
            <Step
              number="2"
              title="Generate with AI"
              description="Click 'Generate prompt', paste it into ChatGPT or any LLM, then paste the JSON response back. Your plan fills in instantly with structured workouts."
            />
            <Step
              number="3"
              title="Train & adapt"
              description="Sync workouts to intervals.icu each week. As training progresses, write feedback and replan remaining weeks to adapt."
            />
          </div>
        </div>
      </section>

      <section id="presets" className="max-w-6xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="text-3xl font-bold mb-3">Built for every distance</h2>
          <p className="text-muted-foreground max-w-lg mx-auto">
            Pre-configured race presets with proper distances and plan durations.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <RaceCard
            name="Sprint"
            swim="0.75 km"
            bike="20 km"
            run="5 km"
            weeks={8}
            color="bg-blue-500/10 border-blue-500/20"
          />
          <RaceCard
            name="Olympic"
            swim="1.5 km"
            bike="40 km"
            run="10 km"
            weeks={10}
            color="bg-amber-500/10 border-amber-500/20"
          />
          <RaceCard
            name="70.3"
            swim="1.9 km"
            bike="90 km"
            run="21.1 km"
            weeks={12}
            color="bg-emerald-500/10 border-emerald-500/20"
            featured
          />
          <RaceCard
            name="Ironman"
            swim="3.8 km"
            bike="180 km"
            run="42.2 km"
            weeks={16}
            color="bg-red-500/10 border-red-500/20"
          />
        </div>
      </section>

      <section className="border-t">
        <div className="max-w-6xl mx-auto px-6 py-20 text-center">
          <h2 className="text-3xl font-bold mb-3">Ready to train smarter?</h2>
          <p className="text-muted-foreground max-w-md mx-auto mb-6">
            Create your account and build your first training plan in under a minute.
          </p>
          <Link to="/login">
            <Button size="lg" className="bg-emerald-600 hover:bg-emerald-700 text-base px-10 h-12">
              Get Started — Free
            </Button>
          </Link>
        </div>
      </section>

      <footer className="border-t px-6 py-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>△ TriPlan — Triathlon training planner</span>
          <div className="flex gap-4">
            <span>Free &amp; open source</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="text-3xl font-bold text-emerald-500">{value}</div>
      <div className="text-sm text-muted-foreground mt-1">{label}</div>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: string;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-6 text-left">
      <div className="text-2xl mb-3">{icon}</div>
      <h3 className="font-semibold mb-1.5">{title}</h3>
      <p className="text-sm text-muted-foreground leading-relaxed">
        {description}
      </p>
    </div>
  );
}

function Step({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description: string;
}) {
  return (
    <div className="text-center">
      <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-emerald-600 text-white font-bold text-sm mb-4">
        {number}
      </div>
      <h3 className="font-semibold mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground leading-relaxed">
        {description}
      </p>
    </div>
  );
}

function RaceCard({
  name,
  swim,
  bike,
  run,
  weeks,
  color,
  featured,
}: {
  name: string;
  swim: string;
  bike: string;
  run: string;
  weeks: number;
  color: string;
  featured?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-5 ${color} ${featured ? "ring-1 ring-emerald-500/40" : ""}`}
    >
      {featured && (
        <div className="text-[10px] font-medium text-emerald-500 uppercase tracking-wider mb-2">
          Most popular
        </div>
      )}
      <h3 className="font-bold text-lg mb-3">{name}</h3>
      <div className="space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Swim</span>
          <span>{swim}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Bike</span>
          <span>{bike}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Run</span>
          <span>{run}</span>
        </div>
        <div className="border-t pt-1.5 mt-1.5 flex justify-between font-medium">
          <span className="text-muted-foreground">Plan</span>
          <span>{weeks} weeks</span>
        </div>
      </div>
    </div>
  );
}
