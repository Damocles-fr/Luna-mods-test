import { componentFibers, MAX_ELEMENT_DEPTH, type Target } from "./find";

// Keeps the report small enough to paste: values are summarised, never dumped whole
const MAX_KEYS = 25;
const MAX_TEXT = 60;
const MAX_REPORT = 30_000;

const short = (text: string) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text);

const describeValue = (value: unknown, nested = true): string => {
	if (value === null || value === undefined) return String(value);
	if (typeof value === "string") return JSON.stringify(short(value));
	if (typeof value === "number" || typeof value === "boolean") return String(value);
	if (typeof value === "function") return "fn";
	if (Array.isArray(value)) return `array(${value.length})${nested && value.length > 0 ? ` of ${describeValue(value[0], false)}` : ""}`;
	if (typeof value === "object") {
		if ("$$typeof" in value) return "ReactElement";
		if (value instanceof Element) return `<${value.tagName.toLowerCase()}>`;
		const keys = Object.keys(value);
		if (!nested) return `{${keys.slice(0, MAX_KEYS).join(",")}}`;
		const fields = keys.slice(0, MAX_KEYS).map((key) => `${key}: ${describeValue((value as any)[key], false)}`);
		return `{ ${fields.join(", ")}${keys.length > MAX_KEYS ? ", …" : ""} }`;
	}
	return typeof value;
};

const describeElement = (element: Element) => {
	const attributes = [...element.attributes]
		.filter(({ name }) => name === "class" || name === "href" || name === "role" || name.startsWith("data-") || name.startsWith("aria-label"))
		.map(({ name, value }) => `${name}="${short(value)}"`);
	return `<${element.tagName.toLowerCase()}${attributes.length > 0 ? " " + attributes.join(" ") : ""}>`;
};

const componentName = (fiber: any) => {
	const type = fiber.type;
	if (typeof type === "string") return type;
	return type?.displayName ?? type?.name ?? type?.render?.name ?? type?.type?.name ?? "anonymous";
};

/** What the plugin sees around a middle click: the elements up from the click and the props of the components that rendered them */
export const diagnose = (clicked: Element, target: Target | undefined) => {
	const lines = [
		`Middle Click Queue diagnostic`,
		`page: ${location.pathname}`,
		`found: ${target ? `${target.kind} ${target.id}` : "nothing"}`,
		"",
	];
	for (let element: Element | null = clicked, depth = 0; element && depth < MAX_ELEMENT_DEPTH; element = element.parentElement, depth++) {
		lines.push(`${depth}. ${describeElement(element)}`);
		for (const fiber of componentFibers(element)) {
			const props = fiber.memoizedProps;
			if (typeof fiber.type === "string" || props === null || typeof props !== "object") continue;
			const fields = Object.keys(props)
				.filter((key) => key !== "children")
				.slice(0, MAX_KEYS)
				.map((key) => `${key}: ${describeValue(props[key])}`);
			if (fields.length > 0) lines.push(`   ${componentName(fiber)} ${fields.join(" | ")}`);
		}
	}
	const report = lines.join("\n");
	return report.length > MAX_REPORT ? `${report.slice(0, MAX_REPORT)}\n…` : report;
};
