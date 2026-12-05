import {
	createFileRoute,
	Link,
	notFound,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import * as z from "zod/mini";
import { ConfirmDialog } from "#/components/confirm-dialog";
import { SearchIcon } from "#/components/icons";
import { Face } from "#/components/issue-meta";
import { PageHeader } from "#/components/page-header";
import { RelativeTime } from "#/components/time";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useI18n } from "#/i18n/react";
import { lenient } from "#/lib/search-params";
import { cn } from "#/lib/utils";
import {
	banAccountFn,
	deleteAccountFn,
	deleteWorkspaceFn,
	listAdminAccountsFn,
	listAdminWorkspacesFn,
	unbanAccountFn,
} from "#/server/admin-fns";
import type { AdminAccount, AdminWorkspace } from "#/server/ServerAdmin";

const TABS = ["accounts", "workspaces"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/_app/admin")({
	validateSearch: z.object({
		tab: lenient(z.enum(TABS)),
		q: lenient(z.string()),
		page: lenient(z.int()),
	}),
	// Only the server's administrators: anyone else gets the page not found.
	// Every server function behind this page checks it again.
	beforeLoad: ({ context }) => {
		if (!context.user.serverAdmin) throw notFound();
	},
	loaderDeps: ({ search }) => ({
		tab: search.tab ?? "accounts",
		query: search.q?.trim() || undefined,
		page: Math.min(Math.max(search.page ?? 1, 1), 100_000),
	}),
	loader: async ({ deps }) => {
		const data = { query: deps.query, page: deps.page };
		return deps.tab === "workspaces"
			? {
					tab: "workspaces" as const,
					workspaces: await listAdminWorkspacesFn({ data }),
				}
			: {
					tab: "accounts" as const,
					accounts: await listAdminAccountsFn({ data }),
				};
	},
	component: AdminPage,
});

function AdminPage() {
	const data = Route.useLoaderData();
	const search = Route.useSearch();
	const { m } = useI18n();
	const t = m.admin;
	const page = data.tab === "accounts" ? data.accounts : data.workspaces;

	return (
		<>
			<PageHeader title={t.title} description={t.description} />
			<div className="space-y-4 px-6 pt-6 pb-10">
				<div className="flex flex-wrap items-center gap-3">
					<nav
						aria-label={t.tabs.label}
						className="flex rounded-md border border-control p-0.5"
					>
						{TABS.map((tab) => (
							<Link
								key={tab}
								to="/admin"
								search={{ tab }}
								aria-current={data.tab === tab ? "page" : undefined}
								className={
									data.tab === tab
										? "rounded bg-active px-3 py-1 font-medium"
										: "rounded px-3 py-1 text-muted-foreground hover:text-ink"
								}
							>
								{t.tabs[tab]}
							</Link>
						))}
					</nav>
					<SearchForm key={data.tab} tab={data.tab} query={search.q ?? ""} />
				</div>

				{page.rows.length === 0 ? (
					<p className="rounded-lg border border-dashed px-4 py-3 text-muted-foreground">
						{search.q?.trim() ? t.noMatch : t.empty}
					</p>
				) : data.tab === "accounts" ? (
					<ul className="divide-y divide-rule rounded-lg border">
						{data.accounts.rows.map((account) => (
							<AccountRow
								key={account.id}
								account={account}
								me={data.accounts.me}
							/>
						))}
					</ul>
				) : (
					<ul className="divide-y divide-rule rounded-lg border">
						{data.workspaces.rows.map((workspace) => (
							<WorkspaceRow key={workspace.id} workspace={workspace} />
						))}
					</ul>
				)}

				<Pagination tab={data.tab} {...page} />
			</div>
		</>
	);
}

function SearchForm({ tab, query }: { tab: Tab; query: string }) {
	const navigate = useNavigate();
	const { m } = useI18n();
	const t = m.admin;
	const label = tab === "accounts" ? t.searchAccounts : t.searchWorkspaces;
	const [value, setValue] = useState(query);
	return (
		<form
			className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-md"
			onSubmit={(event) => {
				event.preventDefault();
				void navigate({
					to: "/admin",
					search: { tab, q: value.trim() || undefined },
				});
			}}
		>
			<Label htmlFor="admin-search" className="sr-only">
				{label}
			</Label>
			<div className="relative min-w-0 flex-1">
				<SearchIcon
					aria-hidden
					className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
				/>
				<Input
					id="admin-search"
					type="search"
					value={value}
					onChange={(event) => setValue(event.target.value)}
					placeholder={label}
					maxLength={200}
					className="pl-8"
				/>
			</div>
			<Button type="submit" variant="outline">
				{m.common.actions.search}
			</Button>
			{query && (
				<Button asChild variant="ghost">
					<Link to="/admin" search={{ tab }} onClick={() => setValue("")}>
						{t.clearSearch}
					</Link>
				</Button>
			)}
		</form>
	);
}

function Pagination({
	tab,
	total,
	page,
	pageSize,
}: {
	tab: Tab;
	total: number;
	page: number;
	pageSize: number;
}) {
	const search = Route.useSearch();
	const { m, number } = useI18n();
	const t = m.admin;
	if (total === 0) return null;
	const from = Math.min((page - 1) * pageSize + 1, total);
	const to = Math.min(page * pageSize, total);
	const hasPrevious = page > 1;
	const hasNext = page * pageSize < total;
	return (
		<nav
			aria-label={t.pagination}
			className="flex flex-wrap items-center justify-between gap-3"
		>
			<p className="num text-muted-foreground">
				{t.range(number(from), number(to), number(total))}
			</p>
			{(hasPrevious || hasNext) && (
				<div className="flex gap-2">
					{hasPrevious ? (
						<Button asChild variant="outline" size="sm">
							<Link to="/admin" search={{ tab, q: search.q, page: page - 1 }}>
								{t.previous}
							</Link>
						</Button>
					) : (
						<Button variant="outline" size="sm" disabled>
							{t.previous}
						</Button>
					)}
					{hasNext ? (
						<Button asChild variant="outline" size="sm">
							<Link to="/admin" search={{ tab, q: search.q, page: page + 1 }}>
								{t.next}
							</Link>
						</Button>
					) : (
						<Button variant="outline" size="sm" disabled>
							{t.next}
						</Button>
					)}
				</div>
			)}
		</nav>
	);
}

function Pill({
	children,
	tone = "neutral",
}: {
	children: React.ReactNode;
	tone?: "neutral" | "negative";
}) {
	return (
		<span
			className={cn(
				"inline-flex flex-none items-center rounded-full px-1.5 text-xs font-medium",
				tone === "negative"
					? "bg-negative/10 text-negative"
					: "bg-raised text-ink",
			)}
		>
			{children}
		</span>
	);
}

const names = (items: { name: string }[]) =>
	items.map((item) => item.name).join(", ");

function AccountRow({ account, me }: { account: AdminAccount; me: string }) {
	const router = useRouter();
	const { m } = useI18n();
	const t = m.admin.accounts;
	const [reason, setReason] = useState("");
	const isMe = account.id === me;
	const roleLabel = (role: string) =>
		role === "owner"
			? m.common.role.owner
			: role === "admin"
				? m.common.role.admin
				: m.common.role.member;
	const { deletes, blocks } = account.deletion;

	return (
		<li className="flex flex-wrap items-center gap-3 px-4 py-3">
			<Face name={account.name} id={account.id} size={28} />
			<div className="min-w-0 flex-1 space-y-0.5">
				<p className="flex flex-wrap items-center gap-1.5">
					<span className="truncate font-medium">{account.name}</span>
					{isMe && <Pill>{t.you}</Pill>}
					{account.serverAdmin && <Pill>{t.serverAdmin}</Pill>}
					{account.banned && <Pill tone="negative">{t.banned}</Pill>}
				</p>
				<p className="truncate text-muted-foreground">
					{account.email} · {account.emailVerified ? t.verified : t.notVerified}
				</p>
				<p className="text-muted-foreground">
					{t.joined} <RelativeTime iso={account.createdAt} /> ·{" "}
					{account.lastSeenAt ? (
						<>
							{t.lastSeen} <RelativeTime iso={account.lastSeenAt} />
						</>
					) : (
						t.neverSeen
					)}
				</p>
				<p className="text-muted-foreground">
					{account.workspaces.length === 0
						? t.noWorkspace
						: account.workspaces
								.map((w) => `${w.name} (${roleLabel(w.role).toLowerCase()})`)
								.join(", ")}
				</p>
				{account.banned && account.banReason && (
					<p className="text-negative">{t.bannedBecause(account.banReason)}</p>
				)}
				{!isMe && blocks.length > 0 && (
					<p className="text-muted-foreground">{t.blocked(names(blocks))}</p>
				)}
			</div>
			{!isMe && (
				<div className="flex flex-wrap gap-2">
					{account.banned ? (
						<ConfirmDialog
							trigger={
								<Button variant="outline" size="sm">
									{t.unban}
								</Button>
							}
							title={t.unbanTitle(account.email)}
							description={t.unbanDescription}
							confirmLabel={t.unbanConfirm}
							errorFallback={t.notUnbanned}
							onConfirm={async () => {
								await unbanAccountFn({ data: { userId: account.id } });
								toast.success(t.unbannedToast(account.email));
								await router.invalidate();
							}}
						/>
					) : (
						<ConfirmDialog
							trigger={
								<Button variant="outline" size="sm">
									{t.ban}
								</Button>
							}
							title={t.banTitle(account.email)}
							description={t.banDescription}
							confirmLabel={t.banConfirm}
							busyLabel={t.banning}
							errorFallback={t.notBanned}
							onConfirm={async () => {
								await banAccountFn({
									data: {
										userId: account.id,
										reason: reason.trim() || undefined,
									},
								});
								toast.success(t.bannedToast(account.email));
								setReason("");
								await router.invalidate();
							}}
						>
							<div className="space-y-2">
								<Label htmlFor={`ban-reason-${account.id}`}>
									{t.banReason}
								</Label>
								<Input
									id={`ban-reason-${account.id}`}
									value={reason}
									onChange={(event) => setReason(event.target.value)}
									maxLength={500}
									placeholder={t.banReasonPlaceholder}
								/>
							</div>
						</ConfirmDialog>
					)}
					{blocks.length > 0 ? (
						<Button
							variant="outline"
							size="sm"
							className="text-negative"
							disabled
						>
							{t.delete}
						</Button>
					) : (
						<ConfirmDialog
							trigger={
								<Button
									variant="outline"
									size="sm"
									className="text-negative hover:text-negative"
								>
									{t.delete}
								</Button>
							}
							title={t.deleteTitle(account.email)}
							description={
								<>
									{t.deleteDescription}
									{deletes.length > 0 && (
										<>
											{" "}
											<strong className="font-medium text-ink">
												{t.deletesWorkspaces(names(deletes))}
											</strong>
										</>
									)}
								</>
							}
							confirmName={account.email}
							confirmLabel={t.deleteConfirm}
							busyLabel={t.deleting}
							errorFallback={m.common.errors.couldNotDelete}
							onConfirm={async (confirmEmail) => {
								await deleteAccountFn({
									data: { userId: account.id, confirmEmail },
								});
								toast.success(t.deletedToast(account.email));
								await router.invalidate();
							}}
						/>
					)}
				</div>
			)}
		</li>
	);
}

function WorkspaceRow({ workspace }: { workspace: AdminWorkspace }) {
	const router = useRouter();
	const { m, number } = useI18n();
	const t = m.admin.workspaces;

	return (
		<li className="flex flex-wrap items-center gap-3 px-4 py-3">
			<span
				aria-hidden
				className="flex size-7 flex-none items-center justify-center rounded-md bg-ink text-xs font-semibold text-surface"
			>
				{workspace.name.slice(0, 1).toUpperCase()}
			</span>
			<div className="min-w-0 flex-1 space-y-0.5">
				<p className="truncate font-medium">{workspace.name}</p>
				<p className="truncate text-muted-foreground">
					{workspace.owner
						? `${workspace.owner.name} (${t.owner}) · ${workspace.owner.email}`
						: t.noOwner}
				</p>
				<p className="text-muted-foreground">
					{t.created} <RelativeTime iso={workspace.createdAt} /> ·{" "}
					<span className="num">
						{t.members(workspace.members)} · {t.projects(workspace.projects)} ·{" "}
						{m.common.reports(workspace.reports)} ·{" "}
						{t.screenshots(workspace.screenshots)} ·{" "}
						{m.workspace.usage.megabytes(
							number(workspace.storageBytes / (1024 * 1024), {
								maximumFractionDigits: workspace.storageBytes > 0 ? 1 : 0,
							}),
						)}
					</span>
				</p>
			</div>
			<ConfirmDialog
				trigger={
					<Button
						variant="outline"
						size="sm"
						className="text-negative hover:text-negative"
					>
						{t.delete}
					</Button>
				}
				title={t.deleteTitle(workspace.name)}
				description={t.deleteDescription(workspace.name)}
				confirmName={workspace.name}
				confirmLabel={t.deleteConfirm(workspace.name)}
				busyLabel={t.deleting}
				errorFallback={m.common.errors.couldNotDelete}
				onConfirm={async (confirmName) => {
					await deleteWorkspaceFn({
						data: { organizationId: workspace.id, confirmName },
					});
					toast.success(t.deletedToast(workspace.name));
					await router.invalidate();
				}}
			/>
		</li>
	);
}
