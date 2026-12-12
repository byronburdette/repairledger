/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as dashboard from "../dashboard.js";
import type * as image from "../image.js";
import type * as inventory from "../inventory.js";
import type * as lib_dependents from "../lib/dependents.js";
import type * as lib_figures from "../lib/figures.js";
import type * as lib_image from "../lib/image.js";
import type * as lib_item from "../lib/item.js";
import type * as lib_money from "../lib/money.js";
import type * as lib_photos from "../lib/photos.js";
import type * as lib_repair from "../lib/repair.js";
import type * as lib_sale from "../lib/sale.js";
import type * as lib_validate from "../lib/validate.js";
import type * as purchase from "../purchase.js";
import type * as repair from "../repair.js";
import type * as report from "../report.js";
import type * as sale from "../sale.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  dashboard: typeof dashboard;
  image: typeof image;
  inventory: typeof inventory;
  "lib/dependents": typeof lib_dependents;
  "lib/figures": typeof lib_figures;
  "lib/image": typeof lib_image;
  "lib/item": typeof lib_item;
  "lib/money": typeof lib_money;
  "lib/photos": typeof lib_photos;
  "lib/repair": typeof lib_repair;
  "lib/sale": typeof lib_sale;
  "lib/validate": typeof lib_validate;
  purchase: typeof purchase;
  repair: typeof repair;
  report: typeof report;
  sale: typeof sale;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
