import { describe, it, expect } from "vitest";
import { z } from "zod";

// --- Submission schema validation tests ---

const submissionSchema = z
  .object({
    taskId: z.string().trim().min(1, "Task ID is required").max(191),
    note: z.string().trim().max(1000, "Note must be 1000 characters or fewer").optional(),
    proofUrl: z
      .string()
      .trim()
      .url("Enter a valid proof URL")
      .refine((value) => {
        try {
          const url = new URL(value);
          return url.protocol === "http:" || url.protocol === "https:";
        } catch {
          return false;
        }
      }, "Proof URL must use HTTP or HTTPS")
      .optional(),
  })
  .refine(
    (data) => Boolean(data.note) || Boolean(data.proofUrl),
    { message: "Provide a note or a proof URL" }
  );

describe("Task submission schema validation", () => {
  it("accepts a valid submission with note only", () => {
    const result = submissionSchema.safeParse({ taskId: "task_1", note: "Completed the task" });
    expect(result.success).toBe(true);
  });

  it("accepts a valid submission with proof URL only", () => {
    const result = submissionSchema.safeParse({
      taskId: "task_1",
      proofUrl: "https://example.com/proof.jpg",
    });
    expect(result.success).toBe(true);
  });

  it("accepts a valid submission with both note and proof URL", () => {
    const result = submissionSchema.safeParse({
      taskId: "task_1",
      note: "Completed the task",
      proofUrl: "https://example.com/proof.pdf",
    });
    expect(result.success).toBe(true);
  });

  it("rejects submission with neither note nor proof URL", () => {
    const result = submissionSchema.safeParse({ taskId: "task_1" });
    expect(result.success).toBe(false);
    if (!result.success) {
      const flat = result.error.flatten();
      expect(flat.formErrors).toContain("Provide a note or a proof URL");
    }
  });

  it("rejects empty taskId", () => {
    const result = submissionSchema.safeParse({ taskId: "", note: "test" });
    expect(result.success).toBe(false);
  });

  it("rejects proof URL without http/https protocol", () => {
    const result = submissionSchema.safeParse({
      taskId: "task_1",
      proofUrl: "ftp://example.com/file",
    });
    expect(result.success).toBe(false);
  });

  it("rejects note longer than 1000 characters", () => {
    const result = submissionSchema.safeParse({
      taskId: "task_1",
      note: "a".repeat(1001),
    });
    expect(result.success).toBe(false);
  });

  it("trims whitespace from taskId", () => {
    const result = submissionSchema.safeParse({ taskId: "  task_1  ", note: "test" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.taskId).toBe("task_1");
    }
  });
});