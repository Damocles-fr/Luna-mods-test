/** Where the lowercase letters of a text sit, to line up things next to a title by eye rather than by box */

let context: CanvasRenderingContext2D | null | undefined;

const firstText = (element: Element) => {
	const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
		acceptNode: (node) => ((node.textContent ?? "").trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
	});
	return walker.nextNode() as Text | null;
};

/** Height (in the page, px) of the middle of the lowercase letters on the element's first line of text */
export const lowercaseMiddle = (element: Element) => {
	const text = firstText(element);
	if (!text?.parentElement) return undefined;
	const range = document.createRange();
	range.selectNodeContents(text);
	const box = range.getClientRects()[0];
	if (!box || box.height === 0) return undefined;
	context ??= document.createElement("canvas").getContext("2d");
	if (!context) return box.top + box.height / 2;
	const style = getComputedStyle(text.parentElement);
	context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
	const metrics = context.measureText("x");
	const ascent = metrics.fontBoundingBoxAscent;
	const descent = metrics.fontBoundingBoxDescent;
	if (!(ascent + descent > 0)) return box.top + box.height / 2;
	// The text's box spans the font's ascent and descent: the baseline sits at the ascent
	const scale = box.height / (ascent + descent);
	return box.top + (ascent - metrics.actualBoundingBoxAscent / 2) * scale;
};
