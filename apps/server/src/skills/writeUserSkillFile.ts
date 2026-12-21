import * as NodeOS from "node:os";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import {
  ProjectWriteSkillError,
  type ProjectWriteSkillInput,
  type ProjectWriteSkillResult,
} from "@t3tools/contracts";

const SKILL_FILE_NAME = "SKILL.md";
const SKILL_FOLDER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export const writeUserSkillFile = Effect.fn("writeUserSkillFile")(function* (
  input: ProjectWriteSkillInput,
) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const fail = (message: string) => (cause: unknown) =>
    new ProjectWriteSkillError({ message, cause });
  if (!SKILL_FOLDER_PATTERN.test(input.name)) {
    return yield* new ProjectWriteSkillError({
      message: "Skill names may only use letters, numbers, dots, dashes and underscores.",
    });
  }
  const root = path.join(NodeOS.homedir(), ".claude", "skills");
  const folderPath = path.join(root, input.name);
  const target = path.join(folderPath, SKILL_FILE_NAME);
  const isLink = (candidate: string) =>
    fileSystem.readLink(candidate).pipe(
      Effect.as(true),
      Effect.orElseSucceed(() => false),
    );
  if ((yield* isLink(root)) || (yield* isLink(folderPath)) || (yield* isLink(target))) {
    return yield* new ProjectWriteSkillError({
      message: "Refusing to write a skill through a symbolic link.",
    });
  }
  if (input.createOnly === true) {
    const exists = yield* fileSystem.exists(target).pipe(Effect.orElseSucceed(() => false));
    if (exists) {
      return yield* new ProjectWriteSkillError({
        message: "A skill with this name already exists.",
      });
    }
  }
  yield* fileSystem
    .makeDirectory(folderPath, { recursive: true })
    .pipe(Effect.mapError(fail("Could not create the skill folder.")));
  yield* fileSystem
    .writeFileString(target, input.contents)
    .pipe(Effect.mapError(fail("Could not write the skill file.")));
  const result: ProjectWriteSkillResult = { path: target };
  return result;
});
