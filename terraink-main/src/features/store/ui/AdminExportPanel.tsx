import { LuArrowLeft, LuCheck, LuDownload, LuLoader } from "react-icons/lu";
import { Link } from "@/core/router/router";
import { usePrintFiles, type PrintFileKind } from "../application/usePrintFiles";
import { describeProduct } from "../domain/catalog";
import { useStore, type AdminTask } from "./StoreContext";
import { usePosterContext } from "@/features/poster/ui/PosterContext";
import { isSkyPoster } from "@/features/sky/application/skyOptions";

const FORMATS: PrintFileKind[] = ["png", "pdf", "svg"];

/** Shown in the studio instead of the buy box while producing an order's print files. */
export default function AdminExportPanel({ task, isMobile }: { task: AdminTask; isMobile: boolean }) {
  const { product } = useStore();
  const { generate, status, error, labels } = usePrintFiles(task.orderNumber, task.itemId);
  const busy = Object.values(status).some((value) => value === "rendering");
  const { state } = usePosterContext();
  const printFormats = isSkyPoster(state.form) ? FORMATS.filter((format) => format !== "svg") : FORMATS;
  // The free editor also offers a light PNG at screen size, for Instagram and the site.
  const formats: PrintFileKind[] = task.free ? [...printFormats, "web"] : printFormats;

  return (
    <aside className={`studio-buy studio-buy--admin${isMobile ? " is-mobile" : ""}`} aria-label="Print files">
      <p className="store-eyebrow">{task.free ? "Admin · free editor" : "Admin · print files"}</p>
      <h2 className="studio-buy__title">{task.free ? "Map editor" : task.orderNumber}</h2>
      <p className="studio-buy__subtitle">{describeProduct(product)}</p>
      <p className="studio-buy__note">
        {task.free
          ? "Design any poster, pick its size in the Size step, then download it. Files go to this computer only; no order is created."
          : "The customer's exact design is loaded. Don't change it — each button renders the file at print size and downloads it to this computer. Nothing is stored online."}
      </p>
      <div className="admin-export__buttons">
        {formats.map((format) => {
          const state = status[format] ?? "idle";
          return (
            <button
              key={format}
              type="button"
              className={`store-btn ${format === "png" ? "store-btn--primary" : "store-btn--outline"} store-btn--block`}
              disabled={busy}
              onClick={() => void generate(format)}
            >
              {state === "rendering" ? (
                <LuLoader className="store-spin" aria-hidden="true" />
              ) : state === "done" ? (
                <LuCheck aria-hidden="true" />
              ) : (
                <LuDownload aria-hidden="true" />
              )}
              {state === "rendering" ? "Rendering…" : labels[format]}
            </button>
          );
        })}
      </div>
      {error ? <p className="store-error" role="alert">{error}</p> : null}
      <Link
        to={task.free ? "/admin" : `/admin/orders/${task.orderNumber}`}
        className="store-btn store-btn--ghost store-btn--block store-btn--sm"
      >
        <LuArrowLeft aria-hidden="true" /> {task.free ? "Back to admin" : "Back to order"}
      </Link>
    </aside>
  );
}
