import type { Figures } from "@convex/lib/figures";
import { formatCents } from "@convex/lib/money";
import { cn } from "@/lib/utils";
import { Section } from "./section";

// How each scrap device is doing: what it's brought in so far against what
// it cost. It's finished once sold whole or disposed of.
export function ScrapResults({
	devices,
}: {
	devices: Figures["scrapDevices"];
}) {
	if (devices.length === 0) return null;
	const total = devices.reduce((sum, device) => sum + device.net, 0);
	return (
		<Section
			title="Scrap devices"
			summary={`${formatCents(total)} net in all`}
		>
			<ul className="divide-y rounded-xl border bg-card">
				{devices.map((device) => (
					<li
						key={device.deviceId}
						className="flex items-start justify-between gap-3 px-4 py-3"
					>
						<div className="min-w-0 wrap-anywhere">
							<p className="font-medium">{device.title}</p>
							<p className="text-sm text-muted-foreground">
								{device.partsSold}{" "}
								{device.partsSold === 1 ? "part" : "parts"} sold
								· brought in {formatCents(device.income)} · cost{" "}
								{formatCents(device.cost)}
								{device.share > 0 &&
									` · fees ${formatCents(device.share)}`}
							</p>
							<p className="text-sm text-muted-foreground">
								{device.isSoldWhole
									? "Sold whole"
									: device.isDone
										? "Disposed of"
										: "Still has parts to sell"}
							</p>
						</div>
						<p
							className={cn(
								"shrink-0 font-medium tabular-nums",
								device.net < 0 && "text-destructive",
							)}
						>
							{formatCents(device.net)}
						</p>
					</li>
				))}
			</ul>
		</Section>
	);
}
