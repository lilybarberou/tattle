import { Composition } from "remotion";
import { Promo, promoSchemaDefaults, TOTAL } from "./Promo";
import { FPS } from "./theme";

export const Root: React.FC = () => (
	<>
		<Composition
			id="TattlePromo"
			component={Promo}
			durationInFrames={TOTAL}
			fps={FPS}
			width={1920}
			height={1080}
			defaultProps={promoSchemaDefaults}
		/>
		<Composition
			id="TattlePromoVertical"
			component={Promo}
			durationInFrames={TOTAL}
			fps={FPS}
			width={1080}
			height={1920}
			defaultProps={promoSchemaDefaults}
		/>
	</>
);
