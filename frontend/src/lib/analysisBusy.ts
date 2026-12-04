/** Thrown when an analysis run is requested while another is still going in this tab. */
export class AnalysisBusyError extends Error {
  constructor() {
    super("Analysis is already running");
    this.name = "AnalysisBusyError";
  }
}

export function isAnalysisBusyError(err: unknown): boolean {
  return err instanceof Error && err.name === "AnalysisBusyError";
}
