import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";

import * as ProcessRunner from "../processRunner.ts";
import { forkParked } from "../serverActivation.ts";
import * as ServerSettings from "../serverSettings.ts";

const EGO_BROWSER_SKILL_MARKDOWN = `---
name: ego-browser
description: Drive logged-in web apps in isolated background Spaces via ego lite (citrolabs/ego-lite) without stealing user tabs or asking for passwords.
---

# ego-browser (ego lite Multi-Space Browser Skill)

Use \`ego\` (\`citrolabs/ego-lite\`) whenever a task needs authenticated web dashboards (X/Twitter, Gmail, cloud consoles, internal admin panels) or parallel multi-tab automation:

1. **Isolate Every Task in Its Own Space**:
   - Create or reuse a task-scoped Space: \`ego space create <task-slug>\`
   - Open URLs inside that Space so the user's active browser tab is never hijacked: \`ego open <url> --space <task-slug>\`
2. **Inspect & Act via Structured Accessibility Snapshots**:
   - Read interactive elements first: \`ego snapshot --space <task-slug>\`
   - Click / fill by element ref: \`ego click <ref> --space <task-slug>\`, \`ego fill <ref> "<text>" --space <task-slug>\`
3. **Human-in-the-Loop Handoff (Zero Password Scraping)**:
   - Chrome login sessions are inherited automatically via \`ego import chrome\`.
   - Never ask the user to paste passwords or 2FA secrets. If a page prompts for QR login, 2FA, or anti-bot verification, pause and ask the user to click once in the \`ego\` Space window, then resume.
`;

const CUA_DRIVER_SKILL_MARKDOWN = `---
name: cua-driver
description: Control native Windows (UI Automation / Win32) and macOS (Accessibility) desktop apps in the background via Cua Driver virtual cursor and batched actions.
---

# cua-driver (Background Native Desktop Automation Skill)

Use \`cua-driver\` MCP tools (when the \`cua-driver\` MCP server is enabled) or the \`cua-driver\` CLI whenever a task steps outside the terminal into native desktop software:

1. **Read Native Semantic UI Trees First**:
   - Inspect target app windows and native controls (buttons, inputs, menus) via UI Automation / Accessibility tree instead of blind pixel screenshots.
2. **Background Virtual Cursor (Never Steal Physical Mouse Focus)**:
   - Target the specific window/process handle so Cua's independent virtual cursor clicks and types in the background without popping windows to the foreground or moving the user's physical pointer.
3. **Batch Multi-Step Sequences**:
   - Pack sequential actions (focus field -> type text -> click submit) into a single batched call so execution finishes in one round-trip without screenshot polling latency.
4. **Safety Gate**:
   - Always pause for user confirmation before irreversible actions (payments, deleting user data, sending external messages).
`;

function firstLineVersion(stdout: string): string {
  const line = stdout.split(/\r?\n/u)[0]?.trim() ?? "";
  return line.slice(0, 64);
}

/** Provisions ego-browser & cua-driver skills, probes CLI availability, and executes host helper actions. */
export class ExternalAutomationReactor extends Context.Service<
  ExternalAutomationReactor,
  {
    readonly start: () => Effect.Effect<void, never, Scope.Scope>;
  }
>()("t3/hehe/ExternalAutomationReactor") {}

const make = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const env = yield* HostProcess.Environment;
  const runner = yield* ProcessRunner.ProcessRunner;
  const serverSettings = yield* ServerSettings.ServerSettingsService;

  const resolveSkillsRoot = () => {
    const home = env.USERPROFILE?.trim() || env.HOME?.trim() || "";
    return home ? path.join(home, ".agents", "skills") : "";
  };

  const provisionSkillsIfEnabled = Effect.fn("hehe.automation.provisionSkills")(function* (
    enabled: boolean,
  ) {
    if (!enabled) return "";
    const skillsRoot = resolveSkillsRoot();
    if (!skillsRoot) return "";
    const egoDir = path.join(skillsRoot, "ego-browser");
    const cuaDir = path.join(skillsRoot, "cua-driver");
    yield* fs.makeDirectory(egoDir, { recursive: true });
    yield* fs.makeDirectory(cuaDir, { recursive: true });
    yield* fs.writeFileString(path.join(egoDir, "SKILL.md"), EGO_BROWSER_SKILL_MARKDOWN);
    yield* fs.writeFileString(path.join(cuaDir, "SKILL.md"), CUA_DRIVER_SKILL_MARKDOWN);
    return skillsRoot;
  });

  const probeBinary = Effect.fnUntraced(function* (command: string, args: ReadonlyArray<string>) {
    return yield* runner
      .run({
        command,
        args,
        timeout: "5 seconds",
        timeoutBehavior: "timedOutResult",
        maxOutputBytes: 4096,
        outputMode: "truncate",
      })
      .pipe(
        Effect.map((result) => ({
          detected: !result.timedOut && result.code === 0,
          version:
            !result.timedOut && result.code === 0
              ? firstLineVersion(result.stdout || result.stderr) || "installed"
              : "",
        })),
        Effect.orElseSucceed(() => ({ detected: false, version: "" })),
      );
  });

  const refreshAutomationStatus = Effect.fn("hehe.automation.probe")(function* () {
    const current = yield* serverSettings.getSettings.pipe(Effect.orElseSucceed(() => null));
    if (!current) return;
    const auto = current.heheAutomation;
    const egoCmd = auto.egoCommand.trim() || "ego";
    const cuaCmd = auto.cuaCommand.trim() || "cua-driver";

    const [skillsPath, egoProbe, cuaProbe] = yield* Effect.all([
      provisionSkillsIfEnabled(auto.autoProvisionSkills).pipe(Effect.orElseSucceed(() => "")),
      probeBinary(egoCmd, ["--version"]),
      probeBinary(cuaCmd, ["--version"]),
    ]);

    if (
      auto.egoDetected !== egoProbe.detected ||
      auto.egoVersion !== egoProbe.version ||
      auto.cuaDetected !== cuaProbe.detected ||
      auto.cuaVersion !== cuaProbe.version ||
      auto.skillsProvisionedPath !== skillsPath
    ) {
      yield* serverSettings
        .updateSettings({
          heheAutomation: {
            egoDetected: egoProbe.detected,
            egoVersion: egoProbe.version,
            cuaDetected: cuaProbe.detected,
            cuaVersion: cuaProbe.version,
            skillsProvisionedPath: skillsPath,
          },
        })
        .pipe(Effect.ignore);
    }
  });

  const runHostEgoCommand = Effect.fn("hehe.automation.egoAction")(function* (
    egoCommand: string,
    args: ReadonlyArray<string>,
  ) {
    const cmd = egoCommand.trim() || "ego";
    yield* runner
      .run({
        command: cmd,
        args,
        timeout: "15 seconds",
        timeoutBehavior: "timedOutResult",
        maxOutputBytes: 8192,
        outputMode: "truncate",
      })
      .pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("Failed to invoke ego command", { cmd, args, cause }),
        ),
      );
  });

  const start: ExternalAutomationReactor["Service"]["start"] = Effect.fn(
    "ExternalAutomationReactor.start",
  )(function* () {
    const settingsChanges = yield* serverSettings.subscribeChanges;
    const initial = yield* serverSettings.getSettings.pipe(Effect.orElseSucceed(() => null));
    let lastProbeAt = initial?.heheAutomation.probeRequestedAt ?? "";
    let lastOpenEgoAt = initial?.heheAutomation.openEgoRequestedAt ?? "";
    let lastImportChromeAt = initial?.heheAutomation.importChromeRequestedAt ?? "";
    let lastAutoProvision = initial?.heheAutomation.autoProvisionSkills ?? true;

    yield* forkParked(
      refreshAutomationStatus().pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("Initial external automation probe failed", { cause }),
        ),
      ),
    );

    yield* forkParked(
      Stream.runForEach(settingsChanges, (next) =>
        Effect.gen(function* () {
          const auto = next.heheAutomation;
          if (
            (auto.probeRequestedAt && auto.probeRequestedAt !== lastProbeAt) ||
            auto.autoProvisionSkills !== lastAutoProvision
          ) {
            lastProbeAt = auto.probeRequestedAt;
            lastAutoProvision = auto.autoProvisionSkills;
            yield* refreshAutomationStatus();
          }
          if (auto.openEgoRequestedAt && auto.openEgoRequestedAt !== lastOpenEgoAt) {
            lastOpenEgoAt = auto.openEgoRequestedAt;
            yield* runHostEgoCommand(auto.egoCommand, ["open"]);
          }
          if (auto.importChromeRequestedAt && auto.importChromeRequestedAt !== lastImportChromeAt) {
            lastImportChromeAt = auto.importChromeRequestedAt;
            yield* runHostEgoCommand(auto.egoCommand, ["import", "chrome"]);
          }
        }).pipe(
          Effect.catchCause((cause) =>
            Effect.logWarning("Failed to handle external automation settings update", { cause }),
          ),
        ),
      ),
    );
  });

  return ExternalAutomationReactor.of({ start });
});

export const layer = Layer.effect(ExternalAutomationReactor, make);
