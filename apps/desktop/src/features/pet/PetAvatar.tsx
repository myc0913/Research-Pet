import type { CSSProperties } from "react";
import { usePersona } from "./PersonaContext";
import { resolveMiniPetVisualState } from "./petStateVisual";
import { PetVisualRenderer } from "./PetVisualRenderer";
import { getPersonaSkin } from "./copywriting";
import type { PetTaskState, PetSkin } from "./personaTypes";

/** Pet surface layout contract — Phase 5-D0.4-A3, A4.
 *
 *  PetVisualRenderer is layout-neutral (renders the image/glyph only).
 *  PetAvatar owns surface layout intent via the `layout` prop.
 *
 *  Variants:
 *  - `inline-tight` (default): icon sits inline next to text in a flex row.
 *    Used in narration rows like "咕咕说", answer pet messages, etc.
 *    CSS: inline-flex + flexShrink:0 so icon stays close to text.
 *
 *  - `row-centered`: icon above text in a centered status block.
 *    Used in generating/loading states where parent has textAlign:center.
 *    CSS: inline-flex so text-align center on parent centers the icon.
 *
 *  - `home-centered`: large centered mascot on home page.
 *    Used via PetPanel which provides justify-content:center.
 *    CSS: inline-flex (parent handles centering).
 */
export type PetAvatarLayout =
  | "inline-tight"
  | "row-centered"
  | "home-centered";

const LAYOUT_STYLE: Record<PetAvatarLayout, CSSProperties> = {
  "inline-tight": { display: "inline-flex", flexShrink: 0 },
  "row-centered": { display: "inline-flex" },
  "home-centered": { display: "inline-flex" },
};

interface PetAvatarProps {
  /** Pet task state for visual. Defaults to "idle". */
  state?: PetTaskState;
  /** Size in pixels. Default 32. */
  size?: number;
  /** Additional CSS class. */
  className?: string;
  /** Surface layout variant. Defaults to "inline-tight". */
  layout?: PetAvatarLayout;
  /** Specific persona ID for visual resolution.
   *  When provided, resolves that persona's skin directly
   *  (used in selectors to show per-option visuals).
   *  When omitted, uses the active persona from PersonaContext. */
  personaId?: string;
}

export function PetAvatar({
  state = "idle",
  size = 32,
  className,
  layout = "inline-tight",
  personaId,
}: PetAvatarProps) {
  const ctxSkin = usePersona().skin;
  const skin: PetSkin = personaId ? getPersonaSkin(personaId) : ctxSkin;
  const visualState = resolveMiniPetVisualState(state, skin);

  return (
    <span data-pet-layout={layout} style={{ display: "contents" }}>
      <PetVisualRenderer
        visualState={visualState}
        size={size}
        className={className}
        style={LAYOUT_STYLE[layout]}
      />
    </span>
  );
}
