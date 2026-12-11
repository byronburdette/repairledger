/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as image from "../image.js";
import type * as inventory from "../inventory.js";
import type * as lib_dependents from "../lib/dependents.js";
import type * as lib_image from "../lib/image.js";
import type * as lib_item from "../lib/item.js";
import type * as lib_money from "../lib/money.js";
import type * as lib_validate from "../lib/validate.js";
import type * as purchase from "../purchase.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  image: typeof image;
  inventory: typeof inventory;
  "lib/dependents": typeof lib_dependents;
  "lib/image": typeof lib_image;
  "lib/item": typeof lib_item;
  "lib/money": typeof lib_money;
  "lib/validate": typeof lib_validate;
  purchase: typeof purchase;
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
