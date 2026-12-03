"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react";

import { play, useGSAP } from "@/components/motion/gsap";
import { DURATION, EASE, prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
  Menus grow out of their button and shrink back into it. Choosing an item closes the menu at once,
  so the dialog it opens is usable immediately (Radix keeps the rest of the page inert while a menu
  is open). Escape, a click outside or the button itself play the exit first.
*/
type MenuMotion = {
  closing: boolean;
  finish: () => void;
  pick: (picked: boolean) => void;
};

const MenuMotionContext = createContext<MenuMotion | null>(null);

export function Menu({
  children,
  ...props
}: Omit<ComponentProps<typeof DropdownMenu.Root>, "open" | "onOpenChange" | "defaultOpen">) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const picked = useRef(false);

  const onOpenChange = useCallback((next: boolean) => {
    if (next) {
      picked.current = false;
      setClosing(false);
      setOpen(true);
      return;
    }
    if (picked.current || prefersReducedMotion()) {
      picked.current = false;
      setClosing(false);
      setOpen(false);
      return;
    }
    setClosing(true);
  }, []);
  const finish = useCallback(() => {
    setClosing(false);
    setOpen(false);
  }, []);
  const pick = useCallback((value: boolean) => {
    picked.current = value;
  }, []);
  const motion = useMemo(() => ({ closing, finish, pick }), [closing, finish, pick]);

  return (
    <MenuMotionContext value={motion}>
      <DropdownMenu.Root {...props} open={open} onOpenChange={onOpenChange}>
        {children}
      </DropdownMenu.Root>
    </MenuMotionContext>
  );
}

export const MenuTrigger = DropdownMenu.Trigger;

export function MenuContent({ className, ...props }: ComponentProps<typeof DropdownMenu.Content>) {
  const motion = useContext(MenuMotionContext);
  const content = useRef<HTMLDivElement | null>(null);
  const closing = motion?.closing ?? false;
  const finish = motion?.finish;

  // The portal mounts the content a render after the menu opens, so the entrance starts when the
  // element arrives rather than in an effect of this component.
  const attach = useCallback((element: HTMLDivElement | null) => {
    content.current = element;
    if (!element) return;
    play(
      element,
      { opacity: 0, scale: 0.96 },
      {
        opacity: 1,
        scale: 1,
        duration: DURATION.fast,
        ease: EASE.enter,
        clearProps: "opacity,transform",
      },
      element,
    );
  }, []);

  useGSAP(
    () => {
      const element = content.current;
      if (!closing) return;
      if (!element) {
        finish?.();
        return;
      }
      play(
        element,
        null,
        {
          opacity: 0,
          scale: 0.96,
          duration: DURATION.fast,
          ease: EASE.exit,
          overwrite: true,
          onComplete: () => finish?.(),
        },
        element,
      );
    },
    { dependencies: [closing] },
  );

  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        ref={attach}
        sideOffset={8}
        align="end"
        className={cn(
          "z-50 min-w-48 origin-(--radix-dropdown-menu-content-transform-origin) rounded-2xl border border-control/60 bg-cream p-1 text-ink shadow-[0_6px_16px_rgb(36_28_23/0.1)]",
          closing && "pointer-events-none",
          className,
        )}
        {...props}
      />
    </DropdownMenu.Portal>
  );
}

/** Wraps `onSelect` so a chosen item closes the menu without the exit animation. */
function usePickHandler(onSelect: ((event: Event) => void) | undefined) {
  const motion = useContext(MenuMotionContext);
  const pick = motion?.pick;
  return useCallback(
    (event: Event) => {
      pick?.(true);
      onSelect?.(event);
      // Items that keep the menu open (the category checkboxes) must not skip a later exit.
      if (event.defaultPrevented) pick?.(false);
    },
    [pick, onSelect],
  );
}

export function MenuItem({
  className,
  onSelect,
  ...props
}: ComponentProps<typeof DropdownMenu.Item>) {
  const select = usePickHandler(onSelect);
  return (
    <DropdownMenu.Item
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-base outline-none data-[highlighted]:bg-chip",
        className,
      )}
      onSelect={select}
      {...props}
    />
  );
}

export function MenuCheckboxItem({
  className,
  children,
  onSelect,
  ...props
}: ComponentProps<typeof DropdownMenu.CheckboxItem>) {
  const select = usePickHandler(onSelect);
  return (
    <DropdownMenu.CheckboxItem
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-base outline-none data-[highlighted]:bg-chip",
        className,
      )}
      onSelect={select}
      {...props}
    >
      <span
        aria-hidden
        className="grid size-5 shrink-0 place-items-center rounded-[0.3rem] border border-control"
      >
        <DropdownMenu.ItemIndicator>
          <Check className="size-4" />
        </DropdownMenu.ItemIndicator>
      </span>
      {children}
    </DropdownMenu.CheckboxItem>
  );
}

export function MenuSeparator({
  className,
  ...props
}: ComponentProps<typeof DropdownMenu.Separator>) {
  return <DropdownMenu.Separator className={cn("my-1 h-px bg-line", className)} {...props} />;
}

export function MenuLabel({ className, ...props }: ComponentProps<typeof DropdownMenu.Label>) {
  return (
    <DropdownMenu.Label
      className={cn("px-3 py-2 text-xs font-bold text-muted", className)}
      {...props}
    />
  );
}
