import { useCallback, useState } from "react";
import { useExport } from "@/features/export/application/useExport";
import type { ExportFormat } from "@/features/export/domain/types";
import { adminApi, triggerDownloadBlob } from "@/core/services";
import type { Order } from "../domain/order";

export type PrintFileState = "idle" | "rendering" | "done" | "error";
export type PrintFileKind = ExportFormat | "web";

const LABELS: Record<PrintFileKind, string> = {
  png: "PNG · 300 DPI",
  pdf: "PDF · print size",
  svg: "SVG · layered vector",
  web: "PNG · web / Instagram",
};

/**
 * Renders print files with the export pipeline and downloads them to the
 * owner's computer. Nothing is stored online. For an order item, the order
 * notes that the file was downloaded; in the free editor (no order) nothing
 * is logged.
 */
export function usePrintFiles(orderNumber?: string, itemId?: string) {
  const { createPosterFile } = useExport();
  const [status, setStatus] = useState<Partial<Record<PrintFileKind, PrintFileState>>>({});
  const [error, setError] = useState("");
  const [order, setOrder] = useState<Order | null>(null);

  const generate = useCallback(
    async (kind: PrintFileKind) => {
      setError("");
      setStatus((prev) => ({ ...prev, [kind]: "rendering" }));
      const format: ExportFormat = kind === "web" ? "png" : kind;
      try {
        const { blob, filename } = await createPosterFile(format, { profile: kind === "web" ? "screen" : "print" });
        if (!orderNumber || !itemId) {
          const base = filename.replace(/\.[a-z]+$/i, "");
          await triggerDownloadBlob(blob, `${base}-${kind === "web" ? "web" : "print"}.${format}`);
          setStatus((prev) => ({ ...prev, [kind]: "done" }));
          return;
        }
        const fileName = `poster-${itemId.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8)}-print.${format}`;
        // Download only: the file goes to this computer, nothing is stored online.
        await triggerDownloadBlob(blob, `${orderNumber}-${fileName}`);
        setStatus((prev) => ({ ...prev, [kind]: "done" }));
        try {
          const { order: updated } = await adminApi.logPrintDownload(orderNumber, {
            itemId,
            name: fileName,
            contentType: blob.type || "application/octet-stream",
            size: blob.size,
            label: LABELS[kind],
          });
          setOrder(updated);
        } catch {
          // The file is downloaded; only the note in the order failed.
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not create the print file.");
        setStatus((prev) => ({ ...prev, [kind]: "error" }));
      }
    },
    [createPosterFile, itemId, orderNumber],
  );

  return { generate, status, error, order, labels: LABELS };
}
