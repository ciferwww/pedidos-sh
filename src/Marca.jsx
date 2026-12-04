import { useTenantConfig } from "./TenantContext";
import { FONT_DISPLAY, useLogo, useImgOk } from "./Landing";

// El nombre con la tipografía original: se usa la imagen del logo.
// Si la imagen no carga, se escribe el nombre.
export default function Marca({ alto = 44, color }) {
  const { brand, colors } = useTenantConfig();
  const logo = useImgOk(useLogo());
  const nombre = brand?.nombre || "Shekinah";
  if (logo) return <img src={logo} alt={nombre} style={{ height: alto, width: "auto", maxWidth: 220, objectFit: "contain", display: "block" }} />;
  return (
    <span style={{ fontFamily: FONT_DISPLAY, fontSize: alto * 0.6, fontWeight: 700, letterSpacing: 1.5,
      color: color || colors.goldLight, lineHeight: 1 }}>{nombre.toUpperCase()}</span>
  );
}
