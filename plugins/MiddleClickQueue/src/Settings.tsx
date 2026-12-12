import { ReactiveStore } from "@luna/core";
import { LunaSettings, LunaSwitchSetting } from "@luna/ui";
import React from "react";

export const storage = await ReactiveStore.getPluginStorage(
  "MiddleClickQueue",
  {
    /** Show a notification when TIDAL doesn't show its own */
    notify: true,
  },
);

export const Settings = () => {
  const [notify, setNotify] = React.useState(storage.notify);
  return (
    <LunaSettings>
      <LunaSwitchSetting
        title="Notification"
        desc="Show “Added to queue” when TIDAL doesn't show its own notification"
        checked={notify}
        onChange={(_: React.ChangeEvent<HTMLInputElement>, checked?: boolean) =>
          setNotify((storage.notify = checked ?? false))
        }
      />
    </LunaSettings>
  );
};
