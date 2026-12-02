"use client";

import dynamic from "next/dynamic";

import { FormFieldsSkeleton } from "@/components/lists/skeletons";
import { DialogSkeleton } from "@/components/ui/dialog-skeleton";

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

/*
 * While a chunk is still on its way the dialog shows its own shape: the item form opens inside a
 * sheet that is already there, the others bring their whole frame (see components/ui/dialog-skeleton).
 */
export const ItemForm = dynamic(loadItemForm, {
  loading: () => <FormFieldsSkeleton label="Carregando o formulário" />,
});
export const CategoryManager = dynamic(loadCategoryManager, {
  loading: () => <DialogSkeleton title="Carregando categorias" rows={2} />,
});
export const ListSettingsDialog = dynamic(loadListSettings, {
  loading: () => <DialogSkeleton title="Carregando ajustes da lista" rows={3} />,
});
export const PriceHistoryDialog = dynamic(loadPriceHistory, {
  loading: () => <DialogSkeleton title="Carregando histórico de preço" rows={2} />,
});
