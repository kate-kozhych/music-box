import { useEffect } from "react";

export const APP_NAME = "musicbox";

export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title === "" ? APP_NAME : `${title} · ${APP_NAME}`;
  }, [title]);
}
