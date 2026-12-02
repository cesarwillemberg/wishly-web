import { expect, test } from "@playwright/test";

import { ownerWithList } from "./support/api";
import { loginQuick, ready } from "./support/ui";

test("an open dialog locks the page and the list panel, and Escape unlocks them", async ({
  page,
}) => {
  const { owner, list } = await ownerWithList("trava");
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);
  await expect(page.getByRole("heading", { name: "Casa nova", level: 1 })).toBeVisible();

  const panelOverflow = () =>
    page.evaluate(() => {
      const panel = document.querySelector<HTMLElement>("[data-scroll-lock]");
      return {
        page: getComputedStyle(document.documentElement).overflowY,
        panel: panel ? getComputedStyle(panel).overflowY : null,
      };
    });

  expect((await panelOverflow()).panel).toBe("auto");

  const bell = page.getByRole("button", { name: "Avisos" });
  await ready(bell);
  await bell.click();
  const dialog = page.getByRole("dialog", { name: "Avisos" });
  await expect(dialog).toBeVisible();
  expect(await panelOverflow()).toEqual({ page: "hidden", panel: "hidden" });

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect((await panelOverflow()).panel).toBe("auto");
});
