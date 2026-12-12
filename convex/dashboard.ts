import { ConvexError, v } from "convex/values";
import { query } from "./_generated/server";
import { computeFigures, loadTables, profitHistory } from "./lib/figures";
import { isDate } from "./lib/validate";

// The dashboard's figures as of a date. The browser passes today's date,
// because "today" depends on the user's time zone, not the server's.
export const figures = query({
	args: { asOf: v.string() },
	handler: async (ctx, { asOf }) => {
		if (!isDate(asOf)) throw new ConvexError("That isn't a valid date.");
		return computeFigures(await loadTables(ctx), asOf);
	},
});

// Profit at the end of each month, for the chart.
export const history = query({
	args: { asOf: v.string() },
	handler: async (ctx, { asOf }) => {
		if (!isDate(asOf)) throw new ConvexError("That isn't a valid date.");
		return profitHistory(await loadTables(ctx), asOf);
	},
});
