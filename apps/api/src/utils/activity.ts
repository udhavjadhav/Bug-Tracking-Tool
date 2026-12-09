import { Activity } from "../modules/issues/activity.model";

/** Best-effort activity logging: never let history writes break the main mutation. */
export async function logActivity(
  issueId: string,
  actorId: string,
  type: string,
  message: string,
  field?: string,
  oldValue?: string | null,
  newValue?: string | null,
): Promise<void> {
  try {
    await Activity.create({
      issueId,
      actorId,
      type,
      message,
      field,
      oldValue: oldValue ?? undefined,
      newValue: newValue ?? undefined,
    });
  } catch (err) {
    console.error("[activity] failed to log:", err);
  }
}
