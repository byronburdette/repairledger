import { SetupCheck } from "./setup-check";

// The file's location sets its URL: src/app/page.tsx is "/".
export default function HomePage() {
	return (
		<main className="flex flex-1 items-center justify-center p-4">
			<SetupCheck />
		</main>
	);
}
