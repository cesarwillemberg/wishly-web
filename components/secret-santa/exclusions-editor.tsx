"use client";

import { X } from "lucide-react";
import { useState } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

export type ExclusionPerson = { id: string; name: string };
export type ExclusionPair = [giver: string, receiver: string];

type Rule = { key: string; label: string; pairs: ExclusionPair[] };

/** Pairs shown as rules: both directions read as one "não tiram um ao outro". */
function rules(pairs: ExclusionPair[], names: Map<string, string>): Rule[] {
  const set = new Set(pairs.map(([giver, receiver]) => `${giver}|${receiver}`));
  const seen = new Set<string>();
  const result: Rule[] = [];
  for (const [giver, receiver] of pairs) {
    const key = `${giver}|${receiver}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const back = `${receiver}|${giver}`;
    const a = names.get(giver) ?? "?";
    const b = names.get(receiver) ?? "?";
    if (set.has(back)) {
      seen.add(back);
      result.push({
        key,
        label: `${a} e ${b} não tiram um ao outro`,
        pairs: [
          [giver, receiver],
          [receiver, giver],
        ],
      });
    } else {
      result.push({ key, label: `${a} não tira ${b}`, pairs: [[giver, receiver]] });
    }
  }
  return result;
}

/**
 * "Quem não pode tirar quem": tap a person, then the one they must not draw. "São um casal" (on by
 * default) blocks both directions.
 */
export function ExclusionsEditor({
  people,
  pairs,
  onChange,
  disabled = false,
}: {
  people: ExclusionPerson[];
  pairs: ExclusionPair[];
  onChange: (pairs: ExclusionPair[]) => void;
  disabled?: boolean;
}) {
  const [first, setFirst] = useState<string | null>(null);
  const [couple, setCouple] = useState(true);
  const names = new Map(people.map((person) => [person.id, person.name]));
  const firstName = first ? names.get(first) : null;

  function tap(id: string) {
    if (!first || !names.has(first)) {
      setFirst(id);
      return;
    }
    if (first === id) {
      setFirst(null);
      return;
    }
    const added: ExclusionPair[] = couple
      ? [
          [first, id],
          [id, first],
        ]
      : [[first, id]];
    const keys = new Set(pairs.map(([giver, receiver]) => `${giver}|${receiver}`));
    onChange([...pairs, ...added.filter(([giver, receiver]) => !keys.has(`${giver}|${receiver}`))]);
    setFirst(null);
  }

  function remove(rule: Rule) {
    const drop = new Set(rule.pairs.map(([giver, receiver]) => `${giver}|${receiver}`));
    onChange(pairs.filter(([giver, receiver]) => !drop.has(`${giver}|${receiver}`)));
  }

  const shown = rules(pairs, names);
  return (
    <div>
      <Checkbox
        checked={couple}
        disabled={disabled}
        onChange={(event) => setCouple(event.target.checked)}
      >
        São um casal (nenhum dos dois tira o outro)
      </Checkbox>
      <p className="mt-3 text-sm text-muted" aria-live="polite">
        {firstName
          ? `Agora toque em quem ${firstName} não pode tirar.`
          : "Toque em uma pessoa e depois em quem ela não pode tirar."}
      </p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Pessoas do grupo">
        {people.map((person) => (
          <button
            key={person.id}
            type="button"
            disabled={disabled}
            aria-pressed={first === person.id}
            onClick={() => tap(person.id)}
            className={cn(
              "h-12 min-w-12 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none disabled:opacity-55",
              first === person.id
                ? "border-accent bg-accent text-on-accent"
                : "border-control bg-surface text-ink hover:bg-paper",
            )}
          >
            {person.name}
          </button>
        ))}
      </div>
      {shown.length > 0 ? (
        <ul className="mt-4 flex flex-col gap-2" aria-label="Restrições">
          {shown.map((rule) => (
            <li
              key={rule.key}
              className="flex items-center justify-between gap-2 rounded-xl bg-paper ps-4 text-sm"
            >
              <span className="py-2">{rule.label}</span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => remove(rule)}
                aria-label={`Remover: ${rule.label}`}
                className="flex size-12 shrink-0 items-center justify-center rounded-xl text-muted hover:text-danger"
              >
                <X className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
