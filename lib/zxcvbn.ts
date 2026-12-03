/**
 * The zxcvbn-ts estimate with Portuguese and common dictionaries. It weighs about 400 KB, so nothing
 * imports it statically: the password meter loads it with `import()` when the person reaches the
 * password field. The API never uses it; its own rules decide what is accepted.
 */
import { ZxcvbnFactory } from "@zxcvbn-ts/core";
import * as common from "@zxcvbn-ts/language-common";
import * as pt from "@zxcvbn-ts/language-pt-br";

import type { Strength } from "./password-policy.ts";

const factory = new ZxcvbnFactory({
  translations: pt.translations,
  graphs: common.adjacencyGraphs,
  dictionary: { ...common.dictionary, ...pt.dictionary },
});

/** 0 to 4, like zxcvbn's score. `userInputs` (name, e-mail) are treated as guessable. */
export function estimateStrength(password: string, userInputs: string[] = []): Strength {
  if (!password) return 0;
  return factory.check(password.slice(0, 100), userInputs).score as Strength;
}
