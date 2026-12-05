import { pluralizer } from "../../format";
import type { admin as en } from "../en/admin";

const p = pluralizer("fr");

export const admin: typeof en = {
	title: "Administration du serveur",
	description:
		"Tous les comptes et espaces de travail de ce serveur. Seuls ses administrateurs voient cette page.",
	tabs: {
		label: "Que lister",
		accounts: "Comptes",
		workspaces: "Espaces de travail",
	},
	searchAccounts: "Rechercher par nom ou e-mail",
	searchWorkspaces: "Rechercher par nom, adresse ou e-mail d'un membre",
	clearSearch: "Effacer",
	range: (from, to, total) => `${from}–${to} sur ${total}`,
	previous: "Précédent",
	next: "Suivant",
	pagination: "Pages",
	empty: "Rien pour l'instant.",
	noMatch: "Rien ne correspond à cette recherche.",
	accounts: {
		you: "Vous",
		serverAdmin: "Admin du serveur",
		banned: "Banni",
		bannedBecause: (reason) => `Banni : ${reason}`,
		verified: "e-mail vérifié",
		notVerified: "e-mail non vérifié",
		joined: "inscrit",
		lastSeen: "vu",
		neverSeen: "aucune session",
		noWorkspace: "Aucun espace de travail",
		ban: "Bannir",
		banTitle: (email) => `Bannir ${email} ?`,
		banDescription:
			"La personne est déconnectée aussitôt et ne peut plus se connecter. Les jetons d'API qu'elle a créés et les applications MCP qu'elle a connectées cessent de fonctionner. Rien n'est supprimé : vous pourrez lever le bannissement plus tard.",
		banReason: "Motif (facultatif, visible des seuls admins)",
		banReasonPlaceholder: "Signalements indésirables",
		banConfirm: "Bannir le compte",
		banning: "Bannissement…",
		bannedToast: (email) => `${email} est banni`,
		notBanned: "Non banni",
		unban: "Lever le bannissement",
		unbanTitle: (email) => `Lever le bannissement de ${email} ?`,
		unbanDescription:
			"La personne peut se connecter de nouveau, et ses jetons d'API et applications MCP fonctionnent de nouveau.",
		unbanConfirm: "Lever le bannissement",
		unbannedToast: (email) => `${email} peut se connecter de nouveau`,
		notUnbanned: "Bannissement non levé",
		delete: "Supprimer",
		deleteTitle: (email) => `Supprimer ${email} ?`,
		deleteDescription:
			"Le compte est supprimé avec ses sessions, son mot de passe et ses adhésions, et les jetons d'API qu'il a créés sont révoqués. Cette action est irréversible.",
		deletesWorkspaces: (names) =>
			`Supprimés avec lui, car personne d'autre n'y est, avec tous leurs projets, signalements et captures d'écran : ${names}.`,
		blocked: (names) =>
			`Suppression impossible tant que ce compte est le seul propriétaire d'espaces de travail utilisés par d'autres personnes : ${names}. Supprimez-les d'abord dans Espaces de travail.`,
		deleteConfirm: "Supprimer le compte",
		deleting: "Suppression…",
		deletedToast: (email) => `${email} a été supprimé`,
	},
	workspaces: {
		owner: "propriétaire",
		noOwner: "Aucun propriétaire",
		created: "créé",
		members: (count) => p(count, { one: "# membre", other: "# membres" }),
		projects: (count) => p(count, { one: "# projet", other: "# projets" }),
		screenshots: (count) =>
			p(count, { one: "# capture d'écran", other: "# captures d'écran" }),
		delete: "Supprimer",
		deleteTitle: (name) => `Supprimer l'espace de travail ${name} ?`,
		deleteDescription: (name) =>
			`Chaque projet de ${name} est supprimé avec ses tickets, signalements, conversations et captures d'écran, puis l'espace de travail avec ses invitations et ses jetons d'API. Ses membres gardent leur compte. Cette action est irréversible.`,
		deleteConfirm: (name) => `Supprimer ${name}`,
		deleting: "Suppression…",
		deletedToast: (name) => `${name} a été supprimé`,
	},
};
