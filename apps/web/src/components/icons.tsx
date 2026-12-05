/**
 * Every icon of the dashboard, in one place: Phosphor, regular weight. The
 * active item of the navigation takes the filled version (`weight="fill"`).
 *
 * Import icons from here, never from @phosphor-icons/react or another set:
 * the family then changes in this one file. The names say what the icon
 * stands for in Tattle (most kept from the lucide set used before); the
 * Phosphor icon is the one after `as`. A new icon is added here, with a name
 * by meaning.
 *
 * To add one: find it on https://phosphoricons.com, export it below as
 * `<PhosphorName>Icon as <Meaning>Icon` (keep the list sorted), and import
 * the meaning from `#/components/icons`. components.json names Phosphor as
 * shadcn's icon library, so `shadcn add` writes Phosphor icons too: move the
 * imports of a component it adds to this file.
 */

export type { Icon, IconProps, IconWeight } from "@phosphor-icons/react";
export {
	/** Try again, rotate a secret. */
	ArrowClockwiseIcon as RefreshCwIcon,
	ArrowLeftIcon,
	/** One thing leads to another: a duplicate to its original. */
	ArrowRightIcon,
	/** Open in a new tab. */
	ArrowSquareOutIcon as ExternalLinkIcon,
	/** Sort a list. */
	ArrowsDownUpIcon as SortIcon,
	/** Open the full issue. */
	ArrowsOutSimpleIcon as MaximizeIcon,
	BellIcon,
	BugIcon,
	/** Capture the screen (the widget's preview). */
	CameraIcon,
	CaretDownIcon as ChevronDownIcon,
	CaretRightIcon as ChevronRightIcon,
	CaretUpDownIcon as ChevronsUpDownIcon,
	CaretUpIcon as ChevronUpIcon,
	/** Overview. */
	ChartBarIcon as ChartColumnIcon,
	/** A conversation with the person who reported. */
	/** The widget's button: a speech bubble (its preview). */
	ChatCircleDotsIcon as BubbleIcon,
	ChatCircleIcon as MessageCircleIcon,
	CheckCircleIcon as CircleCheckIcon,
	CheckIcon,
	CircleIcon,
	/** Something in progress (toasts). */
	CircleNotchIcon as SpinnerIcon,
	/** Regressed: a done bug came back. */
	ClockCounterClockwiseIcon as HistoryIcon,
	CopyIcon,
	/** A probable duplicate. */
	CopySimpleIcon as DuplicateIcon,
	DownloadSimpleIcon as DownloadIcon,
	/** Show a password. */
	EyeIcon,
	/** Hide a password. */
	EyeSlashIcon as EyeOffIcon,
	/** Filter a list. */
	FunnelSimpleIcon as FilterIcon,
	/** Project settings. */
	GearSixIcon as SettingsIcon,
	GitMergeIcon as MergeIcon,
	GitPullRequestIcon,
	/** An allowed site. */
	GlobeIcon,
	/** The server's admin page. */
	HardDrivesIcon as ServerIcon,
	ImageBrokenIcon as ImageOffIcon,
	/** A screenshot. */
	ImageIcon,
	InfoIcon,
	LightbulbIcon,
	/** Issues. */
	ListBulletsIcon as ListIcon,
	/** The phone menu. */
	ListIcon as MenuIcon,
	/** Find similar issues by their words. */
	ListMagnifyingGlassIcon as TextSearchIcon,
	MagnifyingGlassIcon as SearchIcon,
	/** The theme follows the system. */
	MonitorIcon,
	MoonIcon,
	/** A release (app version). */
	PackageIcon,
	PaperPlaneRightIcon as SendIcon,
	PencilSimpleIcon as PencilIcon,
	PlusIcon,
	/** An agent. */
	RobotIcon as BotIcon,
	ShieldIcon,
	SignOutIcon as LogOutIcon,
	/** A suggestion from the workspace's AI. */
	SparkleIcon as SparklesIcon,
	SunIcon,
	TagIcon,
	/** Console errors. */
	TerminalWindowIcon as TerminalIcon,
	TranslateIcon as LanguagesIcon,
	TrashIcon,
	/** Triage. */
	TrayIcon as InboxIcon,
	/** Someone who did not give a name. */
	UserIcon,
	UserMinusIcon as UserRoundXIcon,
	UsersIcon,
	WarningIcon as TriangleAlertIcon,
	WarningOctagonIcon as OctagonXIcon,
	/** Failed requests. */
	WifiSlashIcon as WifiOffIcon,
	XIcon,
} from "@phosphor-icons/react";
