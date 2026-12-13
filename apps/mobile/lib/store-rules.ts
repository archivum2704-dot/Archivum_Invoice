import { Platform } from "react-native";

/**
 * App Store (guideline 3.1.1 / 3.1.3): the iOS app sells nothing, so it must
 * not show prices of digital plans, nor tell people to upgrade or to go to
 * the website to pay. Plans are only managed on the web. Android keeps its
 * current texts; Google Play has not objected to them.
 */
export const HIDE_PURCHASE_HINTS = Platform.OS === "ios";
