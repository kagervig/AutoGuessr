// Tests that the starter pack's page can be rendered on the server, where there is no window.
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { StarterPackScreen } from "./StarterPackScreen";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

const CARD = {
  vehicle: { make: "Fiat", model: "Panda", year: 1980, countryOfOrigin: "Italy", rarity: "common" as const },
  imageUrl: "",
};

it("renders its heading", () => {
  expect(renderToString(<StarterPackScreen pack={{ grantId: "pack-1", cards: [CARD] }} canSave={false} />)).toContain("Your starter pack");
});
