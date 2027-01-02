import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { StarterPackScreen } from "@/app/_components/Deck/StarterPackScreen";
import { canSignIn } from "@/app/lib/google";
import { getPlayer } from "@/app/lib/player";
import { getStarterPack } from "@/app/lib/starter-pack";

export const metadata: Metadata = { title: "Your starter pack — Autoguessr" };

export default async function StarterPackPage() {
  const player = await getPlayer(await cookies());
  const pack = player && (await getStarterPack(player.id));
  if (!pack) redirect("/deck");
  return <StarterPackScreen pack={pack} canSave={canSignIn() && !player.isSignedIn} />;
}
