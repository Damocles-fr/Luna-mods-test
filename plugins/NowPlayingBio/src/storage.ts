import { ReactiveStore } from "@luna/core";

export type TextSize = "small" | "normal" | "large" | "xlarge";
export type PictureSize = "small" | "medium" | "large" | "xlarge";

/** Artist picture sizes, in pixels */
export const PICTURE_SIZES: Record<PictureSize, number> = { small: 112, medium: 160, large: 224, xlarge: 320 };

export const storage = await ReactiveStore.getPluginStorage("NowPlayingBio", {
	/** Size of the biography's text */
	textSize: "large" as TextSize,
	/** Show the artist's picture above the biography */
	showPicture: true,
	/** Size of the artist's picture */
	pictureSizeName: "medium" as PictureSize,
	/** Open Now Playing on Bio again when it was left on Bio */
	rememberBio: true,
	/** Bio was showing when Now Playing was last closed */
	bioOpen: false,
});
