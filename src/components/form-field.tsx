import type { ReactNode } from "react";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@/components/ui/field";

type FormFieldProps = {
	// Must match the `id` of the input inside, so the label is tied to it.
	id: string;
	label: string;
	error?: string;
	hint?: string;
	className?: string;
	children: ReactNode;
};

// A label, an input (passed as `children`), and its hint or error message.
export function FormField({
	id,
	label,
	error,
	hint,
	className,
	children,
}: FormFieldProps) {
	return (
		<Field data-invalid={Boolean(error)} className={className}>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			{children}
			{/* React pattern: `condition && <X />` shows X only when true. */}
			{hint && !error && <FieldDescription>{hint}</FieldDescription>}
			{error && <FieldError>{error}</FieldError>}
		</Field>
	);
}
