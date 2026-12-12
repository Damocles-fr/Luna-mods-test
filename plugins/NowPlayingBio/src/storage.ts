import { ReactiveStore } from "@luna/core";

export type TextSize = "small" | "normal" | "large" | "xlarge";

export const storage = await ReactiveStore.getPluginStorage("NowPlayingBio", {
	/** Size of the biography's text */
	textSize: "large" as TextSize,
	/** Show the artist's picture above the biography */
	showPicture: true,
	/** Size of the artist's picture, in pixels */
	pictureSize: 112,
	/** Open Now Playing on Bio again when it was left on Bio */
	rememberBio: true,
	/** Bio was showing when Now Playing was last closed */
	bioOpen: false,
});
