"use client";

import { useEffect } from "react";
import { removeSavedSpace } from "@/lib/storage/saved-spaces";

export function RemoveInvalidSavedSpace({ token }: { token: string }) {
  useEffect(() => {
    removeSavedSpace(token);
  }, [token]);

  return null;
}
