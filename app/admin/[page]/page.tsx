// Shows one admin page, chosen by its address.
import type { ComponentType } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findAdminPage, type AdminPageSlug } from "../_components/admin-pages";
import CarOfTheDayPanel from "../_components/CarOfTheDayPanel";
import CardEditorPanel from "../_components/CardEditorPanel";
import CategoriesPanel from "../_components/CategoriesPanel";
import CropReviewPanel from "../_components/CropReviewPanel";
import DailyChallengePanel from "../_components/DailyChallengePanel";
import DuplicatesPanel from "../_components/DuplicatesPanel";
import FeatureFlagsPanel from "../_components/FeatureFlagsPanel";
import HardcoreRevealsPanel from "../_components/HardcoreRevealsPanel";
import ImagesPanel from "../_components/ImagesPanel";
import LibraryHealthPanel from "../_components/LibraryHealthPanel";
import MakesModelsPanel from "../_components/MakesModelsPanel";
import RegionsPanel from "../_components/RegionsPanel";
import ReportedPanel from "../_components/ReportedPanel";
import ReviewQueuePanel from "../_components/ReviewQueuePanel";
import StagingImagePanel from "../_components/StagingImagePanel";
import StatsPanel from "../_components/StatsPanel";

const PANELS: Record<AdminPageSlug, ComponentType> = {
  "review-queue": ReviewQueuePanel,
  "player-reports": ReportedPanel,
  "crop-review": CropReviewPanel,
  "published": ImagesPanel,
  "incoming": StagingImagePanel,
  "duplicates": DuplicatesPanel,
  "makes-models": MakesModelsPanel,
  "categories": CategoriesPanel,
  "regions": RegionsPanel,
  "features": FeatureFlagsPanel,
  "hardcore-reveals": HardcoreRevealsPanel,
  "daily-challenge": DailyChallengePanel,
  "car-of-the-day": CarOfTheDayPanel,
  "card-editor": CardEditorPanel,
  "photo-performance": StatsPanel,
  "library-health": LibraryHealthPanel,
};

interface Props {
  params: Promise<{ page: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = findAdminPage((await params).page);
  return { title: `${page?.label ?? "Not found"} — Autoguessr admin` };
}

export default async function AdminPanelPage({ params }: Props) {
  const page = findAdminPage((await params).page);
  if (!page) notFound();
  const Panel = PANELS[page.slug];
  return <Panel />;
}
