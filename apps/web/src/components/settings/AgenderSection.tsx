import { useGT } from "gt-react";
import { useState } from "react";

import { RelativeTime } from "../RelativeTime";
import { Button } from "../ui/button";
import { DraftInput } from "../ui/draft-input";
import { SecretInput } from "./SecretInput";
import { SettingsRow, SettingsSection } from "./settingsLayout";
import type { AgenderConnection } from "./useAgender";

/** Where closed threads are logged: the Agender server's address and its key. */
export function AgenderSection({ agender }: { readonly agender: AgenderConnection }) {
  const gt = useGT();
  const [testing, setTesting] = useState(false);
  const { state, canEdit } = agender;
  return (
    <SettingsSection
      id="gordian-agender"
      title={gt`Agender`}
      description={gt`Closing a thread adds a completed entry to your agenda, from your first message to the end of the agent's last work, at least 30 minutes. Work that spans several days gets 30 minutes on its last day. Turn it on per project above.`}
    >
      <SettingsRow
        title={gt`Address`}
        description={gt`Where Agender runs, as seen from this server.`}
        control={
          <DraftInput
            className="w-full sm:w-72"
            value={state.url}
            disabled={!canEdit}
            onCommit={(url) => void agender.update({ url })}
            aria-label={gt`Agender address`}
          />
        }
      />
      <SettingsRow
        title={gt`Key`}
        description={gt`Create it in Agender under Definições → Gordian.`}
        control={
          <div className="flex w-full items-center gap-2 sm:w-72">
            <SecretInput
              className="min-w-0 flex-1"
              value=""
              configured={state.hasKey}
              disabled={!canEdit}
              onCommit={(key) => {
                if (key !== "") void agender.update({ key });
              }}
              aria-label={gt`Agender key`}
            />
            {state.hasKey ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={!canEdit}
                onClick={() => void agender.update({ key: "" })}
              >
                {gt`Remove`}
              </Button>
            ) : null}
          </div>
        }
      />
      <SettingsRow
        title={gt`Connection`}
        description={
          state.lastSentAt === null ? (
            gt`No entry sent yet.`
          ) : (
            <>
              {gt`Last entry sent:`} <RelativeTime timestamp={state.lastSentAt} />
            </>
          )
        }
        status={
          state.pending === 0
            ? undefined
            : state.lastError === null
              ? gt`Entries waiting to be sent: ${{ count: String(state.pending) }}`
              : gt`Entries waiting to be sent: ${{ count: String(state.pending) }}. ${{ error: state.lastError }}`
        }
        control={
          <Button
            size="sm"
            variant="outline"
            disabled={!canEdit || !state.hasKey || testing}
            onClick={() => {
              setTesting(true);
              void agender.test().finally(() => setTesting(false));
            }}
          >
            {testing ? gt`Testing…` : gt`Test connection`}
          </Button>
        }
      />
    </SettingsSection>
  );
}
