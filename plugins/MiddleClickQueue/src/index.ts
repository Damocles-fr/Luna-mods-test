import { Messager, Tracer, type LunaUnload } from "@luna/core";
import { MediaItem, redux } from "@luna/lib";

import { storage } from "./Settings";

export { Settings } from "./Settings";

export const { trace } = Tracer("[MiddleClickQueue]");
export const unloads = new Set<LunaUnload>();

// A track row in any of TIDAL's track lists (album, playlist, search, favourites, mix, artist top tracks...)
const TRACK_ROW = `[data-test="tracklist-row"], div[role="row"], div[class*="tableRow"]`;
const MIDDLE_BUTTON = 1;
// How long TIDAL gets to show its own "Added to queue" message before we show ours
const TIDAL_MESSAGE_WAIT_MS = 800;

type ItemId = redux.ItemId;
type Context = { type: string; id?: string };

const getReactFiber = (element: Element): any => {
  const key = Object.keys(element).find((name) =>
    name.startsWith("__reactFiber$"),
  );
  return key === undefined ? undefined : (element as any)[key];
};

// A track (or video) has a track number, which albums, playlists and artists don't
const asTrackId = (value: any): ItemId | undefined => {
  if (value === null || typeof value !== "object" || !("trackNumber" in value))
    return undefined;
  return typeof value.id === "number" || typeof value.id === "string"
    ? value.id
    : undefined;
};

const trackIdFromProps = (props: any): ItemId | undefined =>
  asTrackId(props.track) ??
  asTrackId(props.mediaItem?.item) ??
  asTrackId(props.mediaItem) ??
  asTrackId(props.item?.item) ??
  asTrackId(props.item) ??
  asTrackId(props.data?.track) ??
  asTrackId(props.row?.original);

const findTrackId = (row: HTMLElement): ItemId | undefined => {
  const fromAttribute = row.getAttribute("data-track-id");
  if (fromAttribute) return fromAttribute;

  const trackLink = row.querySelector<HTMLAnchorElement>(`a[href*="/track/"]`);
  const fromLink = trackLink?.href.match(/\/track\/(\d+)/)?.[1];
  if (fromLink) return fromLink;

  let fiber = getReactFiber(row);
  for (let depth = 0; fiber && depth < 30; depth++, fiber = fiber.return) {
    const id = fiber.memoizedProps && trackIdFromProps(fiber.memoizedProps);
    if (id !== undefined) return id;
  }
  return undefined;
};

// Where the track list comes from (playlist, album...), passed on to TIDAL like its own "Add to queue" does
const findContext = (row: HTMLElement): Context => {
  let fiber = getReactFiber(row);
  for (let depth = 0; fiber && depth < 10; depth++, fiber = fiber.return) {
    const props = fiber.memoizedProps;
    if (typeof props?.contextType === "string" && props.contextType !== "") {
      return props.contextId == null
        ? { type: props.contextType }
        : { type: props.contextType, id: String(props.contextId) };
    }
  }
  return { type: "UNKNOWN" };
};

const queueUids = () =>
  new Set(
    (redux.store.getState().playQueue?.elements ?? []).map(
      (element: { uid: unknown }) => String(element.uid),
    ),
  );

const waitForTidalMessage = () =>
  new Promise<boolean>((resolve) => {
    let shown = false;
    const stop = redux.intercept(
      [
        "message/MESSAGE_INFO",
        "message/MESSAGE_WARN",
        "message/MESSAGE_ERROR",
        "message/MEDIA_NOT_PLAYABLE",
      ],
      unloads,
      () => {
        shown = true;
      },
    );
    setTimeout(() => {
      stop();
      resolve(shown);
    }, TIDAL_MESSAGE_WAIT_MS);
  });

const addToEndOfQueue = async (row: HTMLElement) => {
  const id = findTrackId(row);
  if (id === undefined) {
    trace.warn(
      "Impossible de trouver le titre de cette ligne, rien n'a été ajouté",
      row,
    );
    return;
  }
  try {
    // TIDAL only queues tracks it has loaded, the ones on the page usually are
    if (redux.store.getState().content?.mediaItems?.[String(id)] === undefined)
      await MediaItem.fromId(id);

    const before = queueUids();
    const tidalMessage = waitForTidalMessage();
    redux.actions["playQueue/ADD_MEDIA_ITEMS_TO_QUEUE"]({
      mediaItemIds: [id],
      position: "last",
      sourceContext: findContext(row) as any,
    });

    const tidalShowedMessage = await tidalMessage;
    const added = [...queueUids()].some((uid) => !before.has(uid));
    if (tidalShowedMessage) return;
    if (!added)
      Messager.Warn("Ce titre n'a pas pu être ajouté à la file d'attente");
    else if (storage.notify) Messager.Info("Ajouté à la file d'attente");
  } catch (err) {
    trace.err.withContext("ajout à la file d'attente")(err);
  }
};

const trackRowOf = (event: MouseEvent) => {
  if (event.button !== MIDDLE_BUTTON || !(event.target instanceof Element))
    return undefined;
  return event.target.closest<HTMLElement>(TRACK_ROW) ?? undefined;
};

// Stops Windows' middle click autoscroll from starting on a track row
const onMouseDown = (event: MouseEvent) => {
  if (trackRowOf(event)) event.preventDefault();
};
const onAuxClick = (event: MouseEvent) => {
  const row = trackRowOf(event);
  if (row === undefined) return;
  event.preventDefault();
  event.stopPropagation();
  addToEndOfQueue(row);
};

document.addEventListener("mousedown", onMouseDown, true);
document.addEventListener("auxclick", onAuxClick, true);
unloads.add(() => {
  document.removeEventListener("mousedown", onMouseDown, true);
  document.removeEventListener("auxclick", onAuxClick, true);
});
