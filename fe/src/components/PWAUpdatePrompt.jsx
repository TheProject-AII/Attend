import React from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { Alert, Button, Snackbar } from "@mui/material";

function isIOSPWA() {
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);

  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone === true;

  return isIOS && isStandalone;
}

export default function PWAUpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  const showPrompt = isIOSPWA() && needRefresh;

  return (
    <Snackbar
      open={showPrompt}
      anchorOrigin={{
        vertical: "bottom",
        horizontal: "center",
      }}
    >
      <Alert
        severity="info"
        variant="filled"
        action={
          <Button
            color="inherit"
            size="small"
            onClick={() => updateServiceWorker(true)}
          >
            UPDATE
          </Button>
        }
      >
        Versi baru PRIDE tersedia. Silakan update.
      </Alert>
    </Snackbar>
  );
}
