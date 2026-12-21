// While the keyboard is up, the box being typed in and the button under it stay
// in sight, on every screen with text boxes. Before, the keyboard covered the
// boxes below the one in use and the button that sends the form, and only a
// person who thought of scrolling found them (Asaf, 2026-12-20, from the live
// app: "the kebord hide the buttons").
//
// How: a screen's scrolling content is a KeyboardScroll. Its buttons tell it
// where they are, and a box tells it when it is being typed in. It then scrolls
// just far enough for the form's button to sit above the keyboard: the first
// main button under the box, or when there is none, the first button under it,
// so it sits above the keyboard, but never so far that the box and its
// name leave the top: when both can't fit, the box wins. It asks again when the
// keyboard has opened and when the screen has shrunk for it, so a slow keyboard
// is caught too.
//
// The same file is in mobile-runner/src/components/keyboard.tsx.

// React, and the phone's keyboard, text boxes and scrolling list.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  Keyboard,
  ScrollView,
  TextInput,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type ScrollViewProps,
  type ViewInstance,
} from "react-native";

// Room left under the button, and over the box for its name, in points.
const UNDER_BUTTON = 16;
const OVER_BOX = 44;

// Where something is on the screen, top to bottom.
type Span = { top: number; bottom: number };
type Measurable = {
  measureInWindow: (
    done: (x: number, y: number, width: number, height: number) => void,
  ) => void;
};
function spanOf(node: unknown): Promise<Span | null> {
  return new Promise((resolve) => {
    const measurable = node as Measurable | null;
    if (!measurable?.measureInWindow) return resolve(null);
    measurable.measureInWindow((_x, y, _width, height) =>
      resolve(height > 0 ? { top: y, bottom: y + height } : null),
    );
  });
}

// What a KeyboardScroll offers the buttons and boxes inside it.
type Room = {
  // A button says where it is and whether it is a main one; the function it
  // gets back forgets it.
  button: (ref: RefObject<ViewInstance | null>, main: boolean) => () => void;
  // A box was just put in use.
  typing: () => void;
  // A box was left.
  done: () => void;
};
const RoomContext = createContext<Room | null>(null);

// For a button: tells the KeyboardScroll around it, if any, where it is.
export function useFormButton(
  ref: RefObject<ViewInstance | null>,
  main: boolean,
) {
  const room = useContext(RoomContext);
  useEffect(
    () => (room ? room.button(ref, main) : undefined),
    [room, ref, main],
  );
}

// Whether the keyboard is up now. A form too tall for the room above the
// keyboard (the bank's Loans and Edit profile) moves its button into the bar
// under its list while it is, so the button never hides under the keyboard.
export function useKeyboardUp(): boolean {
  const [up, setUp] = useState(Keyboard.isVisible());
  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", () => setUp(true));
    const hidden = Keyboard.addListener("keyboardDidHide", () => setUp(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return up;
}

// For a text box: what to call when it is put in use and when it is left.
export function useTypingBox() {
  const room = useContext(RoomContext);
  return useMemo(
    () => ({ typing: () => room?.typing(), done: () => room?.done() }),
    [room],
  );
}

// A ScrollView that keeps the box in use and its form's button above the
// keyboard. It takes everything a ScrollView takes.
export function KeyboardScroll({
  onScroll,
  onLayout,
  children,
  ...rest
}: ScrollViewProps) {
  const list = useRef<ScrollViewInstance>(null);
  // How far the list is scrolled, the buttons in it, and the box in use.
  const offset = useRef(0);
  const buttons = useRef(new Map<RefObject<ViewInstance | null>, boolean>());
  const box = useRef<unknown>(null);

  // Scroll so the box and the form's button are both in sight; with no button,
  // the box alone.
  const reveal = useCallback(async () => {
    const keyboard = Keyboard.metrics();
    const inUse = TextInput.State.currentlyFocusedInput();
    // Only for a box of this list, while it is in use with the keyboard up.
    if (!keyboard || !Keyboard.isVisible() || !inUse || inUse !== box.current)
      return;
    const frame = await spanOf(list.current?.getNativeScrollRef());
    const typing = await spanOf(inUse);
    if (!frame || !typing) return;
    // The form's button: the first main one under the box, or else the first.
    let main: Span | null = null;
    let any: Span | null = null;
    for (const [ref, isMain] of buttons.current) {
      const span = await spanOf(ref.current);
      if (!span || span.top < typing.bottom) continue;
      if (!any || span.top < any.top) any = span;
      if (isMain && (!main || span.top < main.top)) main = span;
    }
    // With no button under it, the box itself must still be whole in sight
    // (above a bar under the list, too).
    const bottom = (main ?? any)?.bottom ?? typing.bottom;
    // The bottom of what can be seen: the keyboard's top, or the list's end.
    const seen = Math.min(frame.bottom, keyboard.screenY);
    const down = Math.min(
      bottom + UNDER_BUTTON - seen,
      typing.top - OVER_BOX - frame.top,
    );
    if (down >= 1)
      list.current?.scrollTo({ y: offset.current + down, animated: true });
  }, []);

  // The keyboard has opened: make room.
  useEffect(() => {
    const opened = Keyboard.addListener("keyboardDidShow", () => void reveal());
    return () => opened.remove();
  }, [reveal]);

  const room = useMemo<Room>(
    () => ({
      button: (ref, main) => {
        buttons.current.set(ref, main);
        return () => buttons.current.delete(ref);
      },
      typing: () => {
        box.current = TextInput.State.currentlyFocusedInput();
        void reveal();
      },
      done: () => {
        box.current = null;
      },
    }),
    [reveal],
  );

  return (
    <RoomContext.Provider value={room}>
      <ScrollView
        ref={list}
        scrollEventThrottle={16}
        {...rest}
        onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
          offset.current = event.nativeEvent.contentOffset.y;
          onScroll?.(event);
        }}
        onLayout={(event: LayoutChangeEvent) => {
          // The list shrinks once the keyboard is in: room again.
          void reveal();
          onLayout?.(event);
        }}
      >
        {children}
      </ScrollView>
    </RoomContext.Provider>
  );
}
