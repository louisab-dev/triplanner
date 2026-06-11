import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@triplanner/ui/components/button";
import { Card } from "@triplanner/ui/components/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@triplanner/ui/components/dialog";
import { Input } from "@triplanner/ui/components/input";
import { Label } from "@triplanner/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@triplanner/ui/components/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@triplanner/ui/components/tooltip";
import {
  ArrowDownUp,
  BedIcon,
  BikeIcon,
  ClipboardIcon,
  DumbbellIcon,
  FootprintsIcon,
  Loader2,
  PlusIcon,
  RotateCwIcon,
  Trash2,
  TrophyIcon,
  WavesIcon,
  ZapIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/_auth/plan")({
  component: PlanPage,
});

type SessionData = {
  type: string;
  name: string;
  duration: string;
  steps: string[];
  weekIndex?: number;
  dayIndex?: number;
};

type PlanData = {
  id: number;
  raceName: string;
  raceType: string;
  raceDate: string;
  planStart: string;
  athleteId: string;
  swimKm: number;
  bikeKm: number;
  runKm: number;
  weeks: SessionData[][];
  feedbackLog: { week: number; date: string; feedback: string }[];
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const PHASE_LABELS: Record<string, string> = {
  base: "Base",
  build: "Build",
  peak: "Peak",
  taper: "Taper",
};

const SESSION_COLORS: Record<string, string> = {
  swim: "bg-blue-100 border-blue-200 text-blue-800",
  bike: "bg-yellow-100 border-yellow-200 text-yellow-800",
  run: "bg-green-100 border-green-200 text-green-800",
  strength: "bg-purple-100 border-purple-200 text-purple-800",
  brick: "bg-orange-100 border-orange-200 text-orange-800",
  rest: "bg-gray-100 border-gray-200 text-gray-800",
  race: "bg-red-100 border-red-200 text-red-800",
  off: "bg-gray-50 border-gray-100 text-gray-500",
};

function getPhase(weekIdx: number, total: number): string {
  if (total <= 4) return "build";
  const pct = weekIdx / total;
  if (pct < 0.25) return "base";
  if (pct < 0.58) return "build";
  if (pct < 0.83) return "peak";
  return "taper";
}

function autoDetectWeek(planStart: string, totalWeeks: number): number {
  const start = new Date(planStart + "T00:00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.floor(
    (today.getTime() - start.getTime()) / (7 * 86400000),
  );
  if (diff < 0) return 0;
  if (diff >= totalWeeks) return Math.max(0, totalWeeks - 1);
  return diff;
}

function fmt(d: Date) {
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function PlanPage() {
  const qc = useQueryClient();
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [currentWeek, setCurrentWeek] = useState(0);

  const [feedbackText, setFeedbackText] = useState("");
  const [promptText, setPromptText] = useState("");
  const [importText, setImportText] = useState("");
  const [detailSession, setDetailSession] = useState<SessionData | null>(null);
  const [recentActivities, setRecentActivities] = useState<
    Record<string, unknown>[]
  >([]);
  const [dragDay, setDragDay] = useState<number | null>(null);
  const [newPlanOpen, setNewPlanOpen] = useState(false);
  const [newRaceName, setNewRaceName] = useState("");
  const [newRaceType, setNewRaceType] = useState("70.3");
  const [newRaceDate, setNewRaceDate] = useState("");
  const [newPlanStart, setNewPlanStart] = useState("");
  const [newSwimKm, setNewSwimKm] = useState("1.9");
  const [newBikeKm, setNewBikeKm] = useState("90");
  const [newRunKm, setNewRunKm] = useState("21.1");

  const planList = useQuery(orpc.triplan.listPlans.queryOptions());
  const plan = useQuery({
    ...orpc.triplan.getPlan.queryOptions({
      input: { planId: selectedPlanId! },
    }),
    enabled: selectedPlanId !== null,
  });
  const presets = useQuery(orpc.triplan.getRacePresets.queryOptions());

  const planData = plan.data as PlanData | undefined;

  useEffect(() => {
    if (planList.data?.length && selectedPlanId === null) {
      setSelectedPlanId(planList.data[0].id);
    }
  }, [planList.data, selectedPlanId]);

  useEffect(() => {
    if (planData?.weeks?.length) {
      setCurrentWeek(autoDetectWeek(planData.planStart, planData.weeks.length));
    }
  }, [planData?.id]);

  const savePlanMutation = useMutation(
    orpc.triplan.savePlan.mutationOptions({
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: ["triplan", "getPlan"] });
      },
    }),
  );

  const handleDragSwap = useCallback(
    (fromDay: number, toDay: number) => {
      if (!planData?.weeks?.[currentWeek] || fromDay === toDay) return;
      const weeks = planData.weeks.map((w) =>
        w.map((s) => ({ ...s, steps: [...s.steps] })),
      );
      const tmp = weeks[currentWeek][toDay];
      weeks[currentWeek][toDay] = weeks[currentWeek][fromDay];
      weeks[currentWeek][fromDay] = tmp;
      savePlanMutation.mutate({
        planId: planData.id,
        planStart: planData.planStart,
        raceDate: planData.raceDate,
        athleteId: planData.athleteId,
        weeks,
        feedbackLog: planData.feedbackLog,
      });
    },
    [planData, currentWeek, savePlanMutation],
  );

  const totalWeeks = planData?.weeks?.length ?? 0;
  const weekStart = useMemo(() => {
    if (!planData?.planStart) return new Date();
    const d = new Date(planData.planStart + "T00:00:00");
    d.setDate(d.getDate() + currentWeek * 7);
    return d;
  }, [planData?.planStart, currentWeek]);

  const phase = getPhase(currentWeek, totalWeeks);
  const weekSessions = planData?.weeks?.[currentWeek] ?? [];

  const summary = useMemo(() => {
    const counts = { swim: 0, bike: 0, run: 0, strength: 0, brick: 0 };
    let sessions = 0;
    for (const s of weekSessions) {
      if (s.type !== "rest" && s.type !== "race") sessions++;
      if (s.type in counts) counts[s.type as keyof typeof counts]++;
    }
    return { counts, sessions };
  }, [weekSessions]);

  const createPlanMutation = useMutation(
    orpc.triplan.createPlan.mutationOptions({
      onSuccess: (data) => {
        qc.invalidateQueries({ queryKey: ["triplan", "listPlans"] });
        setSelectedPlanId(data.id);
        setNewPlanOpen(false);
        toast.success(
          "New plan created — use the Replan assistant to generate sessions",
        );
      },
    }),
  );

  const deletePlanMutation = useMutation(
    orpc.triplan.deletePlan.mutationOptions({
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: ["triplan", "listPlans"] });
        setSelectedPlanId(null);
        toast.success("Plan deleted");
      },
    }),
  );

  const activitiesMutation = useMutation(
    orpc.triplan.getActivities.mutationOptions({
      onSuccess: (data) => {
        setRecentActivities(data as unknown as Record<string, unknown>[]);

        toast.success(`Loaded ${data.length} activities`);
      },
    }),
  );

  const exportPromptMutation = useMutation(
    orpc.triplan.exportPrompt.mutationOptions({
      onSuccess: (data) => {
        setPromptText(data.prompt);
        toast.success("Prompt generated — copy it and paste into ChatGPT");
      },
    }),
  );

  const importPlanMutation = useMutation(
    orpc.triplan.importPlan.mutationOptions({
      onSuccess: (data) => {
        qc.invalidateQueries({ queryKey: ["triplan", "getPlan"] });
        setImportText("");
        setFeedbackText("");
        setPromptText("");

        toast.success(`Plan updated — ${data.weeksUpdated} weeks imported`);
      },
    }),
  );

  const syncWeekMutation = useMutation(
    orpc.triplan.syncWeek.mutationOptions({
      onSuccess: (data) => {
        toast.success(
          `Week synced — ${data.created} workouts pushed to intervals.icu`,
        );
      },
    }),
  );

  const handleRaceTypeChange = (type: string | null) => {
    if (!type) return;
    setNewRaceType(type);
    const p = presets.data?.[type as keyof typeof presets.data];
    if (p) {
      setNewSwimKm(String(p.swim));
      setNewBikeKm(String(p.bike));
      setNewRunKm(String(p.run));
    }
    if (newRaceDate && p) {
      const rd = new Date(newRaceDate);
      const sd = new Date(rd);
      sd.setDate(sd.getDate() - p.weeks * 7);
      setNewPlanStart(sd.toISOString().slice(0, 10));
    }
  };

  const handleRaceDateChange = (date: string) => {
    setNewRaceDate(date);
    const p =
      presets.data?.[newRaceType as keyof typeof presets.data];
    const weeks = p ? p.weeks : 12;
    if (date) {
      const rd = new Date(date);
      const sd = new Date(rd);
      sd.setDate(sd.getDate() - weeks * 7);
      setNewPlanStart(sd.toISOString().slice(0, 10));
    }
  };

  const handleCreatePlan = () => {
    if (!newRaceName || !newRaceDate || !newPlanStart) {
      toast.error("Fill in all required fields");
      return;
    }
    createPlanMutation.mutate({
      raceName: newRaceName,
      raceType: newRaceType,
      raceDate: newRaceDate,
      planStart: newPlanStart,
      swimKm: parseFloat(newSwimKm) || 0,
      bikeKm: parseFloat(newBikeKm) || 0,
      runKm: parseFloat(newRunKm) || 0,
    });
  };

  const handleExport = () => {
    if (!selectedPlanId) {
      toast.error("Select or create a plan first");
      return;
    }
    exportPromptMutation.mutate({
      planId: selectedPlanId,
      fromWeek: currentWeek,
      feedback: feedbackText || undefined,
      recentActivities:
        recentActivities.length > 0
          ? (recentActivities as unknown as {
              date: string;
              name: string;
              type: string;
              durationMin: number;
              distanceKm: number;
              trainingLoad?: unknown;
              rpe?: unknown;
            }[])
          : undefined,
    });
  };

  const handleImport = () => {
    if (!importText.trim()) {
      toast.error("Paste the JSON response first");
      return;
    }
    let parsed: SessionData[][];
    try {
      let cleaned = importText.trim();
      if (cleaned.startsWith("```")) {
        cleaned = cleaned.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
      }
      parsed = JSON.parse(cleaned);
    } catch {
      toast.error("Invalid JSON — make sure you paste only the JSON array");
      return;
    }
    if (!Array.isArray(parsed) || !Array.isArray(parsed[0])) {
      toast.error("Expected an array of weeks (array of arrays)");
      return;
    }
    const remaining = totalWeeks > 0 ? totalWeeks - currentWeek : parsed.length;
    if (totalWeeks > 0 && parsed.length !== remaining) {
      toast.error(`Expected ${remaining} weeks but got ${parsed.length}`);
      return;
    }
    for (const w of parsed) {
      if (w.length !== 7) {
        toast.error(
          `Each week must have exactly 7 sessions — one has ${w.length}`,
        );
        return;
      }
      for (const s of w) {
        if (!s.type || !s.name || !s.duration || !Array.isArray(s.steps)) {
          toast.error("Each session needs: type, name, duration, steps");
          return;
        }
      }
    }
    importPlanMutation.mutate({
      planId: selectedPlanId!,
      fromWeek: currentWeek,
      feedback: feedbackText || undefined,
      newWeeks: parsed,
    });
  };

  if (plan.isLoading && !planData) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-[1100px] mx-auto px-4 py-5 pb-12">


      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
  <div className="flex items-center gap-2">
    <Select
      value={selectedPlanId?.toString() ?? ""}
      onValueChange={(v) => setSelectedPlanId(Number(v))}
    >
      <SelectTrigger className="w-[260px] h-8 text-xs border shadow-sm rounded-lg">
        <SelectValue placeholder="Select a plan" />
      </SelectTrigger>
      <SelectContent>
        {planList.data?.map((p) => (
          <SelectItem key={p.id} value={p.id.toString()}>
            {p.raceName} ({p.raceDate})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>

    <Dialog open={newPlanOpen} onOpenChange={setNewPlanOpen}>
      <DialogTrigger>
        <Button size="sm" variant="outline" className="text-xs">
          <PlusIcon className="h-3 w-3 mr-1" />
          New plan
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create new training plan</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 pt-2">
          <div className="space-y-1">
            <Label>Race name</Label>
            <Input
              className="border shadow-sm rounded-lg"
              value={newRaceName}
              onChange={(e) => setNewRaceName(e.target.value)}
              placeholder="e.g. Ironman Nice 2027"
            />
          </div>
          <div className="space-y-1">
            <Label>Race type</Label>
            <Select value={newRaceType} onValueChange={handleRaceTypeChange}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sprint">Sprint</SelectItem>
                <SelectItem value="olympic">Olympic</SelectItem>
                <SelectItem value="70.3">70.3 (Half-Ironman)</SelectItem>
                <SelectItem value="ironman">Ironman</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Race date</Label>
              <Input
                className="border shadow-sm rounded-lg"
                type="date"
                value={newRaceDate}
                onChange={(e) => handleRaceDateChange(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Plan start</Label>
              <Input
                className="border shadow-sm rounded-lg"
                type="date"
                value={newPlanStart}
                onChange={(e) => setNewPlanStart(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>Swim (km)</Label>
              <Input
                className="border shadow-sm rounded-lg"
                type="number"
                step="0.1"
                value={newSwimKm}
                onChange={(e) => setNewSwimKm(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Bike (km)</Label>
              <Input
                className="border shadow-sm rounded-lg"
                type="number"
                step="1"
                value={newBikeKm}
                onChange={(e) => setNewBikeKm(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Run (km)</Label>
              <Input
                className="border shadow-sm rounded-lg"
                type="number"
                step="0.1"
                value={newRunKm}
                onChange={(e) => setNewRunKm(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setNewPlanOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreatePlan}
              disabled={createPlanMutation.isPending}
            >
              {createPlanMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              )}
              Create plan
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    {selectedPlanId && (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>
            <Button
              size="sm"
              variant="destructive"
              className="text-xs h-8 w-8 p-0"
              onClick={() => {
                if (
                  confirm(
                    `Delete "${planData?.raceName}"? This cannot be undone.`,
                  )
                )
                  deletePlanMutation.mutate({ planId: selectedPlanId });
              }}
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Delete plan</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )}
  </div>
</div>


      {!planData && (
        <div className="text-center py-16 text-muted-foreground">
          No plan selected. Create one to get started.
        </div>
      )}

      {planData && totalWeeks === 0 && (
        <Card className="text-center py-8 px-4">
          <div className="font-medium mb-2">No sessions yet</div>
          <div className="text-sm text-muted-foreground mb-4">
            Use the Replan assistant below to generate your training plan from
            scratch. Click "Generate prompt", paste it into ChatGPT, then paste
            the response back.
          </div>
          <Button
            className="bg-emerald-600 hover:bg-emerald-700"

          >
            Generate initial plan prompt
          </Button>
        </Card>
      )}

      {planData && totalWeeks > 0 && (
        <>
          <div className="bg-card border rounded-xl p-3 px-4 mb-4 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="w-8 h-8 p-0"
                onClick={() =>
                  setCurrentWeek(Math.max(0, currentWeek - 1))
                }
                disabled={currentWeek === 0}
              >
                ‹
              </Button>
              <span className="text-sm font-medium min-w-[180px] text-center">
                Week {currentWeek + 1} of {totalWeeks}
              </span>
              <Button
                size="sm"
                variant="outline"
                className="w-8 h-8 p-0"
                onClick={() =>
                  setCurrentWeek(Math.min(totalWeeks - 1, currentWeek + 1))
                }
                disabled={currentWeek === totalWeeks - 1}
              >
                ›
              </Button>
            </div>
            <span
              className={`text-xs px-3 py-0.5 rounded-full font-medium phase-${phase}`}
            >
              {PHASE_LABELS[phase]}
            </span>
            <span className="text-xs text-muted-foreground">
              {fmt(weekStart)} –{" "}
              {fmt(new Date(weekStart.getTime() + 6 * 86400000))}
            </span>
            <Button
              size="sm"
              variant="outline"
              className="text-xs"
              onClick={() => {
                if (selectedPlanId)
                  syncWeekMutation.mutate({
                    planId: selectedPlanId,
                    weekIndex: currentWeek,
                  });
              }}
              disabled={syncWeekMutation.isPending}
            >
              <RotateCwIcon className="h-3 w-3 mr-1" />
              Sync this week
            </Button>
          </div>

          <div className="grid grid-cols-5 gap-2 mb-4">
            {(
              [
                ["swim", summary.counts.swim, "swim"],
                ["bike", summary.counts.bike + summary.counts.brick, "bike+brick"],
                ["run", summary.counts.run + summary.counts.brick, "run+brick"],
                ["strength", summary.counts.strength, "strength"],
                ["total", summary.sessions, "sessions"],
              ] as const
            ).map(([key, val, label]) => (
              <div
                key={key}
                className="bg-card border rounded-lg p-2 text-center"
              >
                <div className="text-xl font-medium">{val}</div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
                  {label}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 mb-3">
            {(["swim", "bike", "run", "strength", "brick"] as const).map(
              (type) => (
                <div key={type} className="flex items-center gap-1 text-xs text-muted-foreground">
                  <div
                    className={`w-2.5 h-2.5 rounded-sm ${SESSION_COLORS[type]?.split(" ")[0]?.replace("bg-[", "").replace("]", "")}`}
                    style={{
                      backgroundColor:
                        type === "swim"
                          ? "#B5D4F4"
                          : type === "bike"
                            ? "#FAC775"
                            : type === "run"
                              ? "#9FE1CB"
                              : type === "strength"
                                ? "#CECBF6"
                                : "#FAC775",
                    }}
                  />
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </div>
              ),
            )}
          </div>

          <div className="grid grid-cols-7 gap-1.5 mb-4">
            {DAYS.map((day, di) => {
              const d = new Date(weekStart);
              d.setDate(d.getDate() + di);
              const session = weekSessions[di];
              const isToday =
                d.toDateString() === new Date().toDateString();
              const isDragOver = dragDay !== null && dragDay !== di;

              return (
                <div
                  key={di}
                  className={`bg-card border rounded-lg flex flex-col ${
                    isToday ? "border-emerald-500" : ""
                  }`}
                >
                  <div className="px-2 pt-2 pb-1 border-b flex justify-between items-center">
                    <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                      {day}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {fmt(d)}
                    </span>
                  </div>
                  <div
                    className={`flex-1 p-1.5 flex flex-col gap-1.5 min-h-[120px] transition-colors rounded-b-lg ${
                      isDragOver ? "bg-muted" : ""
                    }`}
                    onDragOver={(e) => {
                      e.preventDefault();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragDay !== null) {
                        handleDragSwap(dragDay, di);
                        setDragDay(null);
                      }
                    }}
                  >
                    {session && (
                      <div
                        draggable
                        onDragStart={() => setDragDay(di)}
                        onDragEnd={() => setDragDay(null)}
                        onClick={() => setDetailSession(session)}
                        className={`rounded-md p-2 cursor-grab border active:cursor-grabbing active:opacity-60 text-xs ${
                          SESSION_COLORS[session.type] || SESSION_COLORS.off
                        }`}
                      >
                        <div className="font-semibold leading-tight flex items-center gap-1.5">
                          {session.type === "swim" && (
                            <WavesIcon className="h-3 w-3" />
                          )}
                          {session.type === "bike" && (
                            <BikeIcon className="h-3 w-3" />
                          )}
                          {session.type === "run" && (
                            <FootprintsIcon className="h-3 w-3" />
                          )}
                          {session.type === "strength" && (
                            <DumbbellIcon className="h-3 w-3" />
                          )}
                          {session.type === "brick" && (
                            <ZapIcon className="h-3 w-3" />
                          )}
                          {session.type === "rest" && (
                            <BedIcon className="h-3 w-3" />
                          )}
                          {session.type === "race" && (
                            <TrophyIcon className="h-3 w-3" />
                          )}
                          {session.name}
                        </div>
                        <div className="opacity-75 mt-0.5">
                          {session.duration}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {detailSession && (
            <Card className="mb-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium">
                  {detailSession.name} · {detailSession.duration}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 w-6 p-0"
                  onClick={() => setDetailSession(null)}
                >
                  ✕
                </Button>
              </div>
              <div className="space-y-1">
                {(detailSession.steps || []).map((step, i) => (
                  <div
                    key={i}
                    className="flex gap-2 p-1.5 px-2 bg-muted rounded-md text-xs"
                  >
                    <span className="text-muted-foreground min-w-[14px]">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {planData && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-8">
          <div className="md:col-span-2">
            <h2 className="text-lg font-semibold mb-3">Replan Assistant</h2>
            <Card className="p-4 shadow-sm rounded-lg">
              <div className="text-sm font-medium mb-2">
                Step 1: Write your feedback
              </div>
              <div className="flex gap-2">
                <textarea
                  className="flex-1 min-h-[72px] text-sm p-2 rounded-lg border bg-background resize-y leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder="e.g. I've been struggling with the bike sessions — legs feel heavy..."
                />
                <div className="flex flex-col gap-1.5">
                  <Button
                    className="bg-emerald-600 hover:bg-emerald-700 text-xs"
                    onClick={handleExport}
                    disabled={exportPromptMutation.isPending}
                  >
                    {exportPromptMutation.isPending ? (
                      <Loader2 className="h-3 w-3 animate-spin mr-1" />
                    ) : (
                      <ClipboardIcon className="h-3 w-3 mr-1" />
                    )}
                    Generate prompt
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs"
                    onClick={() => setFeedbackText("")}
                  >
                    Clear
                  </Button>
                </div>
              </div>
              <div className="text-xs text-muted-foreground mt-2">
                This generates a ready-to-paste prompt for ChatGPT, including
                weeks{" "}
                {totalWeeks > 0
                  ? `${currentWeek + 1}–${totalWeeks}`
                  : "all (new plan)"}{" "}
                of your plan + feedback + activities.
              </div>

              {promptText && (
                <div className="mt-4">
                  <div className="text-sm font-medium mb-2">
                    Step 2: Copy the prompt and paste it into ChatGPT
                  </div>
                  <div className="relative">
                    <textarea
                      readOnly
                      className="w-full min-h-[200px] font-mono text-xs p-2 rounded-lg border bg-muted resize-y leading-relaxed"
                      value={promptText}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      className="absolute top-1.5 right-1.5 text-xs"
                      onClick={() => {
                        navigator.clipboard.writeText(promptText);
                        toast.success("Copied to clipboard");
                      }}
                    >
                      <ClipboardIcon className="h-3 w-3 mr-1" />
                      Copy
                    </Button>
                  </div>
                </div>
              )}

              <div className="mt-4">
                <div className="text-sm font-medium mb-2">
                  Step 3: Paste the LLM response (JSON only)
                </div>
                <div className="relative">
                  <textarea
                    className="w-full min-h-[200px] font-mono text-xs p-2 rounded-lg border bg-background resize-y leading-relaxed"
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder={`Paste the JSON array of weeks here.\n[\n  [\n    {"type":"swim","name":"...","duration":"...","steps":["..."]},\n    ...7 sessions per week...\n  ],\n  ...remaining weeks...\n]`}
                  />
                  {importText && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="absolute top-1.5 right-1.5 text-xs"
                      onClick={() => setImportText("")}
                    >
                      ✕ Clear
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <Button
                    className="bg-emerald-600 hover:bg-emerald-700 text-xs"
                    onClick={handleImport}
                    disabled={importPlanMutation.isPending}
                  >
                    {importPlanMutation.isPending ? (
                      <Loader2 className="h-3 w-3 animate-spin mr-1" />
                    ) : (
                      "✓"
                    )}
                    Import new plan from week {currentWeek + 1}
                  </Button>
                </div>
              </div>
            </Card>
          </div>

          <div>
            <h2 className="text-lg font-semibold mb-3">
              Recent Activities
            </h2>
            <Card className="p-4 shadow-sm rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium">
                  From intervals.icu
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs"
                  onClick={() => activitiesMutation.mutate({ weeks: 4 })}
                  disabled={activitiesMutation.isPending}
                >
                  <ArrowDownUp className="h-3 w-3 mr-1" />
                  Refresh
                </Button>
              </div>
              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {recentActivities.length === 0 ? (
                  <div className="text-muted-foreground text-xs py-2">
                    No activities loaded yet.
                  </div>
                ) : (
                  recentActivities.map((a, i) => {
                    const type = String(a.type || "");
                    return (
                      <div
                        key={i}
                        className="flex items-center gap-3 px-2 py-1.5 rounded-lg bg-muted text-xs"
                      >
                        <div className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-200 dark:bg-gray-700">
                          {type === "Run" && (
                            <FootprintsIcon className="h-4 w-4 text-green-600" />
                          )}
                          {type === "Swim" && (
                            <WavesIcon className="h-4 w-4 text-blue-600" />
                          )}
                          {(type === "Ride" || type === "VirtualRide") && (
                            <BikeIcon className="h-4 w-4 text-yellow-600" />
                          )}
                          {type === "WeightTraining" && (
                            <DumbbellIcon className="h-4 w-4 text-purple-600" />
                          )}
                        </div>
                        <div className="flex-1">
                          <div
                            className="font-medium truncate"
                            title={String(a.name || "")}
                          >
                            {String(a.name || "")}
                          </div>
                          <div className="text-muted-foreground text-[11px]">
                            {String(a.date || "")} ·{" "}
                            {Number(a.distanceKm) > 0
                              ? `${a.distanceKm} km`
                              : `${a.durationMin} min`}
                          </div>
                        </div>
                        <div
                          className="text-right font-mono text-[11px]"
                          style={{
                            color:
                              Number(a.trainingLoad) > 80
                                ? "var(--color-race-t)"
                                : Number(a.trainingLoad) > 50
                                ? "#BA7517"
                                : "#1D9E75",
                          }}
                        >
                          {a.trainingLoad
                            ? `TSS ${Math.round(Number(a.trainingLoad))}`
                            : ""}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>

            <h2 className="text-lg font-semibold mb-3 mt-8">
              Feedback History
            </h2>
            <Card className="p-4 shadow-sm rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium">Log</span>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs"
                  onClick={() => {
                    if (!planData || !selectedPlanId) return;
                    savePlanMutation.mutate({
                      planId: selectedPlanId,
                      planStart: planData.planStart,
                      raceDate: planData.raceDate,
                      athleteId: planData.athleteId,
                      weeks: planData.weeks,
                      feedbackLog: [],
                    });
                  }}
                >
                  <Trash2 className="h-3 w-3 mr-1" />
                  Clear log
                </Button>
              </div>
              <div className="space-y-1.5 max-h-[240px] overflow-y-auto">
                {(!planData?.feedbackLog ||
                  planData.feedbackLog.length === 0) ? (
                  <div className="text-muted-foreground text-xs py-2">
                    No feedback recorded yet.
                  </div>
                ) : (
                  [...planData.feedbackLog].reverse().map((item, i) => (
                    <div
                      key={i}
                      className="px-2 py-1.5 bg-muted rounded-lg text-xs border-l-2 border-emerald-500"
                    >
                      <div className="text-[10px] text-muted-foreground mb-0.5">
                        Week {item.week + 1} · {item.date}
                      </div>
                      <div>{item.feedback}</div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

