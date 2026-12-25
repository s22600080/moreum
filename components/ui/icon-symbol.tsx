import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { SymbolViewProps, SymbolWeight } from "expo-symbols";
import { ComponentProps } from "react";
import { type ColorValue, type StyleProp, type TextStyle } from "react-native";

type IconMapping = Partial<
  Record<
    Extract<SymbolViewProps["name"], string>,
    ComponentProps<typeof MaterialIcons>["name"]
  >
>;
export type IconSymbolName = keyof typeof MAPPING;
type MaterialIconColor = ComponentProps<typeof MaterialIcons>["color"];

const MAPPING = {
  "house.fill": "home",
  "book.closed.fill": "menu-book",
  "clock.fill": "history",
  "heart.fill": "favorite",
  "paperplane.fill": "send",
  "chevron.left.forwardslash.chevron.right": "code",
  "chevron.right": "chevron-right",
  "chevron.left": "chevron-left",
  "chevron.down": "keyboard-arrow-down",
  "chevron.up": "keyboard-arrow-up",
  "sparkles": "auto-awesome",
  "photo.on.rectangle": "collections",
  "square.and.arrow.up": "ios-share",
  "checkmark": "check",
  "xmark": "close",
  "arrow.uturn.backward": "undo",
  "lock.fill": "lock",
  "sun.max.fill": "light-mode",
  "moon.fill": "dark-mode",
  "phone.fill": "phone",
  "doc.on.doc": "content-copy",
  "trash": "delete-outline",
  "plus": "add",
  "eye.fill": "visibility",
  "shuffle": "shuffle",
  "cloud.fill": "cloud-done",
  "icloud.slash": "cloud-off",
  "pencil": "edit",
  "leaf.fill": "spa",
  "hand.raised.fill": "front-hand",
} satisfies IconMapping;

export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
  size?: number;
  color: ColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  return (
    <MaterialIcons
      color={color as MaterialIconColor}
      size={size}
      name={MAPPING[name]}
      style={style}
    />
  );
}
