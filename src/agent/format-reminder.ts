import type { Message } from "@earendil-works/pi-ai";

const REPEAT_LIMIT = 2;

const BUILTIN_FORMATS: Readonly<Record<string, string>> = {
	quiz: "multiple choice", probe: "multiple choice",
	explain: "free recall", recall: "free recall",
};

type GradedQuestionType = {
	readonly label: string;
	readonly gradeAnswer?: unknown;
	readonly probe?: { readonly toolName: string };
	readonly teach?: { readonly toolName: string };
};

/** Tool name → format name for every graded question tool, across both phases. */
export function gradedFormats(plugins: readonly GradedQuestionType[] = []): ReadonlyMap<string, string> {
	const formats = new Map(Object.entries(BUILTIN_FORMATS));
	for (const type of plugins) {
		if (!type.gradeAnswer) continue;
		for (const variant of [type.probe, type.teach]) if (variant) formats.set(variant.toolName, type.label.toLowerCase());
	}
	return formats;
}

/** Mixed quizzing: once graded questions repeat a format, say so on the answer, where the next format is chosen.
 *  Applied to the model's view only and derived from history alone, so the record is unchanged and replays are stable. */
export function withFormatReminders(messages: Message[], formats: ReadonlyMap<string, string>): Message[] {
	let last: string | undefined, streak = 0;
	return messages.map((message) => {
		if (message.role !== "toolResult" || message.isError) return message;
		const format = formats.get(message.toolName);
		if (!format) return message;
		streak = format === last ? streak + 1 : 1;
		last = format;
		if (streak < REPEAT_LIMIT) return message;
		const text = `The last ${streak} graded questions were ${format}. Use a different format next unless this one is clearly the best fit.`;
		return { ...message, content: [...message.content, { type: "text" as const, text }] };
	});
}
