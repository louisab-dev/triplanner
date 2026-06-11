import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@triplanner/ui/components/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@triplanner/ui/components/card";
import { Input } from "@triplanner/ui/components/input";
import { Label } from "@triplanner/ui/components/label";
import { Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/_auth/settings/integrations")({
  component: IntegrationsPage,
});

function IntegrationsPage() {
  const qc = useQueryClient();
  const [apiKey, setApiKey] = useState("");
  const [athleteId, setAthleteId] = useState("");

  const integration = useQuery(orpc.triplan.getIntegration.queryOptions());

  const saveMutation = useMutation(
    orpc.triplan.saveIntegration.mutationOptions({
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: ["triplan", "getIntegration"] });
        toast.success("intervals.icu credentials saved");
      },
    }),
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate({ icuApiKey: apiKey, icuAthleteId: athleteId });
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-medium">Integrations</h1>
      <Card>
        <CardHeader>
          <CardTitle>intervals.icu</CardTitle>
        </CardHeader>
        <CardContent>
          {integration.data?.hasCredentials && (
            <p className="text-sm text-muted-foreground mb-4">
              Credentials configured. Re-enter to update.
            </p>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="apiKey">API Key</Label>
              <Input
                id="apiKey"
                type="password"
                placeholder="Your intervals.icu API key"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="athleteId">Athlete ID</Label>
              <Input
                id="athleteId"
                placeholder="e.g. i590303"
                value={athleteId}
                onChange={(e) => setAthleteId(e.target.value)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Find your API key at{" "}
              <a
                href="https://intervals.icu/settings"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                intervals.icu/settings
              </a>
              . Athlete ID is in your profile URL.
            </p>
            <Button
              type="submit"
              disabled={saveMutation.isPending || !apiKey || !athleteId}
            >
              {saveMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              )}
              Save credentials
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
