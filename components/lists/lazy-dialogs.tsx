"use client";

import dynamic from "next/dynamic";

/*
 * Dialogs that open only after a click. Each one lives in its own chunk, so the list page does not
 * download them up front. The preload* functions start the same import early (pointer over or focus
 * on the button), so the first opening usually finds the chunk already in the browser. A repeated
 * import() of the same module is deduplicated by the bundler.
 */

const loadItemForm = () => import("@/components/lists/item-form").then((module) => module.ItemForm);
const loadCategoryManager = () =>
  import("@/components/lists/category-manager").then((module) => module.CategoryManager);
const loadListSettings = () =>
  import("@/components/lists/list-settings-dialog").then((module) => module.ListSettingsDialog);
const loadPriceHistory = () =>
  import("@/components/lists/price-history-dialog").then((module) => module.PriceHistoryDialog);

export const preloadItemForm = () => void loadItemForm();
export const preloadCategoryManager = () => void loadCategoryManager();
export const preloadListSettings = () => void loadListSettings();
export const preloadPriceHistory = () => void loadPriceHistory();

function DialogPlaceholder() {
  return <div aria-hidden className="h-64 w-full" />;
}

export const ItemForm = dynamic(loadItemForm, { loading: DialogPlaceholder });
export const CategoryManager = dynamic(loadCategoryManager);
export const ListSettingsDialog = dynamic(loadListSettings);
export const PriceHistoryDialog = dynamic(loadPriceHistory);
