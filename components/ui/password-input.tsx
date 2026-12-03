"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { INVALID_CLASS } from "./field";

/**
 * A password field with a button that shows or hides what was typed. The button is named
 * "Mostrar senha" / "Ocultar senha", so a label that is exactly "Senha" still points only at the input.
 */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        // Stops the keyboard and password managers from rewriting or remembering a revealed value.
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={cn("pe-12", INVALID_CLASS, className)}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
        aria-pressed={visible}
        className="absolute inset-y-0 end-0 flex w-12 cursor-pointer items-center justify-center rounded-e-lg text-muted transition-colors hover:text-ink focus-visible:text-ink focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none [&_svg]:size-5"
      >
        {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
      </button>
    </div>
  );
}
