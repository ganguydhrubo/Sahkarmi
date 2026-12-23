import { localFilePath } from "../shared/local-file";
import { REACHES_OUT } from "../shared/ready-jobs";
import type { PermissionRequest } from "./permission-policy";

/**
 * C1b: while a ready job runs on sample data, nothing is sent, posted or paid, whatever the
 * owner's permission settings say. Files in the coworker's folders are all it needs.
 */
export const PRACTICE_REFUSAL =
  "This is a practice run on sample data, so nothing outside the file is used. Finish with the file you have.";

export function allowedInPractice(
  request: Pick<PermissionRequest, "category" | "action">,
): boolean {
  if (request.category === "shell") return !REACHES_OUT.test(request.action);
  return ["file_read", "file_create", "file_modify"].includes(request.category);
}

/** Sahkarmi's own tools in a practice run: the plan, and showing the finished file. */
export function practiceTool(params: {
  namespace: string | null;
  tool: string;
  arguments: unknown;
}): boolean {
  if (params.namespace === "sahkarmi") return params.tool === "update_plan";
  const args = (params.arguments ?? {}) as { show?: unknown; url?: unknown };
  return (
    params.namespace === "sahkarmi_browser" &&
    params.tool === "open" &&
    args.show === true &&
    typeof args.url === "string" &&
    localFilePath(args.url) !== null
  );
}
