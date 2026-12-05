import {
	type ReactElement,
	type ReactNode,
	useId,
	useRef,
	useState,
} from "react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useI18n } from "#/i18n/react";
import { confirmsName } from "#/lib/confirm-name";

/**
 * A destructive action behind its trigger: a dialog says what will be lost,
 * and the red button names the action. Focus goes to Cancel, so pressing
 * Enter twice never destroys anything; Escape closes it.
 *
 * With `confirmName`, the confirmation is strong: the name must be typed
 * first, and focus goes to that field.
 *
 * `onConfirm` runs the action and its success toast. If it throws, its
 * message is shown and the dialog stays open; if it resolves to `false`
 * (it showed its own error), the dialog stays open too; otherwise it closes.
 */
export function ConfirmDialog({
	trigger,
	title,
	description,
	detail,
	confirmLabel,
	busyLabel,
	confirmName,
	errorFallback,
	onConfirm,
	children,
}: {
	/** The button that opens the dialog. */
	trigger: ReactElement;
	title: string;
	description: ReactNode;
	/** What is about to go, shown as is under the description (an address). */
	detail?: string;
	/** The red button: the action itself ("Delete the webhook"). */
	confirmLabel: string;
	/** The red button while the action runs ("Deleting…"). */
	busyLabel?: string;
	/** For a strong confirmation: what must be typed, exactly. */
	confirmName?: string;
	/** Shown when the action fails without a message of its own. */
	errorFallback?: string;
	/** Gets what was typed, for a strong confirmation the server checks too. */
	onConfirm: (typed: string) => Promise<unknown>;
	/** More to show or fill in, between the description and the name to type. */
	children?: ReactNode;
}) {
	const { m } = useI18n();
	const [open, setOpen] = useState(false);
	const [typed, setTyped] = useState("");
	const [busy, setBusy] = useState(false);
	const cancel = useRef<HTMLButtonElement>(null);
	const field = useRef<HTMLInputElement>(null);
	const fieldId = useId();
	const confirmed =
		confirmName === undefined || confirmsName(typed, confirmName);

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				// The action has started: let it finish.
				if (busy) return;
				setOpen(next);
				if (!next) setTyped("");
			}}
		>
			<DialogTrigger asChild>{trigger}</DialogTrigger>
			<DialogContent
				showCloseButton={false}
				onOpenAutoFocus={(e) => {
					e.preventDefault();
					(confirmName === undefined ? cancel : field).current?.focus();
				}}
			>
				<form
					className="grid gap-4"
					onSubmit={async (e) => {
						e.preventDefault();
						// Portaled, but React still bubbles the submit to a form
						// around the trigger: it must not submit that one too.
						e.stopPropagation();
						if (!confirmed || busy) return;
						setBusy(true);
						try {
							if ((await onConfirm(typed.trim())) === false) return;
							setOpen(false);
							setTyped("");
						} catch (error) {
							toast.error(
								error instanceof Error && error.message
									? error.message
									: (errorFallback ?? m.common.errors.generic),
							);
						} finally {
							setBusy(false);
						}
					}}
				>
					<DialogHeader className="text-left">
						<DialogTitle className="text-base">{title}</DialogTitle>
						<DialogDescription className="text-pretty break-words">
							{description}
						</DialogDescription>
					</DialogHeader>
					{detail && (
						<p className="rounded-md bg-raised px-3 py-2 font-mono text-xs break-all">
							{detail}
						</p>
					)}
					{children}
					{confirmName !== undefined && (
						<div className="space-y-2">
							<Label htmlFor={fieldId} className="block leading-normal">
								{m.common.confirm.typeBefore}{" "}
								<span className="font-semibold">{confirmName}</span>{" "}
								{m.common.confirm.typeAfter}
							</Label>
							<Input
								ref={field}
								id={fieldId}
								value={typed}
								onChange={(e) => setTyped(e.target.value)}
								autoComplete="off"
								spellCheck={false}
							/>
						</div>
					)}
					<DialogFooter>
						<DialogClose asChild>
							<Button
								ref={cancel}
								type="button"
								variant="outline"
								disabled={busy}
							>
								{m.common.actions.cancel}
							</Button>
						</DialogClose>
						<Button
							type="submit"
							variant="destructive"
							disabled={!confirmed || busy}
						>
							{busy ? (busyLabel ?? confirmLabel) : confirmLabel}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
