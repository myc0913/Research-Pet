import type { CSSProperties } from "react";
import type { MiniPetVisualState } from "./personaTypes";
import { getPetImageCalibration } from "./petVisualAssets";

interface PetVisualRendererProps {
  visualState: MiniPetVisualState;
  size: number;
  className?: string;
  style?: CSSProperties;
}

const IMAGE_READABILITY_FILTER =
  "drop-shadow(0 0 3px rgba(255,246,218,0.5)) drop-shadow(0 6px 14px rgba(0,0,0,0.36))";

/** CSS-only opacity transition shared by image and glyph modes. */
const TRANSITION_STYLE: CSSProperties = {
  transition: "opacity 0.35s ease, transform 0.35s ease",
};

export function PetVisualRenderer({
  visualState,
  size,
  className,
  style,
}: PetVisualRendererProps) {
  const calib = getPetImageCalibration(visualState.state);

  const wrapperStyle: CSSProperties = {
    position: "relative",
    zIndex: 1,
    width: `${size}px`,
    height: `${size}px`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
    lineHeight: 0,
    transformOrigin: "center bottom",
    ...TRANSITION_STYLE,
    ...style,
  };

  if (visualState.visualMode === "image" && visualState.imageSrc) {
    return (
      <div
        data-testid={visualState.testId}
        data-pet-visual-mode="image"
        data-pet-asset-id={visualState.imageAssetId}
        data-pet-image-dedicated={visualState.imageIsDedicated ? "true" : "false"}
        aria-label={visualState.ariaLabel}
        style={wrapperStyle}
        className={className}
      >
        <img
          data-testid="gugu-png-pet-asset"
          src={visualState.imageSrc}
          alt={visualState.imageAlt ?? visualState.ariaLabel}
          draggable={false}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            display: "block",
            background: "transparent",
            pointerEvents: "none",
            userSelect: "none",
            filter: IMAGE_READABILITY_FILTER,
            ...TRANSITION_STYLE,
            transform: `scale(${calib.scale}) translateY(${calib.translateY}px)`,
          }}
        />
      </div>
    );
  }

  return (
    <div
      data-testid={visualState.testId}
      data-pet-visual-mode="glyph"
      aria-label={visualState.ariaLabel}
      style={{
        ...wrapperStyle,
        fontSize: `${size}px`,
        lineHeight: 1,
        filter: "drop-shadow(0 5px 14px rgba(0,0,0,0.36))",
      }}
      className={className}
    >
      {visualState.glyph}
    </div>
  );
}
