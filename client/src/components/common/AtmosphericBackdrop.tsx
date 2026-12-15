import React from "react";

interface AtmosphericBackdropProps {
  image?: string;
}

/**
 * Nền toàn trang phủ sương mờ điện ảnh (Cinematic Vietnamese Atmospheric Backdrop)
 * Đồng bộ xuyên suốt các màn hình con theo skill tripmate-vietnam-editorial.
 */
export const AtmosphericBackdrop: React.FC<AtmosphericBackdropProps> = ({
  image = "/images/fallbacks/mountain-north.jpg",
}) => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-forest-950"
    >
      <img
        src={image}
        alt=""
        className="h-full w-full scale-110 object-cover object-center"
        style={{ filter: "blur(28px) saturate(0.82) brightness(0.74)" }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(16, 40, 34, 0.56) 0%, rgba(14, 34, 28, 0.68) 48%, rgba(11, 27, 22, 0.82) 100%)",
        }}
      />
    </div>
  );
};
