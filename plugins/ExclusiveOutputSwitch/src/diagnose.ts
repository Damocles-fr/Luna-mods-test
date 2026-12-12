import { BUTTON_CLASS, NATIVE } from "./button";
import { events, player, state, target } from "./output";
import { storage } from "./storage";

const MAX_TEXT = 60;

const short = (text: string) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text);

const describeElement = (element: Element) => {
	const attributes = [...element.attributes]
		.filter(({ name }) => ["class", "id", "role", "title", "type"].includes(name) || name.startsWith("data-") || name.startsWith("aria-"))
		.map(({ name, value }) => `${name}="${short(value.replace(/\n/g, " | "))}"`);
	const { width, height } = element.getBoundingClientRect();
	return `<${element.tagName.toLowerCase()}${attributes.length > 0 ? " " + attributes.join(" ") : ""}> ${Math.round(width)}x${Math.round(height)}`;
};

/** What the plugin sees of TIDAL's outputs and of the player bar, to share when something doesn't work */
export const diagnose = () => {
	const p = player();
	const device = target();
	const lines = [
		"Exclusive Output Switch diagnostic",
		`TIDAL: ${navigator.userAgent}`,
		`Settings: ${JSON.stringify({ ...storage })}`,
		"",
		`State: ${state()}, target: ${device ? `${device.name} (${device.id})` : "none"}`,
		`Active output: ${p.activeDeviceId}, mode: ${p.activeDeviceMode}`,
		`Remembered modes: ${JSON.stringify(p.desiredDeviceMode)}`,
		"Outputs:",
		...p.devices.map(
			(d) => `  ${d.name} | id ${d.id} | type ${d.type ?? "-"} | native ${d.nativeDeviceId ?? "-"} | volume ${d.controllableVolume ?? "-"}`,
		),
	];

	lines.push("", "Player bar:");
	const native = document.querySelector(NATIVE);
	if (!native) lines.push(`  ${NATIVE} not found`);
	else {
		lines.push(`  Sound output button: ${describeElement(native)}`, "  Buttons in its row:");
		for (const sibling of native.parentElement?.children ?? []) lines.push(`    ${describeElement(sibling)}`);
	}
	const button = document.querySelector(`.${BUTTON_CLASS}`);
	lines.push(`  Our button: ${button ? describeElement(button) : "not in the page"}`);

	lines.push("", "Recent events:", ...(events.length > 0 ? events.map((event) => `  ${event}`) : ["  none"]));
	return lines.join("\n");
};
