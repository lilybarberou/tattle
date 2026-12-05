import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
	ArrowLeftIcon,
	CheckIcon,
	PackageIcon,
	PlusIcon,
	TagIcon,
	UserRoundXIcon,
} from "#/components/icons";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "#/components/ui/command";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "#/components/ui/popover";
import { useI18n } from "#/i18n/react";
import { cn } from "#/lib/utils";
import { listAssigneesFn, listLabelsFn } from "#/server/fns";
import {
	ISSUE_STATUSES,
	type IssueStatus,
	PRIORITY_LABELS,
} from "#/shared/issues";
import { LABEL_COLORS, normalizeLabel } from "#/shared/labels";
import { Face, PriorityIcon, StatusIcon, TypeIcon } from "./issue-meta";
import { LabelChip, LabelDot, useLabelColors } from "./labels";

export type AssigneeValue = {
	type: "user" | "agent";
	id: string;
	name: string;
} | null;

/** Open from outside (a keyboard shortcut) or on its own. */
type Controlled = {
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	/** The key that opens it, announced to assistive technologies. */
	shortcut?: string;
};

function useOpen({ open, onOpenChange }: Controlled) {
	const [own, setOwn] = useState(false);
	return [open ?? own, onOpenChange ?? setOwn] as const;
}

/** The pill-shaped button every property picker opens from. */
function Trigger({
	children,
	className,
	...props
}: React.ComponentProps<"button">) {
	return (
		<button
			type="button"
			className={cn(
				"inline-flex h-8 min-w-0 items-center gap-2 rounded-md px-2 text-left text-sm text-ink hover:bg-active focus-visible:outline-2 data-[state=open]:bg-active",
				className,
			)}
			{...props}
		>
			{children}
		</button>
	);
}

function Picker({
	trigger,
	label,
	children,
	open,
	onOpenChange,
	searchable = true,
	placeholder,
}: {
	trigger: React.ReactNode;
	label: string;
	children: React.ReactNode;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	searchable?: boolean;
	placeholder?: string;
}) {
	return (
		<Popover open={open} onOpenChange={onOpenChange}>
			<PopoverTrigger asChild>{trigger}</PopoverTrigger>
			<PopoverContent className="w-60 p-0" align="start" aria-label={label}>
				<Command label={label}>
					{searchable && (
						<CommandInput placeholder={placeholder ?? `${label}…`} />
					)}
					<CommandList>{children}</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
}

export function StatusPicker({
	value,
	onChange,
	className,
	allowTriage = true,
}: {
	value: IssueStatus;
	onChange: (status: Exclude<IssueStatus, "duplicate">) => void;
	className?: string;
	allowTriage?: boolean;
}) {
	const { m } = useI18n();
	const [open, setOpen] = useState(false);
	const choices = ISSUE_STATUSES.filter(
		(s) => s !== "duplicate" && (allowTriage || s !== "triage"),
	) as Exclude<IssueStatus, "duplicate">[];
	return (
		<Picker
			label={m.issues.pickers.changeStatus}
			open={open}
			onOpenChange={setOpen}
			trigger={
				<Trigger className={className} disabled={value === "duplicate"}>
					<StatusIcon status={value} decorative />
					<span className="truncate">{m.common.status[value]}</span>
				</Trigger>
			}
		>
			<CommandGroup>
				{choices.map((status) => (
					<CommandItem
						key={status}
						value={m.common.status[status]}
						onSelect={() => {
							onChange(status);
							setOpen(false);
						}}
					>
						<StatusIcon status={status} decorative />
						<span className="flex-1">{m.common.status[status]}</span>
						{value === status && <CheckIcon className="size-4" />}
					</CommandItem>
				))}
			</CommandGroup>
		</Picker>
	);
}

/** Filters a list by the release (app version) its reports came from. */
export function ReleasePicker({
	releases,
	value,
	onChange,
	className,
}: {
	releases: string[];
	value: string | undefined;
	onChange: (release: string | undefined) => void;
	className?: string;
}) {
	const { m } = useI18n();
	const [open, setOpen] = useState(false);
	const pick = (release: string | undefined) => {
		onChange(release);
		setOpen(false);
	};
	return (
		<Picker
			label={m.issues.pickers.filterByRelease}
			placeholder={m.issues.pickers.findRelease}
			searchable={releases.length > 8}
			open={open}
			onOpenChange={setOpen}
			trigger={
				<Trigger
					className={cn("border border-control", className)}
					aria-label={m.issues.pickers.filterByReleaseValue(
						value ?? m.issues.pickers.allReleases,
					)}
				>
					<PackageIcon className="size-4 flex-none text-muted-foreground" />
					<span className={cn("truncate", !value && "text-muted-foreground")}>
						{value ?? m.issues.pickers.allReleases}
					</span>
				</Trigger>
			}
		>
			<CommandEmpty>{m.issues.pickers.noRelease}</CommandEmpty>
			<CommandGroup>
				<CommandItem
					value={m.issues.pickers.allReleases}
					onSelect={() => pick(undefined)}
				>
					<span className="flex-1">{m.issues.pickers.allReleases}</span>
					{!value && <CheckIcon className="size-4" />}
				</CommandItem>
				{releases.map((release) => (
					<CommandItem
						key={release}
						value={release}
						onSelect={() => pick(release)}
					>
						<span className="flex-1 truncate">{release}</span>
						{value === release && <CheckIcon className="size-4" />}
					</CommandItem>
				))}
			</CommandGroup>
		</Picker>
	);
}

export function PriorityPicker({
	value,
	onChange,
	className,
	...controlled
}: {
	value: number;
	onChange: (priority: number) => void;
	className?: string;
} & Controlled) {
	const { m } = useI18n();
	const [open, setOpen] = useOpen(controlled);
	const order = [1, 2, 3, 4, 0];
	const label = (priority: number) =>
		m.common.priority[PRIORITY_LABELS[priority] ?? "none"];
	return (
		<Picker
			label={m.issues.pickers.setPriority}
			open={open}
			onOpenChange={setOpen}
			trigger={
				<Trigger className={className} aria-keyshortcuts={controlled.shortcut}>
					<PriorityIcon priority={value} />
					<span className={cn("truncate", !value && "text-muted-foreground")}>
						{label(value)}
					</span>
				</Trigger>
			}
		>
			<CommandGroup>
				{order.map((priority) => (
					<CommandItem
						key={priority}
						value={label(priority)}
						onSelect={() => {
							onChange(priority);
							setOpen(false);
						}}
					>
						<PriorityIcon priority={priority} />
						<span className="flex-1">{label(priority)}</span>
						{value === priority && <CheckIcon className="size-4" />}
					</CommandItem>
				))}
			</CommandGroup>
		</Picker>
	);
}

export function TypePicker({
	value,
	onChange,
	className,
}: {
	value: "bug" | "feature";
	onChange: (type: "bug" | "feature") => void;
	className?: string;
}) {
	const { m } = useI18n();
	const [open, setOpen] = useState(false);
	const options = [
		{ id: "bug" as const, label: m.common.type.bug },
		{ id: "feature" as const, label: m.common.type.feature },
	];
	return (
		<Picker
			label={m.issues.pickers.type}
			searchable={false}
			open={open}
			onOpenChange={setOpen}
			trigger={
				<Trigger className={className}>
					<TypeIcon type={value} />
					<span className="truncate">{m.common.type[value]}</span>
				</Trigger>
			}
		>
			<CommandGroup>
				{options.map((option) => (
					<CommandItem
						key={option.id}
						value={option.label}
						onSelect={() => {
							onChange(option.id);
							setOpen(false);
						}}
					>
						<TypeIcon type={option.id} />
						<span className="flex-1">{option.label}</span>
						{value === option.id && <CheckIcon className="size-4" />}
					</CommandItem>
				))}
			</CommandGroup>
		</Picker>
	);
}

export function AssigneePicker({
	projectId,
	value,
	onChange,
	className,
	...controlled
}: {
	projectId: string;
	value: AssigneeValue;
	onChange: (assignee: AssigneeValue) => void;
	className?: string;
} & Controlled) {
	const { m } = useI18n();
	const [open, setOpen] = useOpen(controlled);
	const { data } = useQuery({
		queryKey: ["assignees", projectId],
		queryFn: () => listAssigneesFn({ data: { projectId } }),
		enabled: open,
		staleTime: 60_000,
	});
	const pick = (assignee: AssigneeValue) => {
		onChange(assignee);
		setOpen(false);
	};
	return (
		<Picker
			label={m.issues.pickers.assignTo}
			open={open}
			onOpenChange={setOpen}
			trigger={
				<Trigger className={className} aria-keyshortcuts={controlled.shortcut}>
					{value ? (
						<>
							<Face
								name={value.name}
								id={value.id}
								kind={value.type}
								size={18}
							/>
							<span className="truncate">{value.name}</span>
						</>
					) : (
						<>
							<span className="size-[18px] rounded-full border border-dashed border-control" />
							<span className="text-muted-foreground">
								{m.issues.pickers.unassigned}
							</span>
						</>
					)}
				</Trigger>
			}
		>
			<CommandEmpty>{m.issues.pickers.noOne}</CommandEmpty>
			{data && data.agents.length > 0 && (
				<CommandGroup heading={m.issues.pickers.agents}>
					{data.agents.map((agent) => (
						<CommandItem
							key={agent.id}
							value={`agent ${agent.name}`}
							onSelect={() =>
								pick({ type: "agent", id: agent.id, name: agent.name })
							}
						>
							<Face name={agent.name} kind="agent" size={18} />
							<span className="flex-1 truncate">{agent.name}</span>
							{value?.id === agent.id && <CheckIcon className="size-4" />}
						</CommandItem>
					))}
				</CommandGroup>
			)}
			{data && (
				<CommandGroup heading={m.issues.pickers.people}>
					{data.members.map((member) => (
						<CommandItem
							key={member.id}
							value={`user ${member.name} ${member.email}`}
							onSelect={() =>
								pick({ type: "user", id: member.id, name: member.name })
							}
						>
							<Face name={member.name} id={member.id} size={18} />
							<span className="flex-1 truncate">
								{member.name}
								{member.id === data.me && (
									<span className="text-muted-foreground">
										{m.issues.pickers.you}
									</span>
								)}
							</span>
							{value?.id === member.id && <CheckIcon className="size-4" />}
						</CommandItem>
					))}
				</CommandGroup>
			)}
			{value && (
				<CommandGroup>
					<CommandItem
						value={m.issues.pickers.unassign}
						onSelect={() => pick(null)}
					>
						<UserRoundXIcon />
						{m.issues.pickers.unassign}
					</CommandItem>
				</CommandGroup>
			)}
		</Picker>
	);
}

export function LabelsPicker({
	value,
	onChange,
	className,
	...controlled
}: {
	value: string[];
	onChange: (labels: string[]) => void;
	className?: string;
} & Controlled) {
	const { m } = useI18n();
	const t = m.issues.pickers;
	const [open, setOpen] = useOpen(controlled);
	const [search, setSearch] = useState("");
	// The label whose colour is being chosen, in place of the list.
	const [editing, setEditing] = useState<string | null>(null);
	const { projectId, colors, setColor, nextColor } = useLabelColors();
	const { data: used } = useQuery({
		queryKey: ["labels", projectId],
		queryFn: () => listLabelsFn({ data: { projectId: projectId ?? "" } }),
		enabled: open && projectId !== null,
		staleTime: 60_000,
	});
	const known = ["ui", "checkout", "payments", "mobile", "performance", "auth"];
	const choices = [
		...new Set([...value, ...(used ?? []), ...Object.keys(colors), ...known]),
	];
	const typed = normalizeLabel(search);
	const toggle = (label: string) =>
		onChange(
			value.includes(label)
				? value.filter((l) => l !== label)
				: [...value, label],
		);
	// The next free colour first: Enter keeps it.
	const createOrder = [
		nextColor,
		...LABEL_COLORS.filter((color) => color !== nextColor),
	];
	return (
		<Popover
			open={open}
			onOpenChange={(next) => {
				setOpen(next);
				if (!next) setEditing(null);
			}}
		>
			<PopoverTrigger asChild>
				<Trigger
					className={cn("h-auto min-h-8 flex-wrap py-1.5", className)}
					aria-keyshortcuts={controlled.shortcut}
				>
					{value.length === 0 ? (
						<>
							<TagIcon className="size-3.5 text-muted-foreground" />
							<span className="text-muted-foreground">{t.addLabels}</span>
						</>
					) : (
						value.map((label) => <LabelChip key={label}>{label}</LabelChip>)
					)}
				</Trigger>
			</PopoverTrigger>
			<PopoverContent className="w-60 p-0" align="start" aria-label={t.labels}>
				{editing ? (
					<Command label={t.labelColor(editing)}>
						<CommandList>
							<CommandGroup heading={t.labelColor(editing)}>
								{LABEL_COLORS.map((color) => (
									<CommandItem
										key={color}
										value={color}
										onSelect={() => {
											void setColor(editing, color);
											setEditing(null);
										}}
									>
										<LabelDot
											label={editing}
											color={color}
											className="size-2"
										/>
										<span className="flex-1">{m.common.labelColor[color]}</span>
										{colors[editing] === color && (
											<CheckIcon className="size-4" />
										)}
									</CommandItem>
								))}
							</CommandGroup>
							<CommandGroup>
								<CommandItem value="back" onSelect={() => setEditing(null)}>
									<ArrowLeftIcon />
									{t.backToLabels}
								</CommandItem>
							</CommandGroup>
						</CommandList>
					</Command>
				) : (
					<Command label={t.labels}>
						<CommandInput
							placeholder={t.findLabel}
							value={search}
							onValueChange={setSearch}
						/>
						<CommandList>
							<CommandGroup>
								{choices.map((label) => (
									<CommandItem
										key={label}
										value={label}
										onSelect={() => toggle(label)}
									>
										<span
											className={cn(
												"flex size-4 items-center justify-center rounded-sm border border-control",
												value.includes(label) &&
													"border-primary bg-primary text-primary-foreground",
											)}
										>
											{value.includes(label) && (
												<CheckIcon className="size-3" />
											)}
										</span>
										<LabelDot label={label} className="size-2" />
										{label}
									</CommandItem>
								))}
								{typed && choices.includes(typed) && projectId && (
									<CommandItem
										value={`colour ${typed}`}
										onSelect={() => setEditing(typed)}
									>
										<LabelDot label={typed} className="ml-1 size-2" />
										{t.changeLabelColor(typed)}
									</CommandItem>
								)}
							</CommandGroup>
							{typed && !choices.includes(typed) && (
								<CommandGroup heading={t.createLabel(typed)}>
									{createOrder.map((color) => (
										<CommandItem
											key={color}
											value={`create ${typed} ${color}`}
											onSelect={() => {
												void setColor(typed, color);
												toggle(typed);
												setSearch("");
											}}
										>
											<PlusIcon />
											<LabelDot
												label={typed}
												color={color}
												className="size-2"
											/>
											<span className="flex-1">
												{m.common.labelColor[color]}
											</span>
										</CommandItem>
									))}
								</CommandGroup>
							)}
						</CommandList>
					</Command>
				)}
			</PopoverContent>
		</Popover>
	);
}
